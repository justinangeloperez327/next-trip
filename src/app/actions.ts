"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { ActivityCategory, TripItemList } from "@/generated/prisma/enums";
import { defaultMinutes } from "@/lib/categories";
import { addDays, daysBetweenInclusive, parseDateInput, toDateInput } from "@/lib/dates";
import { CURRENCIES, parseBudget } from "@/lib/costs";
import { geocodeDestination } from "@/lib/geo/geocode";
import { travelTimes } from "@/lib/geo/routing";
import type { TravelMode } from "@/lib/geo/types";
import { getViewer, signInPath, tripDenied } from "@/lib/access";
import { tripPeople } from "@/lib/people";
import { prisma } from "@/lib/prisma";
import { canReorder, planOrder } from "@/lib/stop-order";

const MAX_TRIP_DAYS = 60;
const MAX_TRAVELERS = 100;

function revalidateTrip(tripId: string) {
  revalidatePath(`/trips/${tripId}`);
  revalidatePath("/trips/[id]/days/[dayNumber]", "page");
}

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
  /** Set on success so forms can reset controlled fields. */
  savedAt?: number;
  message?: string;
  /** Set when saving would delete planned days, so the form can ask first. */
  removal?: TripDayRemoval;
  /** Set when a day was reordered: how it was before. */
  undo?: StopSlot[];
};

export type TripDayRemoval = {
  days: { dayNumber: number; title: string | null; stops: number }[];
  /** Sent back as `confirmRemoval` to go ahead with exactly this removal. */
  token: string;
};

function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

const optionalText = z
  .string()
  .trim()
  .max(2000, "Keep this under 2,000 characters.")
  .transform((v) => (v === "" ? null : v));

const tripSchema = z.object({
  title: z.string().trim().min(1, "Give your trip a name.").max(120, "Keep this under 120 characters."),
  destination: z.string().trim().min(1, "Where are you going?").max(120, "Keep this under 120 characters."),
  startDate: z.string().min(1, "Pick a start date."),
  endDate: z.string().min(1, "Pick an end date."),
  notes: optionalText,
  travelers: z
    .string()
    .trim()
    .default("")
    .transform((v) => (v === "" ? null : Number(v)))
    .refine(
      (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= MAX_TRAVELERS),
      `Use a whole number from 1 to ${MAX_TRAVELERS}.`
    ),
  budget: z
    .string()
    .trim()
    .default("")
    .transform((v, ctx) => {
      if (v === "") return null;
      const budget = parseBudget(v);
      if (budget === null) ctx.addIssue("Use a whole amount like 3000.");
      return budget;
    }),
  budgetCurrency: z
    .enum(["", ...CURRENCIES], "Pick a currency.")
    .default("")
    .transform((v) => v || null),
});

/** A budget needs a currency, and a currency means nothing without a budget. */
function parseTripBudget(input: { budget: number | null; budgetCurrency: string | null }):
  | { budget: number | null; budgetCurrency: string | null }
  | { fieldErrors: NonNullable<FormState["fieldErrors"]> } {
  if (input.budget === null) return { budget: null, budgetCurrency: null };
  if (input.budgetCurrency === null) {
    return { fieldErrors: { budgetCurrency: ["Pick a currency."] } };
  }
  return { budget: input.budget, budgetCurrency: input.budgetCurrency };
}

/** Checks a trip's date fields and works out how many days they cover. */
function parseTripDates(input: { startDate: string; endDate: string }):
  | { startDate: Date; endDate: Date; dayCount: number }
  | { fieldErrors: NonNullable<FormState["fieldErrors"]> } {
  const startDate = parseDateInput(input.startDate);
  const endDate = parseDateInput(input.endDate);
  if (!startDate) return { fieldErrors: { startDate: ["Use a valid date."] } };
  if (!endDate) return { fieldErrors: { endDate: ["Use a valid date."] } };
  if (endDate < startDate) {
    return { fieldErrors: { endDate: ["End date must be on or after the start date."] } };
  }
  const dayCount = daysBetweenInclusive(startDate, endDate);
  if (dayCount > MAX_TRIP_DAYS) {
    return { fieldErrors: { endDate: [`Trips can be up to ${MAX_TRIP_DAYS} days.`] } };
  }
  return { startDate, endDate, dayCount };
}

