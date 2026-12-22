import "server-only";
import { cacheLife } from "next/cache";

import { distance } from "./area";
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

// ---------- Travel times, for ordering stops ----------

type Matrix = { durations?: (number | null)[][] };

async function orsMatrix(stops: LatLng[], mode: TravelMode): Promise<Matrix> {
  return fetchJson<Matrix>("OpenRouteService", `${ORS_URL}/v2/matrix/${orsProfile(mode)}`, {
    method: "POST",
    headers: { Authorization: orsKey(), "Content-Type": "application/json" },
    body: JSON.stringify({ locations: stops.map(lngLat), metrics: ["duration"] }),
  });
}

async function osrmMatrix(stops: LatLng[], mode: TravelMode): Promise<Matrix> {
  const { base, profile } = osrmBase(mode);
  const coords = stops.map((s) => lngLat(s).join(",")).join(";");
  return fetchJson<Matrix>(
    "OSRM",
    `${base}/table/v1/${profile}/${coords}?annotations=duration`
  );
}

/**
 * Seconds between every pair of stops, by index. Falls back to straight lines
 * at a steady speed when the route services can't answer.
 */
export async function travelTimes(
  stops: LatLng[],
  mode: TravelMode
): Promise<{ seconds: number[][]; byRoad: boolean }> {
  const metersPerSecond = mode === "walk" ? 1.3 : 14;
  const direct = stops.map((a) => stops.map((b) => distance(a, b) / metersPerSecond));
  try {
    const { durations } = process.env.OPENROUTESERVICE_API_KEY
      ? await withFallback(
          () => orsMatrix(stops, mode),
          () => osrmMatrix(stops, mode),
          "travel times"
        )
      : await osrmMatrix(stops, mode);
    const complete =
      durations?.length === stops.length &&
      durations.every((row) => row.length === stops.length && row.every((v) => v !== null));
    // Mixing road times with straight lines would favour the pairs with no road.
    if (complete) return { seconds: durations as number[][], byRoad: true };
  } catch (err) {
    console.warn("[travel times] failed:", (err as Error).message);
  }
  return { seconds: direct, byRoad: false };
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
