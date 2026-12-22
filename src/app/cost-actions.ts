"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormState } from "@/app/actions";
import { tripDenied } from "@/lib/access";
import { CURRENCIES, MAX_AMOUNT, parseAmount } from "@/lib/costs";
import { tripCosts, tripPeople } from "@/lib/people";
import { prisma } from "@/lib/prisma";

const id = z.string().min(1).max(200);

const costSchema = z.object({
  title: z.string().trim().min(1, "Say what this was for.").max(200, "Keep this under 200 characters."),
  currency: z.enum(CURRENCIES, "Pick a currency."),
  amount: z.number().int().positive().max(MAX_AMOUNT),
  paidById: id,
  sharedByIds: z.array(id).min(1, "Pick at least one person.").max(200),
  isPayment: z.boolean(),
});

export type CostInput = z.infer<typeof costSchema>;

/** Checks that everyone on a cost belongs to the trip. */
async function peopleError(tripId: string, cost: CostInput): Promise<string | null> {
  const { people } = await tripCosts(tripId, await tripPeople(tripId));
  const known = new Set(people.map((p) => p.id));
  return [cost.paidById, ...cost.sharedByIds].every((p) => known.has(p))
    ? null
    : "Someone here is no longer on this trip. Reload the page.";
}

/** Splits a cost into its own columns and its share rows. */
function columns({ sharedByIds, ...data }: CostInput) {
  return { data, shares: [...new Set(sharedByIds)].map((userId) => ({ userId })) };
}

/** Adds a cost from the form, or changes one when `costId` is given. */
export async function saveCost(
  tripId: string,
  costId: string | null,
  formData: FormData
): Promise<FormState> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return { error: denied };

  const currency = String(formData.get("currency") ?? "");
  const amount = parseAmount(String(formData.get("amount") ?? ""), currency);
  const parsed = costSchema.safeParse({
    title: formData.get("title"),
    currency,
    amount: amount ?? 1,
    paidById: formData.get("paidById"),
    sharedByIds: formData.getAll("sharedByIds"),
    isPayment: false,
  });
  if (!parsed.success || amount === null) {
    return {
      fieldErrors: {
        ...(parsed.success ? {} : z.flattenError(parsed.error).fieldErrors),
        ...(amount === null && { amount: ["Use an amount like 1200.50."] }),
      },
    };
  }
  const error = await peopleError(tripId, parsed.data);
  if (error) return { error };

  const { data, shares } = columns(parsed.data);
  if (costId === null) {
    await prisma.expense.create({
      data: { ...data, tripId, shares: { create: shares } },
    });
  } else {
    const existing = await prisma.expense.findFirst({
      where: { id: costId, tripId, isPayment: false },
      select: { id: true },
    });
    if (!existing) return { error: "That cost no longer exists. Reload the page." };
    await prisma.expense.update({
      where: { id: existing.id },
      data: { ...data, shares: { deleteMany: {}, create: shares } },
    });
  }
  revalidatePath(`/trips/${tripId}`);
  return { savedAt: Date.now() };
}

/** Records someone paying another person back, or puts back a removed cost. */
export async function addCost(tripId: string, input: CostInput): Promise<string | null> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return denied;
  const parsed = costSchema.safeParse(input);
  if (!parsed.success) return "Couldn't save that cost. Reload the page and try again.";
  const error = await peopleError(tripId, parsed.data);
  if (error) return error;
  const { data, shares } = columns(parsed.data);
  await prisma.expense.create({
    data: { ...data, tripId, shares: { create: shares } },
  });
  revalidatePath(`/trips/${tripId}`);
  return null;
}

export async function deleteCost(tripId: string, costId: string): Promise<string | null> {
  const denied = await tripDenied(tripId, "editor");
  if (denied) return denied;
  await prisma.expense.deleteMany({ where: { id: String(costId), tripId } });
  revalidatePath(`/trips/${tripId}`);
  return null;
}