export async function createTrip(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const viewer = await getViewer();
  if (viewer.kind === "signed-out") redirect(signInPath("/trips/new"));

  const values = formValues(formData);
  const parsed = tripSchema.safeParse(values);
  if (!parsed.success) {
    return { values, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { title, destination, notes, travelers } = parsed.data;
  const dates = parseTripDates(parsed.data);
  if ("fieldErrors" in dates) return { values, fieldErrors: dates.fieldErrors };
  const { startDate, endDate, dayCount } = dates;
  const budget = parseTripBudget(parsed.data);
  if ("fieldErrors" in budget) return { values, fieldErrors: budget.fieldErrors };

  // Best effort: a trip still saves when geocoding is down.
  const center = await geocodeDestination(destination);

  const trip = await prisma.trip.create({
    data: {
      title,
      destination,
      notes,
      travelers,
      ...budget,
      latitude: center?.lat ?? null,
      longitude: center?.lng ?? null,
      startDate,
      endDate,
      ownerId: viewer.kind === "user" ? viewer.user.id : null,
      days: {
        create: Array.from({ length: dayCount }, (_, i) => ({
          dayNumber: i + 1,
          date: addDays(startDate, i),
        })),
      },
    },
  });

  revalidatePath("/");
  redirect(`/trips/${trip.id}`);
}

/**
 * Changes a trip's details. Days keep their number, so a new
 * start date moves every day and its stops along with it. A longer trip gets
 * empty days at the end. A shorter one loses its last days, and asks first
 * when any of them has a title or stops.
 */
export async function updateTrip(tripId: string, formData: FormData): Promise<FormState> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return { error: denied };

  const values = formValues(formData);
  const parsed = tripSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const dates = parseTripDates(parsed.data);
  if ("fieldErrors" in dates) return { fieldErrors: dates.fieldErrors };
  const { startDate, endDate, dayCount } = dates;
  const budget = parseTripBudget(parsed.data);
  if ("fieldErrors" in budget) return { fieldErrors: budget.fieldErrors };
  const { title, destination, notes, travelers } = parsed.data;

  // Look up a new destination before the transaction, which holds a lock. When
  // the lookup is down the centre is cleared, and pages look it up themselves.
  const saved = await prisma.trip.findUnique({
    where: { id: tripId },
    select: { destination: true },
  });
  const center =
    saved && saved.destination !== destination ? await geocodeDestination(destination) : undefined;
  const place =
    center === undefined
      ? {}
      : { destination, latitude: center?.lat ?? null, longitude: center?.lng ?? null };

  const result = await prisma.$transaction(async (tx): Promise<FormState> => {
    // Lock the trip so two saves can't both add or remove days.
    const locked = await tx.$queryRaw<unknown[]>`
      SELECT "id" FROM "Trip" WHERE "id" = ${tripId} FOR UPDATE`;
    if (locked.length === 0) return { error: "That trip no longer exists. Reload the page." };

    const days = await tx.day.findMany({
      where: { tripId },
      orderBy: { dayNumber: "asc" },
      select: { dayNumber: true, title: true, _count: { select: { activities: true } } },
    });
    const planned = days
      .filter((d) => d.dayNumber > dayCount && (d.title || d._count.activities > 0))
      .map((d) => ({ dayNumber: d.dayNumber, title: d.title, stops: d._count.activities }));
    if (planned.length > 0) {
      const token = planned.map((d) => `${d.dayNumber}:${d.stops}`).join(",");
      if (values.confirmRemoval !== token) return { removal: { days: planned, token } };
    }

    await tx.trip.update({
      where: { id: tripId },
      data: { title, notes, travelers, ...budget, startDate, endDate, ...place },
    });
    await tx.day.deleteMany({ where: { tripId, dayNumber: { gt: dayCount } } });
    await tx.$executeRaw`
      UPDATE "Day" SET "date" = ${toDateInput(startDate)}::date + ("dayNumber" - 1)
      WHERE "tripId" = ${tripId}`;
    const existing = new Set(days.map((d) => d.dayNumber));
    await tx.day.createMany({
      data: Array.from({ length: dayCount }, (_, i) => ({
        tripId,
        dayNumber: i + 1,
        date: addDays(startDate, i),
      })).filter((d) => !existing.has(d.dayNumber)),
    });
    return { savedAt: Date.now() };
  });

  if (result.savedAt) {
    revalidatePath("/");
    revalidateTrip(tripId);
  }
  return result;
}

/** Returns why the trip couldn't be deleted. On success it leaves for the trip list. */
export async function deleteTrip(tripId: string): Promise<string> {
  const denied = await tripDenied(tripId, "owner");
  if (denied) return denied;
  await prisma.trip.delete({ where: { id: tripId } });
  revalidatePath("/");
  redirect("/");
}

function coordinate(max: number) {
  return z
    .string()
    .optional()
    .transform((v) => (v == null || v.trim() === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isFinite(v) && Math.abs(v) <= max), "Invalid coordinate.");
}

const activitySchema = z.object({
  dayId: z.string().min(1),
  title: z.string().trim().min(1, "Add a title.").max(200),
  time: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{2}:\d{2}$/.test(v), "Use HH:MM.")
    .transform((v) => (v === "" ? null : v)),
  location: optionalText,
  notes: optionalText,
  category: z.enum(ActivityCategory).default("OTHER"),
  latitude: coordinate(90),
  longitude: coordinate(180),
  durationMinutes: durationField(),
});

