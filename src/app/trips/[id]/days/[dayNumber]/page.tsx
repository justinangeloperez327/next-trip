import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Car, ChevronLeft, ChevronRight, Footprints } from "lucide-react";

import { TripMap } from "@/components/map/trip-map";
import { AddActivityForm } from "@/components/trips/add-activity-form";
import { OptimizeDayButton } from "@/components/trips/optimize-day-button";
import { StopIcon } from "@/components/trips/stop-icon";
import { TimeBreakdown } from "@/components/trips/time-breakdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { categoryLabel, endTime, formatMinutes } from "@/lib/categories";
import { dayColor } from "@/lib/day-colors";
import { formatDay } from "@/lib/dates";
import { geocodeDestination } from "@/lib/geo/geocode";
import { formatDistance, formatDuration, getRoute } from "@/lib/geo/routing";
import type { TravelMode } from "@/lib/geo/types";
import { prisma } from "@/lib/prisma";

type Props = PageProps<"/trips/[id]/days/[dayNumber]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, dayNumber } = await params;
  const trip = await prisma.trip.findUnique({ where: { id }, select: { title: true } });
  return { title: trip ? `Day ${dayNumber} · ${trip.title}` : "Day" };
}

export default function DayPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<div className="bg-muted h-96 animate-pulse rounded-xl" />}>
      <DayView params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function DayView({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ id, dayNumber: raw }, query] = await Promise.all([params, searchParams]);
  const dayNumber = Number(raw);
  if (!Number.isInteger(dayNumber)) notFound();
  const mode: TravelMode = query.mode === "drive" ? "drive" : "walk";

  const trip = await prisma.trip.findUnique({
    where: { id },
    include: {
      days: {
        where: { dayNumber: { in: [dayNumber - 1, dayNumber, dayNumber + 1] } },
        include: { activities: { orderBy: [{ time: "asc" }, { position: "asc" }] } },
      },
    },
  });
  const day = trip?.days.find((d) => d.dayNumber === dayNumber);
  if (!trip || !day) notFound();
  const prev = trip.days.find((d) => d.dayNumber === dayNumber - 1);
  const next = trip.days.find((d) => d.dayNumber === dayNumber + 1);

  const center =
    trip.latitude != null && trip.longitude != null
      ? { lat: trip.latitude, lng: trip.longitude }
      : await geocodeDestination(trip.destination);

  const stops = day.activities.filter((a) => a.latitude != null && a.longitude != null);
  const unmapped = day.activities.length - stops.length;
  const route = await getRoute(
    stops.map((a) => ({ lat: a.latitude!, lng: a.longitude! })),
    mode
  );
  const stopNumber = new Map(stops.map((a, i) => [a.id, i + 1]));
  const base = `/trips/${trip.id}/days/${dayNumber}`;
  const color = dayColor(day.dayNumber);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href={`/trips/${trip.id}`}>
            <ArrowLeft aria-hidden />
            {trip.title}
          </Link>
        </Button>
        <div className="flex gap-1">
          {prev && (
            <Button asChild variant="ghost" size="icon-sm" aria-label={`Day ${prev.dayNumber}`}>
              <Link href={`/trips/${trip.id}/days/${prev.dayNumber}?mode=${mode}`}>
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
          )}
          {next && (
            <Button asChild variant="ghost" size="icon-sm" aria-label={`Day ${next.dayNumber}`}>
              <Link href={`/trips/${trip.id}/days/${next.dayNumber}?mode=${mode}`}>
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <span className="font-semibold" style={{ color }}>
            Day {day.dayNumber}
          </span>
          <span>{formatDay(day.date)}</span>
        </p>
        <h1 className="text-ink text-3xl font-bold tracking-tight">
          {day.title || `Day ${day.dayNumber} in ${trip.destination}`}
        </h1>
      </div>

      <TimeBreakdown
        activities={day.activities}
        heading="Time planned for the day"
        className="bg-card rounded-xl border p-4"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border p-1" role="group" aria-label="Travel mode">
          <Button asChild size="sm" variant={mode === "walk" ? "secondary" : "ghost"}>
            <Link href={`${base}?mode=walk`} aria-current={mode === "walk" ? "true" : undefined}>
              <Footprints aria-hidden />
              Walking
            </Link>
          </Button>
          <Button asChild size="sm" variant={mode === "drive" ? "secondary" : "ghost"}>
            <Link href={`${base}?mode=drive`} aria-current={mode === "drive" ? "true" : undefined}>
              <Car aria-hidden />
              Driving
            </Link>
          </Button>
        </div>
        {route ? (
          <p className="text-sm">
            <span className="font-medium">{formatDistance(route.distanceMeters)}</span>
            <span className="text-muted-foreground">
              {" "}· about {formatDuration(route.durationSeconds)} {mode === "walk" ? "on foot" : "by car"}
            </span>
          </p>
        ) : stops.length >= 2 ? (
          <p className="text-muted-foreground text-sm">Route unavailable right now. Showing stops only.</p>
        ) : null}
      </div>

      <TripMap
        center={center}
        markers={stops.map((a, i) => ({
          lat: a.latitude!,
          lng: a.longitude!,
          label: `${i + 1}. ${a.title}`,
          number: i + 1,
          color,
        }))}
        path={route?.path}
        pathColor={color}
        className="h-96 w-full overflow-hidden rounded-xl border"
        ariaLabel={`Map of day ${day.dayNumber}`}
      />

      <OptimizeDayButton
        tripId={trip.id}
        dayId={day.id}
        mode={mode}
        disabled={stops.length < 3}
      />

      <section className="space-y-3" aria-labelledby="stops-heading">
        <h2 id="stops-heading" className="font-medium">
          Stops
        </h2>
        {day.activities.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Nothing planned yet. Add a stop below, or pick one from Places to visit on the trip
            page.
          </p>
        ) : (
          <ol className="space-y-2">
            {day.activities.map((a) => {
              const n = stopNumber.get(a.id);
              return (
                <li key={a.id} className="bg-card flex items-start gap-3 rounded-lg border p-3">
                  <div className="relative">
                    <StopIcon activity={a} />
                    <span
                      className={`ring-card absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full text-[10px] font-bold ring-2 ${n ? "text-white" : "bg-muted text-muted-foreground"}`}
                      style={n ? { backgroundColor: color } : undefined}
                      aria-label={n ? `Stop ${n}` : "Not on the map"}
                    >
                      {n ?? "–"}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {a.time && (
                        <span className="text-ink text-sm font-semibold whitespace-nowrap tabular-nums">
                          {a.time}
                          {endTime(a.time, a.durationMinutes) && (
                            <span className="text-muted-foreground font-normal">
                              –{endTime(a.time, a.durationMinutes)}
                            </span>
                          )}
                        </span>
                      )}
                      <span className="font-medium">{a.title}</span>
                      <Badge variant="secondary">{categoryLabel(a.category)}</Badge>
                    </div>
                    {a.location && <p className="text-muted-foreground text-sm">{a.location}</p>}
                  </div>
                  {a.durationMinutes && (
                    <span className="text-muted-foreground shrink-0 text-sm tabular-nums">
                      {formatMinutes(a.durationMinutes)}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {unmapped > 0 && (
          <p className="text-muted-foreground text-sm">
            {unmapped === 1 ? "1 stop has" : `${unmapped} stops have`} no map pin. Pick the
            location from search when adding a stop to put it on the map.
          </p>
        )}
        <AddActivityForm tripId={trip.id} dayId={day.id} near={center} />
      </section>

      <p className="text-muted-foreground text-xs">
        Routes by{" "}
        {route?.provider === "openrouteservice" ? (
          <a className="underline" href="https://openrouteservice.org">openrouteservice</a>
        ) : (
          <a className="underline" href="https://project-osrm.org">OSRM</a>
        )}{" "}
        using OpenStreetMap data.
      </p>
    </div>
  );
}
