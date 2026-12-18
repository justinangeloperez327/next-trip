"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { ActivityCategory } from "@/generated/prisma/enums";
import { addDays, daysBetweenInclusive, parseDateInput } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

const MAX_TRIP_DAYS = 60;

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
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
  .max(2000)
  .transform((v) => (v === "" ? null : v));

const tripSchema = z.object({
  title: z.string().trim().min(1, "Give your trip a name.").max(120),
  destination: z.string().trim().min(1, "Where are you going?").max(120),
  startDate: z.string().min(1, "Pick a start date."),
  endDate: z.string().min(1, "Pick an end date."),
  notes: optionalText,
});

export async function createTrip(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const values = formValues(formData);
  const parsed = tripSchema.safeParse(values);
  if (!parsed.success) {
    return { values, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { title, destination, notes } = parsed.data;
  const startDate = parseDateInput(parsed.data.startDate);
  const endDate = parseDateInput(parsed.data.endDate);
  if (!startDate || !endDate) {
    return { values, fieldErrors: { startDate: ["Use a valid date."] } };
  }
  if (endDate < startDate) {
    return { values, fieldErrors: { endDate: ["End date must be on or after the start date."] } };
  }
  const dayCount = daysBetweenInclusive(startDate, endDate);
  if (dayCount > MAX_TRIP_DAYS) {
    return { values, fieldErrors: { endDate: [`Trips can be up to ${MAX_TRIP_DAYS} days.`] } };
  }

  const trip = await prisma.trip.create({
    data: {
      title,
      destination,
      notes,
      startDate,
      endDate,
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

export async function deleteTrip(tripId: string) {
  await prisma.trip.delete({ where: { id: tripId } });
  revalidatePath("/");
  redirect("/");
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
});

export async function addActivity(
  tripId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const values = formValues(formData);
  const parsed = activitySchema.safeParse(values);
  if (!parsed.success) {
    return { values, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { dayId, ...data } = parsed.data;
  const day = await prisma.day.findFirst({ where: { id: dayId, tripId } });
  if (!day) return { values, error: "That day no longer exists. Reload the page." };

  const last = await prisma.activity.findFirst({
    where: { dayId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  await prisma.activity.create({
    data: { ...data, dayId, position: (last?.position ?? -1) + 1 },
  });

  revalidatePath(`/trips/${tripId}`);
  return {};
}

export async function deleteActivity(tripId: string, activityId: string) {
  await prisma.activity.deleteMany({
    where: { id: activityId, day: { tripId } },
  });
  revalidatePath(`/trips/${tripId}`);
}

export async function renameDay(tripId: string, dayId: string, formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  await prisma.day.updateMany({
    where: { id: dayId, tripId },
    data: { title: title === "" ? null : title },
  });
  revalidatePath(`/trips/${tripId}`);
}
