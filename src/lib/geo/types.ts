import type { ActivityCategory } from "@/generated/prisma/enums";

export type LatLng = { lat: number; lng: number };

export type PlaceResult = LatLng & {
  id: string;
  name: string;
  /** City, region, country: the part of the address after the name. */
  context: string;
  /** Full one-line label for the location field. */
  label: string;
};

export type Suggestion = LatLng & {
  id: string;
  name: string;
  kind: string;
  category: ActivityCategory;
  description?: string;
  imageUrl?: string;
  /** Link to the Wikipedia article or the OSM object. */
  url?: string;
  wikidata?: string;
  wikipedia?: string; // "en:Title"
};

export type Route = {
  /** Polyline as [lat, lng] pairs, ready for Leaflet. */
  path: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  provider: "openrouteservice" | "osrm";
};

export type TravelMode = "walk" | "drive";