const MAX_MINUTES = 24 * 60;

function durationField() {
  return z
    .string()
    .optional()
    .transform((v) => (v == null || v.trim() === "" ? null : Number(v)))
    .refine(
      (v) => v === null || (Number.isInteger(v) && v > 0 && v <= MAX_MINUTES),
      "Pick how long this takes."
    );
}

/** Position that puts a stop at the end of a day. */
async function nextPosition(dayId: string): Promise<number> {
  const last = await prisma.activity.findFirst({
    where: { dayId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  return (last?.position ?? -1) + 1;
}

export async function addActivity(
  tripId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const values = formValues(formData);
  const denied = await tripDenied(tripId, "editor");
  if (denied) return { values, error: denied };

  const parsed = activitySchema.safeParse(values);
  if (!parsed.success) {
    return { values, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { dayId, ...data } = parsed.data;
  if ((data.latitude === null) !== (data.longitude === null)) {
    data.latitude = data.longitude = null;
  }
  const day = await prisma.day.findFirst({ where: { id: dayId, tripId } });
  if (!day) return { values, error: "That day no longer exists. Reload the page." };

  await prisma.activity.create({
    data: {
      ...data,
      durationMinutes: data.durationMinutes ?? defaultMinutes(data.category),
      dayId,
      position: await nextPosition(dayId),
    },
  });

  revalidateTrip(tripId);
  return { savedAt: Date.now() };
}

/** Saves changes to a stop, including moving it to another day of the trip. */
export async function updateActivity(
  tripId: string,
  activityId: string,
  formData: FormData
): Promise<FormState> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return { error: denied };

  const parsed = activitySchema.safeParse(formValues(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const { dayId, ...data } = parsed.data;
  if ((data.latitude === null) !== (data.longitude === null)) {
    data.latitude = data.longitude = null;
  }
  const [activity, day] = await Promise.all([
    prisma.activity.findFirst({
      where: { id: activityId, day: { tripId } },
      select: { dayId: true },
    }),
    prisma.day.findFirst({ where: { id: dayId, tripId }, select: { dayNumber: true } }),
  ]);
  if (!activity) return { error: "That stop no longer exists. Reload the page." };
  if (!day) return { error: "That day no longer exists. Reload the page." };

  const moved = activity.dayId !== dayId;
  await prisma.activity.update({
    where: { id: activityId },
    data: {
      ...data,
      ...(moved && { dayId, position: await nextPosition(dayId) }),
    },
  });

  revalidateTrip(tripId);
  return {
    savedAt: Date.now(),
    message: moved ? `Moved \u201c${data.title}\u201d to day ${day.dayNumber}` : undefined,
  };
}

/** Removes an activity. Returns an error message, or null when it's gone. */
export async function deleteActivity(tripId: string, activityId: string): Promise<string | null> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return denied;
  const activity = await prisma.activity.findFirst({
    where: { id: activityId, day: { tripId } },
    select: { id: true },
  });
  if (!activity) return "That stop no longer exists. Reload the page.";
  await prisma.activity.delete({ where: { id: activity.id } });
  revalidateTrip(tripId);
  return null;
}

/** Puts back an activity removed a moment ago, with its original id and order. */
export async function restoreActivity(
  tripId: string,
  activity: {
    id: string;
    dayId: string;
    time: string | null;
    title: string;
    location: string | null;
    notes: string | null;
    category: ActivityCategory;
    position: number;
    latitude: number | null;
    longitude: number | null;
    durationMinutes: number | null;
  }
): Promise<FormState> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return { error: denied };
  const day = await prisma.day.findFirst({ where: { id: activity.dayId, tripId }, select: { id: true } });
  if (!day) return { error: "That day no longer exists. Reload the page." };
  const parsed = activitySchema.safeParse({
    ...activity,
    time: activity.time ?? "",
    location: activity.location ?? "",
    notes: activity.notes ?? "",
    latitude: activity.latitude?.toString(),
    longitude: activity.longitude?.toString(),
    durationMinutes: activity.durationMinutes?.toString(),
  });
  if (!parsed.success) return { error: "Couldn't put that activity back." };
  const { dayId, ...data } = parsed.data;
  await prisma.activity.upsert({
    where: { id: activity.id },
    update: {},
    create: { ...data, id: activity.id, dayId, position: activity.position },
  });
  revalidateTrip(tripId);
  return { savedAt: Date.now() };
}

/** Changes how long a stop takes. Returns an error message, or null when saved. */
export async function setActivityDuration(
  tripId: string,
  activityId: string,
  minutes: number
): Promise<string | null> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return denied;
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes > MAX_MINUTES) {
    return "Pick how long this takes.";
  }
  const { count } = await prisma.activity.updateMany({
    where: { id: activityId, day: { tripId } },
    data: { durationMinutes: minutes },
  });
  if (count === 0) return "That stop no longer exists. Reload the page.";
  revalidateTrip(tripId);
  return null;
}

/** Names a day. Returns an error message, or null when saved. */
export async function renameDay(
  tripId: string,
  dayId: string,
  formData: FormData
): Promise<string | null> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return denied;
  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  await prisma.day.updateMany({
    where: { id: dayId, tripId },
    data: { title: title === "" ? null : title },
  });
  revalidateTrip(tripId);
  return null;
}

/** Adds a suggested place (from OpenTripMap/Overpass) to the chosen day. */
export async function addSuggestion(
  tripId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const result = await addActivity(tripId, _prev, formData);
  if (!result.savedAt) return result;
  const dayId = String(formData.get("dayId") ?? "");
  const day = await prisma.day.findFirst({ where: { id: dayId, tripId }, select: { dayNumber: true } });
  return { ...result, message: day ? `Added to day ${day.dayNumber}` : "Added" };
}

export type StopSlot = { id: string; time: string | null; position: number };

/**
 * Puts a day's stops in the shortest order. Meals, transport, hotels and stops
 * with no pin keep their times. The stops between them trade places and times.
 */
export async function optimizeDay(
  tripId: string,
  dayId: string,
  mode: TravelMode
): Promise<FormState> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return { error: denied };
  const day = await prisma.day.findFirst({
    where: { id: dayId, tripId },
    include: { activities: { orderBy: [{ time: "asc" }, { position: "asc" }] } },
  });
  if (!day) return { error: "That day no longer exists. Reload the page." };

  const stops = day.activities;
  if (!canReorder(stops)) return { error: "This day has no stops that can trade places." };

  const pinned = stops.filter((a) => a.latitude != null && a.longitude != null);
  const { seconds, byRoad } = await travelTimes(
    pinned.map((a) => ({ lat: a.latitude!, lng: a.longitude! })),
    mode
  );
  const index = new Map(pinned.map((a, i) => [a.id, i]));
  const plan = planOrder(stops, (from, to) => seconds[index.get(from)!][index.get(to)!]);

  const by = byRoad ? "" : " Route times weren't available, so this used straight-line distances.";
  if (plan.every((p, i) => p.id === stops[i].id)) {
    return { message: `These stops are already in the shortest order.${by}` };
  }

  await prisma.$transaction(
    plan.map(({ id, time }, position) =>
      prisma.activity.update({ where: { id }, data: { time, position } })
    )
  );

  revalidateTrip(tripId);
  return {
    savedAt: Date.now(),
    message: `Stops reordered.${stops.some((a) => a.time) ? " Check the new times against opening hours." : ""}${by}`,
    undo: stops.map(({ id, time, position }) => ({ id, time, position })),
  };
}

