import "server-only";
import { cacheLife } from "next/cache";

import type { ActivityCategory } from "@/generated/prisma/enums";
import { fetchJson } from "./http";
import type { LatLng, Suggestion } from "./types";
import { enrichWithWikimedia } from "./wiki";

// Places to visit near a point. OpenTripMap (free key) when
// OPENTRIPMAP_API_KEY is set, otherwise raw OpenStreetMap data from Overpass.

const OTM_URL = "https://api.opentripmap.com/0.1/en/places";
const OVERPASS_URL = process.env.OVERPASS_URL || "https://overpass-api.de/api/interpreter";
const RADIUS_METERS = 8000;
const SEE_LIMIT = 12;
const EAT_LIMIT = 6;

export type SuggestionSet = {
  see: Suggestion[];
  eat: Suggestion[];
  provider: "opentripmap" | "overpass";
};

const titleCase = (s: string) =>
  s.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());

// ---------- OpenTripMap ----------

type OtmPlace = {
  xid: string;
  name: string;
  rate: number;
  kinds: string;
  wikidata?: string;
  point: { lon: number; lat: number };
};

const OTM_KIND_LABELS: [string, string][] = [
  ["museums", "Museum"],
  ["fortifications", "Fortress"],
  ["castles", "Castle"],
  ["monasteries", "Monastery"],
  ["churches", "Church"],
  ["cathedrals", "Cathedral"],
  ["mosques", "Mosque"],
  ["synagogues", "Synagogue"],
  ["view_points", "Viewpoint"],
  ["natural", "Nature"],
  ["gardens_and_parks", "Park"],
  ["theatres_and_entertainments", "Theatre"],
  ["amusements", "Amusement"],
  ["historic", "Historic site"],
  ["architecture", "Architecture"],
  ["cafes", "Café"],
  ["restaurants", "Restaurant"],
  ["bars", "Bar"],
  ["pubs", "Pub"],
  ["foods", "Food"],
];

function otmKind(kinds: string): { kind: string; category: ActivityCategory } {
  const list = kinds.split(",");
  const label = OTM_KIND_LABELS.find(([k]) => list.includes(k))?.[1] ?? "Point of interest";
  const category: ActivityCategory = list.includes("foods")
    ? "FOOD"
    : list.some((k) => ["amusements", "sport", "theatres_and_entertainments"].includes(k))
      ? "ACTIVITY"
      : "SIGHTSEEING";
  return { kind: label, category };
}

async function fromOpenTripMap(center: LatLng, apiKey: string): Promise<SuggestionSet> {
  const query = async (kinds: string, rate: string, limit: number) => {
    const url = new URL(`${OTM_URL}/radius`);
    url.search = new URLSearchParams({
      radius: String(RADIUS_METERS),
      lon: String(center.lng),
      lat: String(center.lat),
      kinds,
      rate,
      format: "json",
      limit: String(limit * 3),
      apikey: apiKey,
    }).toString();
    const places = await fetchJson<OtmPlace[]>("OpenTripMap", url);
    const seen = new Set<string>();
    return places
      .filter((p) => p.name && !seen.has(p.name) && seen.add(p.name))
      .sort((a, b) => b.rate - a.rate)
      .slice(0, limit)
      .map((p): Suggestion => ({
        id: `otm:${p.xid}`,
        name: p.name,
        ...otmKind(p.kinds),
        lat: p.point.lat,
        lng: p.point.lon,
        wikidata: p.wikidata,
        url: `https://opentripmap.com/en/card/${p.xid}`,
      }));
  };
  const [see, eat] = await Promise.all([
    query("interesting_places", "3", SEE_LIMIT),
    query("foods", "1", EAT_LIMIT),
  ]);
  return { see, eat, provider: "opentripmap" };
}

// ---------- Overpass ----------

