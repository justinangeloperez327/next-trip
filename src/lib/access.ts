import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import type { Prisma } from "@/generated/prisma/client";
import { authConfig, getAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Who can see and change what. Every page and server action that touches a
// trip goes through here; hiding a button is never the only protection.

export type SignedInUser = {
  id: string;
  name: string;
  email: string;
  /** Also owns the trips that have no owner of their own. */
  isSiteOwner: boolean;
};

export type Viewer =
  /** Sign-in has never been used on this site, so it works without accounts. */
  | { kind: "open" }
  | { kind: "signed-out" }
  | { kind: "user"; user: SignedInUser };

/** What a trip page gets once this person is known to have access. */
export type TripPageAccess = {
  viewer: Exclude<Viewer, { kind: "signed-out" }>;
  access: TripAccess;
};

export type TripAccess = "owner" | "editor" | "viewer";

export const getViewer = cache(async (): Promise<Viewer> => {
  const requestHeaders = await headers();
  const config = authConfig();
  const auth = getAuth();
  if (!config || !auth) {
    // Once people have accounts, a missing setting must not open their trips.
    const someone = await prisma.user.findFirst({ select: { id: true } });
    return someone ? { kind: "signed-out" } : { kind: "open" };
  }

  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return { kind: "signed-out" };
  const { id, name, email, emailVerified } = session.user;
  return {
    kind: "user",
    user: {
      id,
      name,
      email,
      isSiteOwner: emailVerified && email.toLowerCase() === config.ownerEmail,
    },
  };
});

/** The trips a person can open. */
export function visibleTrips(viewer: Viewer): Prisma.TripWhereInput {
  if (viewer.kind === "open") return {};
  // No trip has an empty id, so this matches nothing.
  if (viewer.kind === "signed-out") return { id: "" };
  const { id, isSiteOwner } = viewer.user;
  return {
    OR: [
      { ownerId: id },
      { members: { some: { userId: id } } },
      ...(isSiteOwner ? [{ ownerId: null }] : []),
    ],
  };
}

/** What this person may do on a trip, or null when they can't open it. */
export async function getTripAccess(viewer: Viewer, tripId: string): Promise<TripAccess | null> {
  // Server action arguments come from the browser and can be any type.
  if (typeof tripId !== "string" || viewer.kind === "signed-out") return null;
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    select: {
      ownerId: true,
      members: {
        where: { userId: viewer.kind === "user" ? viewer.user.id : "" },
        select: { role: true },
      },
    },
  });
  if (!trip) return null;
  if (viewer.kind === "open") return "owner";
  if (trip.ownerId === viewer.user.id) return "owner";
  if (trip.ownerId === null && viewer.user.isSiteOwner) return "owner";
  const role = trip.members[0]?.role;
  if (!role) return null;
  return role === "EDITOR" ? "editor" : "viewer";
}

/** For pages: sends signed-out people to sign in, and hides trips that aren't theirs. */
export async function requireTripPage(tripId: string, path: string): Promise<TripPageAccess> {
  const viewer = await getViewer();
  if (viewer.kind === "signed-out") redirect(signInPath(path));
  const access = await getTripAccess(viewer, tripId);
  if (!access) notFound();
  return { viewer, access };
}

/** For page titles: the trip's name, only for people who can open it. */
export async function visibleTripTitle(tripId: string): Promise<string | null> {
  const trip = await prisma.trip.findFirst({
    where: { AND: [{ id: tripId }, visibleTrips(await getViewer())] },
    select: { title: true },
  });
  return trip?.title ?? null;
}

const RANK: Record<TripAccess, number> = { viewer: 0, editor: 1, owner: 2 };

/** For server actions: null when allowed, or a message saying why not. */
export async function tripDenied(tripId: string, need: TripAccess): Promise<string | null> {
  const viewer = await getViewer();
  if (viewer.kind === "signed-out") {
    return "You're signed out. Sign in again in another tab, then try once more.";
  }
  const access = await getTripAccess(viewer, tripId);
  if (!access) return "That trip no longer exists, or you no longer have access. Reload the page.";
  if (RANK[access] >= RANK[need]) return null;
  return need === "owner"
    ? "Only the trip's owner can do that."
    : "You can view this trip but not change it. Ask its owner for edit access.";
}

export function signInPath(next: string): string {
  return `/sign-in?next=${encodeURIComponent(next)}`;
}

/** Keeps a `next` address on this site, so a link can't send people elsewhere. */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string") return "/";
  try {
    const url = new URL(next, "http://site.invalid");
    if (url.origin !== "http://site.invalid") return "/";
    // "/.//example.com" resolves to a path that browsers read as another site.
    if (url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