const slotsSchema = z
  .array(
    z.object({
      id: z.string().min(1).max(100),
      time: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
      position: z.number().int(),
    })
  )
  .max(200);

/** Puts back the times and order a day had before it was reordered. */
export async function undoOptimizeDay(
  tripId: string,
  dayId: string,
  slots: StopSlot[]
): Promise<FormState> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return { error: denied };
  const parsed = slotsSchema.safeParse(slots);
  if (!parsed.success) return { error: "Couldn't put the old order back." };
  await prisma.$transaction(
    parsed.data.map(({ id, time, position }) =>
      // Skips any stop that has since been removed or moved to another day.
      prisma.activity.updateMany({
        where: { id, dayId, day: { tripId } },
        data: { time, position },
      })
    )
  );
  revalidateTrip(tripId);
  return { savedAt: Date.now(), message: "The old order and times are back." };
}

// ---------- Bookings and packing list ----------

const itemSchema = z.object({
  title: z.string().trim().min(1, "Add a name.").max(200),
  details: optionalText,
});

export async function addTripItem(
  tripId: string,
  list: TripItemList,
  formData: FormData
): Promise<FormState> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return { error: denied };
  const parsed = itemSchema
    .extend({ list: z.enum(TripItemList) })
    .safeParse({ ...formValues(formData), list });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const last = await prisma.tripItem.findFirst({
    where: { tripId, list: parsed.data.list },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  await prisma.tripItem.create({
    data: { ...parsed.data, tripId, position: (last?.position ?? -1) + 1 },
  });
  revalidateTrip(tripId);
  return { savedAt: Date.now() };
}

export async function updateTripItem(
  tripId: string,
  itemId: string,
  formData: FormData
): Promise<FormState> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return { error: denied };
  const parsed = itemSchema.safeParse(formValues(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const { count } = await prisma.tripItem.updateMany({
    where: { id: itemId, tripId },
    data: parsed.data,
  });
  if (count === 0) return { error: "That item no longer exists. Reload the page." };
  revalidateTrip(tripId);
  return { savedAt: Date.now() };
}

/** Ticks an item on or off. Returns an error message, or null when saved. */
export async function setTripItemDone(
  tripId: string,
  itemId: string,
  done: boolean
): Promise<string | null> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return denied;
  const { count } = await prisma.tripItem.updateMany({
    where: { id: itemId, tripId },
    data: { done: done === true },
  });
  if (count === 0) return "That item no longer exists. Reload the page.";
  revalidateTrip(tripId);
  return null;
}

/** Picks who takes care of an item, or nobody. Returns an error message, or null when saved. */
export async function setTripItemAssignee(
  tripId: string,
  itemId: string,
  userId: string | null
): Promise<string | null> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return denied;
  if (userId !== null && !(await tripPeople(tripId)).some((p) => p.id === userId)) {
    return "That person is no longer on this trip. Reload the page.";
  }
  const { count } = await prisma.tripItem.updateMany({
    where: { id: itemId, tripId },
    data: { assigneeId: userId },
  });
  if (count === 0) return "That item no longer exists. Reload the page.";
  revalidateTrip(tripId);
  return null;
}

