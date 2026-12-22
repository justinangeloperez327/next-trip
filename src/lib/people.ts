import "server-only";

import type { TripRole } from "@/generated/prisma/enums";
import { authConfig } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type TripPerson = {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | TripRole;
};

/** Everyone on a trip, owner first. */
export async function tripPeople(tripId: string): Promise<TripPerson[]> {
  const user = { select: { id: true, name: true, email: true } } as const;
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    select: {
      ownerId: true,
      owner: user,
      members: { orderBy: { createdAt: "asc" }, select: { role: true, user } },
    },
  });
  if (!trip) return [];
  const owner = trip.owner ?? (await siteOwner());
  return [
    ...(owner ? [{ ...owner, role: "OWNER" as const }] : []),
    ...trip.members
      .filter((m) => m.user.id !== owner?.id)
      .map((m) => ({ ...m.user, role: m.role })),
  ];
}

export type TripCost = {
  id: string;
  title: string;
  amount: number;
  currency: string;
  paidById: string;
  sharedByIds: string[];
  isPayment: boolean;
};

export type CostPerson = { id: string; name: string; onTrip: boolean };

/** A trip's shared costs, newest first, and the people they can involve. */
export async function tripCosts(
  tripId: string,
  people: TripPerson[]
): Promise<{ costs: TripCost[]; people: CostPerson[] }> {
  const user = { select: { id: true, name: true } } as const;
  const expenses = await prisma.expense.findMany({
    where: { tripId },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    include: { paidBy: user, shares: { select: { user } } },
  });
  const everyone = new Map<string, CostPerson>(
    people.map((p) => [p.id, { id: p.id, name: p.name, onTrip: true }])
  );
  // Someone who was removed from the trip can still owe or be owed.
  for (const p of expenses.flatMap((e) => [e.paidBy, ...e.shares.map((s) => s.user)])) {
    if (!everyone.has(p.id)) everyone.set(p.id, { ...p, onTrip: false });
  }
  return {
    costs: expenses.map((e) => ({
      id: e.id,
      title: e.title,
      amount: e.amount,
      currency: e.currency,
      paidById: e.paidById,
      sharedByIds: e.shares.map((s) => s.user.id),
      isPayment: e.isPayment,
    })),
    people: [...everyone.values()],
  };
}

/** The person who owns trips without an owner, once they have signed in. */
export async function siteOwner() {
  const email = authConfig()?.ownerEmail;
  if (!email) return null;
  return prisma.user.findFirst({
    where: { email, emailVerified: true },
    select: { id: true, name: true, email: true },
  });
}
