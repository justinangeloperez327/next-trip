import type { Activity, Day, Trip, TripItem } from "@/generated/prisma/client";
import type { CostPerson, TripCost } from "@/lib/people";

// The view-only copy of a person's trips kept on their device. There is one
// copy, for whoever is signed in. It is deleted when they sign out, and when
// the server says they are signed out.

export type OfflineTrip = Pick<
  Trip,
  "id" | "title" | "destination" | "startDate" | "endDate" | "notes"
> &
  // Missing in copies saved before these existed.
  Partial<Pick<Trip, "travelers" | "budget" | "budgetCurrency">> & {
  items: TripItem[];
  days: (Day & { activities: Activity[] })[];
  // Missing in copies saved before these existed, and without accounts.
  people?: CostPerson[];
  costs?: TripCost[];
};

export type OfflineCopy = { savedAt: Date; viewerId?: string; trips: OfflineTrip[] };

const CACHE = "next-trip-trips";
const URL = "/api/offline";

/** Fired after a change is saved, so the copy can catch up. */
export const SAVED_EVENT = "trip-saved";

let running: AbortController | null = null;
let signingOut = false;

/** Replaces the copy with what this person can open now. Keeps it if the server can't be reached. */
export async function updateCopy(): Promise<void> {
  if (signingOut || !("caches" in window)) return;
  running?.abort();
  const controller = (running = new AbortController());
  try {
    const res = await fetch(URL, { cache: "no-store", signal: controller.signal });
    if (res.status === 401) {
      await caches.delete(CACHE);
    } else if (res.ok) {
      // Read it all first, so a dropped connection can't leave half a copy.
      const body = await res.text();
      const cache = await caches.open(CACHE);
      if (controller.signal.aborted) return;
      await cache.put(URL, new Response(body));
      if (signingOut) await caches.delete(CACHE);
    }
  } catch {
    // No signal, or no storage left. The last copy still stands.
  }
}

/** Deletes the copy for good. No new one is made until the next full page load. */
export async function deleteCopyOnSignOut(): Promise<void> {
  signingOut = true;
  running?.abort();
  if ("caches" in window) await caches.delete(CACHE);
}

const DATES = new Set(["savedAt", "startDate", "endDate", "date", "createdAt"]);

export async function readCopy(): Promise<OfflineCopy | null> {
  if (!("caches" in window)) return null;
  const saved = await caches.match(URL, { cacheName: CACHE });
  if (!saved) return null;
  return JSON.parse(await saved.text(), (key, value) =>
    DATES.has(key) && typeof value === "string" ? new Date(value) : value
  );
}
