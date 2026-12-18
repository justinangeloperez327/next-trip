import type { NextRequest } from "next/server";

import { searchPlaces } from "@/lib/geo/geocode";

// GET /api/places?q=narikala&lat=41.69&lng=44.80
// Place search for the activity form. Photon first, Nominatim as fallback.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, 200);
  if (q.length < 3) return Response.json({ results: [] });

  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  const near =
    params.has("lat") && params.has("lng") && Number.isFinite(lat) && Number.isFinite(lng)
      ? { lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100 }
      : undefined;

  try {
    const results = await searchPlaces(q.toLowerCase(), near);
    return Response.json(
      { results },
      { headers: { "Cache-Control": "public, max-age=3600" } }
    );
  } catch (err) {
    console.warn("[api/places]", (err as Error).message);
    return Response.json({ results: [], error: "Place search is unavailable right now." }, { status: 502 });
  }
}
