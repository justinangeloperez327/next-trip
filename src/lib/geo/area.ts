import type { LatLng, TravelMode } from "./types";

type Stop = { latitude: number | null; longitude: number | null };
type DayStops = { dayNumber: number; activities: Stop[] };

function pins(stops: Stop[]): LatLng[] {
  return stops.flatMap((s) =>
    s.latitude != null && s.longitude != null ? [{ lat: s.latitude, lng: s.longitude }] : []
  );
}

/**
 * Where a day happens, for centring its map and biasing its place search: its
 * own last pin, else where the days before it ended, else where the days after
 * it start, else the trip's centre. A trip can cover several towns, so the
 * trip's centre alone can be hours away.
 */
export function dayArea(
  days: DayStops[],
  dayNumber: number,
  center: LatLng | null
): LatLng | null {
  const sorted = [...days].sort((a, b) => a.dayNumber - b.dayNumber);
  const upTo = sorted.filter((d) => d.dayNumber <= dayNumber).flatMap((d) => pins(d.activities));
  const after = sorted.filter((d) => d.dayNumber > dayNumber).flatMap((d) => pins(d.activities));
  return upTo.at(-1) ?? after[0] ?? center;
}

/** Straight-line distance in metres. */
export function distance(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

const LONGEST_WALK_METERS = 3000;

/** Drive when any two stops in a row are too far apart to walk. */
export function defaultTravelMode(stops: LatLng[]): TravelMode {
  const tooFar = stops.some((s, i) => i > 0 && distance(stops[i - 1], s) > LONGEST_WALK_METERS);
  return tooFar ? "drive" : "walk";
}
