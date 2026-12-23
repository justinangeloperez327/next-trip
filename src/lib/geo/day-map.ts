import type { MapLine, MapMarker } from "@/components/map/trip-map";
import { dayColor } from "@/lib/day-colors";
import type { LatLng } from "./types";

type MapDay = {
  dayNumber: number;
  /** In visiting order. */
  activities: { title: string; latitude: number | null; longitude: number | null }[];
};

/**
 * A day's pinned stops, as numbered pins and a straight line that joins them in
 * visiting order. `forTrip` numbers and labels the pins by day instead, for a
 * map with several days on it.
 */
export function dayMap(day: MapDay, { forTrip = false } = {}) {
  const color = dayColor(day.dayNumber);
  const stops = day.activities.flatMap((a) =>
    a.latitude != null && a.longitude != null
      ? [{ title: a.title, lat: a.latitude, lng: a.longitude }]
      : []
  );
  const points: LatLng[] = stops.map(({ lat, lng }) => ({ lat, lng }));
  const markers: MapMarker[] = stops.map(({ title, lat, lng }, i) => ({
    lat,
    lng,
    label: forTrip ? `Day ${day.dayNumber}: ${title}` : `${i + 1}. ${title}`,
    number: forTrip ? day.dayNumber : i + 1,
    color,
  }));
  const line: MapLine = { path: points.map((p) => [p.lat, p.lng]), color };
  return { points, markers, line, unmapped: day.activities.length - stops.length };
}
