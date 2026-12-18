import "server-only";
import { cacheLife } from "next/cache";

import { fetchJson, withFallback } from "./http";
import type { LatLng, PlaceResult } from "./types";

// Place search: Photon (built for search-as-you-type) first, Nominatim as the
// fallback. Nominatim's usage policy allows ~1 request per second and no
// heavy autocomplete, so it only runs when Photon fails.

const PHOTON_URL = process.env.PHOTON_URL || "https://photon.komoot.io";
const NOMINATIM_URL = process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org";

type PhotonResponse = {
  features: {
    geometry: { coordinates: [number, number] };
    properties: {
      osm_type?: string;
      osm_id?: number;
      name?: string;
      street?: string;
      housenumber?: string;
      city?: string;
      district?: string;
      state?: string;
      country?: string;
    };
  }[];
};

type NominatimResult = {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
};

async function photon(query: string, near: LatLng | undefined, limit: number) {
  const url = new URL("/api/", PHOTON_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(limit));
  if (near) {
    url.searchParams.set("lat", String(near.lat));
    url.searchParams.set("lon", String(near.lng));
  }
  const data = await fetchJson<PhotonResponse>("Photon", url, { timeoutMs: 6000 });
  return data.features.map((f): PlaceResult => {
    const p = f.properties;
    const street = [p.street, p.housenumber].filter(Boolean).join(" ");
    const name = p.name || street || p.city || p.country || query;
    const context = [p.name ? street : null, p.district, p.city, p.state, p.country]
      .filter((part): part is string => !!part && part !== name)
      .filter((part, i, all) => all.indexOf(part) === i)
      .join(", ");
    return {
      id: `photon:${p.osm_type ?? ""}${p.osm_id ?? `${f.geometry.coordinates.join(",")}`}`,
      name,
      context,
      label: context ? `${name}, ${context}` : name,
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
    };
  });
}

async function nominatim(query: string, near: LatLng | undefined, limit: number) {
  const url = new URL("/search", NOMINATIM_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", String(limit));
  if (near) {
    const d = 0.5;
    url.searchParams.set(
      "viewbox",
      [near.lng - d, near.lat + d, near.lng + d, near.lat - d].join(",")
    );
  }
  const data = await fetchJson<NominatimResult[]>("Nominatim", url, { timeoutMs: 8000 });
  return data.map((r): PlaceResult => {
    const [first, ...rest] = r.display_name.split(", ");
    const name = r.name || first;
    return {
      id: `nominatim:${r.place_id}`,
      name,
      context: (r.name && r.name !== first ? [first, ...rest] : rest).join(", "),
      label: r.display_name,
      lat: Number(r.lat),
      lng: Number(r.lon),
    };
  });
}

/** Search-as-you-type place lookup, biased towards `near` when given. */
export async function searchPlaces(
  query: string,
  near?: LatLng,
  limit = 6
): Promise<PlaceResult[]> {
  "use cache";
  cacheLife("days");
  return withFallback(
    () => photon(query, near, limit),
    () => nominatim(query, near, limit),
    "place search"
  );
}

async function geocodeCached(destination: string): Promise<LatLng | null> {
  "use cache";
  cacheLife("max");
  // Throws on network errors so a failure isn't cached; an empty answer is.
  const [first] = await withFallback(
    () => nominatim(destination, undefined, 1),
    () => photon(destination, undefined, 1),
    "geocode destination"
  );
  return first ? { lat: first.lat, lng: first.lng } : null;
}

/** Best guess at the centre of a trip destination such as "Tbilisi, Georgia". */
export async function geocodeDestination(destination: string): Promise<LatLng | null> {
  try {
    return await geocodeCached(destination.trim());
  } catch (err) {
    console.warn("[geocode destination] failed:", (err as Error).message);
    return null;
  }
}