type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function overpassKind(tags: Record<string, string>): { kind: string; category: ActivityCategory } {
  if (tags.amenity) return { kind: titleCase(tags.amenity === "cafe" ? "café" : tags.amenity), category: "FOOD" };
  if (tags.tourism === "viewpoint") return { kind: "Viewpoint", category: "SIGHTSEEING" };
  if (tags.tourism) return { kind: titleCase(tags.tourism), category: tags.tourism === "theme_park" ? "ACTIVITY" : "SIGHTSEEING" };
  if (tags.historic) return { kind: titleCase(tags.historic), category: "SIGHTSEEING" };
  if (tags.leisure) return { kind: titleCase(tags.leisure), category: "ACTIVITY" };
  return { kind: "Point of interest", category: "SIGHTSEEING" };
}

async function fromOverpass(center: LatLng): Promise<SuggestionSet> {
  const around = `(around:${RADIUS_METERS},${center.lat},${center.lng})`;
  const query = `[out:json][timeout:25];
(
  nwr["tourism"~"^(attraction|museum|viewpoint|gallery|zoo|theme_park)$"]["name"]${around};
  nwr["historic"~"^(castle|fort|monument|ruins|archaeological_site|monastery)$"]["name"]${around};
  nwr["leisure"~"^(park|garden)$"]["name"]["wikidata"]${around};
  nwr["amenity"~"^(cafe|restaurant)$"]["name"]["cuisine"]${around};
);
out center tags 400;`;

  const data = await fetchJson<{ elements: OverpassElement[] }>("Overpass", OVERPASS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ data: query }).toString(),
    timeoutMs: 30_000,
  });

  const score = (t: Record<string, string>) =>
    (t.wikidata ? 4 : 0) + (t.wikipedia ? 3 : 0) + (t.website ? 1 : 0) + (t["name:en"] ? 1 : 0) + (t.opening_hours ? 1 : 0);

  const seen = new Set<string>();
  const all = data.elements
    .map((el) => {
      const tags = el.tags ?? {};
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      const name = tags["name:en"] || tags.name;
      if (lat == null || lng == null || !name) return null;
      return {
        score: score(tags),
        s: {
          id: `osm:${el.type}/${el.id}`,
          name,
          ...overpassKind(tags),
          lat,
          lng,
          wikidata: tags.wikidata,
          wikipedia: tags.wikipedia,
          url: `https://www.openstreetmap.org/${el.type}/${el.id}`,
        } satisfies Suggestion,
      };
    })
    .filter((x): x is NonNullable<typeof x> => !!x && !seen.has(x.s.name) && !!seen.add(x.s.name))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.s);

  return {
    see: all.filter((s) => s.category !== "FOOD").slice(0, SEE_LIMIT),
    eat: all.filter((s) => s.category === "FOOD").slice(0, EAT_LIMIT),
    provider: "overpass",
  };
}

async function suggestionsCached(lat: number, lng: number): Promise<SuggestionSet> {
  "use cache";
  cacheLife("weeks");
  const center = { lat, lng };
  const key = process.env.OPENTRIPMAP_API_KEY;
  let set: SuggestionSet;
  if (key) {
    try {
      set = await fromOpenTripMap(center, key);
    } catch (err) {
      console.warn("[suggestions] OpenTripMap failed, using Overpass:", (err as Error).message);
      set = await fromOverpass(center);
    }
  } else {
    set = await fromOverpass(center);
  }
  const [see, eat] = await Promise.all([enrichWithWikimedia(set.see), enrichWithWikimedia(set.eat)]);
  return { ...set, see, eat };
}

/** Things to see and places to eat around a trip destination. Null when every source failed. */
export async function getSuggestions(center: LatLng): Promise<SuggestionSet | null> {
  try {
    // Round to ~100 m so nearby calls share one cache entry.
    return await suggestionsCached(
      Math.round(center.lat * 1000) / 1000,
      Math.round(center.lng * 1000) / 1000
    );
  } catch (err) {
    console.warn("[suggestions] failed:", (err as Error).message);
    return null;
  }
}
