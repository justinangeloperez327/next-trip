# Next Trip

A day-by-day itinerary planner. Create a trip with a destination and dates
(for example, 5 days in Georgia) and Next Trip creates one day per date for you
to fill with activities.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, Cache Components, Server Actions)
- [shadcn/ui](https://ui.shadcn.com) (new-york style, Tailwind CSS v4, Radix UI, lucide icons)
- [Prisma 7](https://www.prisma.io) with PostgreSQL via `@prisma/adapter-pg`
- [Leaflet](https://leafletjs.com) maps with OpenStreetMap tiles
- Deploys to [Vercel](https://vercel.com)

## Local development

```bash
pnpm install
cp .env.example .env          # then set DATABASE_URL to your Postgres
pnpm db:migrate               # apply migrations
pnpm db:seed                  # optional: adds a sample 5-day Georgia trip
pnpm dev
```

Open http://localhost:3000.

Add more shadcn/ui components with `pnpm dlx shadcn@latest add <component>`.

## Maps, places and routes

Everything here is free and built on OpenStreetMap data. No key is required to
get started; the two free keys make suggestions and routing better.

| Feature | Where | Service | Fallback |
| --- | --- | --- | --- |
| Places to visit and eat | Trip page, "Places to visit" | [OpenTripMap](https://dev.opentripmap.org) (key) | [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) |
| Descriptions and photos | Suggestion cards | Wikipedia, Wikidata, [Wikimedia Commons](https://commons.wikimedia.org) | none |
| Destination intro | Trip page, beside the map | [Wikivoyage](https://en.wikivoyage.org) | none |
| Place search | Location field when adding a stop | [Photon](https://photon.komoot.io) | [Nominatim](https://nominatim.org) |
| Destination centre | When a trip is created | Nominatim | Photon |
| Directions to a stop | Day page | Opens [Google Maps](https://developers.google.com/maps/documentation/urls/get-started) by link, no key | none |
| Route, distance, time | Day page (`/trips/:id/days/:n`) | [OpenRouteService](https://openrouteservice.org) (key) | [OSRM](https://project-osrm.org) |
| Best stop order | Day page, "Reorder stops" | Travel times from OpenRouteService | OSRM, then straight lines |
| Map | Trip and day pages | Leaflet + OSM tiles | none |

### Environment variables

| Variable | Required | What it does |
| --- | --- | --- |
| `OPENTRIPMAP_API_KEY` | No | Free key from [dev.opentripmap.org](https://dev.opentripmap.org/register). Without it, suggestions come from Overpass. |
| `OPENROUTESERVICE_API_KEY` | No | Free key from [openrouteservice.org](https://openrouteservice.org/dev/#/signup). Without it, routes and stop order use OSRM. |
| `OSM_CONTACT` | In production | Email or URL sent in the User-Agent, which the Nominatim, Overpass and Wikimedia policies ask for. |
| `PHOTON_URL`, `NOMINATIM_URL`, `OVERPASS_URL`, `OSRM_URL` | No | Point at other or self-hosted instances. `OSRM_URL` must serve the car profile. |
| `NEXT_PUBLIC_MAP_TILE_URL`, `NEXT_PUBLIC_MAP_ATTRIBUTION` | No | Use another tile provider (for example MapTiler or Stadia) and its credit line. |

On Vercel, add them under **Settings → Environment Variables**.

### Limits and credits

- The free services have rate limits. OpenTripMap and OpenRouteService free
  keys allow a few thousand requests a day; Nominatim allows about one request
  a second. Results are cached with `use cache` (places for days, routes and
  suggestions for weeks), so normal use stays well inside them.
- Photon is used for search-as-you-type; Nominatim only runs when Photon fails,
  because its policy doesn't allow autocomplete traffic.
- The public OSM tile server is for light use only. For real traffic switch to
  a tile provider with `NEXT_PUBLIC_MAP_TILE_URL`.
- The map always shows "© OpenStreetMap contributors", and the pages credit
  OpenTripMap, Wikipedia/Wikivoyage (CC BY-SA) and the routing service.

### Days in different towns

A day's map and place search centre on that day's own pins, then on the nearest
day that has some, and only then on the trip's destination. The route starts as
driving when two stops in a row are more than 3 km apart, otherwise walking.

### Stop order and times

"Reorder stops" shortens the travel between stops. Meals, transport, hotels
and stops without a map pin keep their set times. The sights and activities
between two of those trade places, inside the same stretch of time and with the
same gaps. Stops with no time are ordered after the timed ones. If nothing
comes before a group, its first stop stays first. "Undo" puts the old order and
times back.

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` | Generate the Prisma client and build |
| `pnpm db:migrate` | Create and apply a migration in development |
| `pnpm db:deploy` | Apply pending migrations (production) |
| `pnpm db:seed` | Seed the sample Georgia trip |
| `pnpm db:studio` | Open Prisma Studio |

## Deploying to Vercel

1. Import this repository in Vercel.
2. In the project's **Storage** tab, add a Postgres database from the
   Marketplace (Neon or Prisma Postgres). This sets `DATABASE_URL`
   (and `DATABASE_URL_UNPOOLED` for Neon) for you. Any other Postgres works
   too: add `DATABASE_URL` under **Environment Variables**.
3. Deploy. The `vercel-build` script runs `prisma generate`,
   `prisma migrate deploy` and `next build`, so the schema is applied on every deploy.

## Data model

- **Trip**: title, destination, start and end date, notes
- **Day**: one per date in the trip, with an optional title
  - Editing the trip's dates keeps day numbers: a new start date moves every
    day and its stops, a longer trip gets empty days at the end, and a shorter
    one loses its last days (after a warning if they have a title or stops)
- **Trip** also stores the destination's latitude and longitude
- **Activity**: time, title, location, notes, category and an optional map
  pin (latitude, longitude), belonging to a day
- **TripItem**: a booking or packing item with details and a done tick,
  belonging to a trip
