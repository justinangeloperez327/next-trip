import "server-only";
import { cacheLife } from "next/cache";

import { fetchJson, withFallback } from "./http";
import type { LatLng, Route, TravelMode } from "./types";

// Directions and stop ordering: OpenRouteService (free key) first, OSRM as the
// keyless fallback. ORS needs OPENROUTESERVICE_API_KEY; without it we go
// straight to OSRM.

const ORS_URL = "https://api.openrouteservice.org";
// FOSSGIS runs public OSRM servers with car and foot profiles. Set OSRM_URL to
// your own OSRM (car profile) to use that instead.
const OSRM_URL = process.env.OSRM_URL;

const orsProfile = (mode: TravelMode) => (mode === "walk" ? "foot-walking" : "driving-car");

function osrmBase(mode: TravelMode) {
  if (OSRM_URL) return { base: OSRM_URL.replace(/\/$/, ""), profile: "driving" };
  return mode === "walk"
    ? { base: "https://routing.openstreetmap.de/routed-foot", profile: "foot" }
    : { base: "https://routing.openstreetmap.de/routed-car", profile: "driving" };
}

const lngLat = (p: LatLng): [number, number] => [p.lng, p.lat];

function orsKey() {
  const key = process.env.OPENROUTESERVICE_API_KEY;
  if (!key) throw new Error("OPENROUTESERVICE_API_KEY is not set");
  return key;
}

// ---------- Directions ----------

type OrsGeoJson = {
  features: {
    geometry: { coordinates: [number, number][] };
    properties: { summary: { distance?: number; duration?: number } };
  }[];
};

async function orsRoute(stops: LatLng[], mode: TravelMode): Promise<Route> {
  const data = await fetchJson<OrsGeoJson>(
    "OpenRouteService",
    `${ORS_URL}/v2/directions/${orsProfile(mode)}/geojson`,
    {
      method: "POST",
      headers: { Authorization: orsKey(), "Content-Type": "application/json" },
      body: JSON.stringify({ coordinates: stops.map(lngLat) }),
    }
  );
  const feature = data.features[0];
  return {
    path: feature.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    distanceMeters: feature.properties.summary.distance ?? 0,
    durationSeconds: feature.properties.summary.duration ?? 0,
    provider: "openrouteservice",
  };
}

type OsrmRoute = {
  code: string;
  routes: { geometry: { coordinates: [number, number][] }; distance: number; duration: number }[];
};

async function osrmRoute(stops: LatLng[], mode: TravelMode): Promise<Route> {
  const { base, profile } = osrmBase(mode);
  const coords = stops.map((s) => lngLat(s).join(",")).join(";");
  const data = await fetchJson<OsrmRoute>(
    "OSRM",
    `${base}/route/v1/${profile}/${coords}?overview=full&geometries=geojson`
  );
  if (data.code !== "Ok" || !data.routes[0]) throw new Error(`OSRM: ${data.code}`);
  const r = data.routes[0];
  return {
    path: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    distanceMeters: r.distance,
    durationSeconds: r.duration,
    provider: "osrm",
  };
}

async function routeCached(stops: LatLng[], mode: TravelMode): Promise<Route> {
  "use cache";
  cacheLife("weeks");
  if (!process.env.OPENROUTESERVICE_API_KEY) return osrmRoute(stops, mode);
  return withFallback(() => orsRoute(stops, mode), () => osrmRoute(stops, mode), "route");
}

/** Road or footpath route through the stops in the given order. Null if it can't be routed. */
export async function getRoute(stops: LatLng[], mode: TravelMode): Promise<Route | null> {
  if (stops.length < 2) return null;
  try {
    return await routeCached(
      stops.map((s) => ({ lat: s.lat, lng: s.lng })),
      mode
    );
  } catch (err) {
    console.warn("[route] failed:", (err as Error).message);
    return null;
  }
}

// ---------- Stop order ----------

type OrsOptimization = {
  routes?: { steps: { type: string; id?: number; job?: number }[] }[];
  unassigned?: { id: number }[];
};

async function orsOptimize(stops: LatLng[], mode: TravelMode): Promise<number[]> {
  const [start, ...rest] = stops;
  const data = await fetchJson<OrsOptimization>("OpenRouteService", `${ORS_URL}/optimization`, {
    method: "POST",
    headers: { Authorization: orsKey(), "Content-Type": "application/json" },
    body: JSON.stringify({
      jobs: rest.map((s, i) => ({ id: i + 1, location: lngLat(s) })),
      vehicles: [{ id: 1, profile: orsProfile(mode), start: lngLat(start) }],
    }),
    timeoutMs: 20_000,
  });
  const visited = (data.routes?.[0]?.steps ?? [])
    .filter((s) => s.type === "job")
    .map((s) => s.id ?? s.job!)
    .filter((id) => id >= 1 && id <= rest.length);
  const missing = rest.map((_, i) => i + 1).filter((id) => !visited.includes(id));
  return [0, ...visited, ...missing];
}

type OsrmTrip = { code: string; waypoints: { waypoint_index: number }[] };

async function osrmOptimize(stops: LatLng[], mode: TravelMode): Promise<number[]> {
  const { base, profile } = osrmBase(mode);
  const coords = stops.map((s) => lngLat(s).join(",")).join(";");
  const data = await fetchJson<OsrmTrip>(
    "OSRM",
    `${base}/trip/v1/${profile}/${coords}?source=first&destination=any&roundtrip=false&overview=false`
  );
  if (data.code !== "Ok") throw new Error(`OSRM: ${data.code}`);
  return data.waypoints
    .map((w, input) => ({ input, at: w.waypoint_index }))
    .sort((a, b) => a.at - b.at)
    .map((w) => w.input);
}

/**
 * Shortest visiting order for the stops, keeping the first stop first.
 * Returns indices into `stops`.
 */
export async function optimizeStopOrder(stops: LatLng[], mode: TravelMode): Promise<number[]> {
  if (stops.length < 3) return stops.map((_, i) => i);
  const order = process.env.OPENROUTESERVICE_API_KEY
    ? await withFallback(
        () => orsOptimize(stops, mode),
        () => osrmOptimize(stops, mode),
        "optimize"
      )
    : await osrmOptimize(stops, mode);
  // Guard against a malformed answer: it must be a permutation.
  const valid = order.length === stops.length && new Set(order).size === stops.length;
  return valid ? order : stops.map((_, i) => i);
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