/** Removes an item. Returns an error message, or null when it's gone. */
export async function deleteTripItem(tripId: string, itemId: string): Promise<string | null> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return denied;
  await prisma.tripItem.deleteMany({ where: { id: itemId, tripId } });
  revalidateTrip(tripId);
  return null;
}

const restoreItemSchema = z.object({
  id: z.string().min(1).max(100),
  list: z.enum(TripItemList),
  title: z.string().trim().min(1).max(200),
  details: z.string().max(2000).nullable(),
  done: z.boolean(),
  position: z.number().int(),
  assigneeId: z.string().max(200).nullable(),
});

/** Puts back an item removed a moment ago, in the same place. */
export async function restoreTripItem(
  tripId: string,
  item: z.infer<typeof restoreItemSchema>
): Promise<string | null> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return denied;
  const parsed = restoreItemSchema.safeParse(item);
  if (!parsed.success) return "Couldn't put that item back.";
  const { assigneeId, ...data } = parsed.data;
  const people = assigneeId ? await tripPeople(tripId) : [];
  await prisma.tripItem.upsert({
    where: { id: parsed.data.id },
    update: {},
    create: {
      ...data,
      tripId,
      assigneeId: people.some((p) => p.id === assigneeId) ? assigneeId : null,
    },
  });
  revalidateTrip(tripId);
  return null;
}
