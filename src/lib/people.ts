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

/** The person who owns trips without an owner, once they have signed in. */
export async function siteOwner() {
  const email = authConfig()?.ownerEmail;
  if (!email) return null;
  return prisma.user.findFirst({
    where: { email, emailVerified: true },
    select: { id: true, name: true, email: true },
  });
}
