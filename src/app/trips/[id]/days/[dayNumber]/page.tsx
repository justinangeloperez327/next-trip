import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Car, ChevronLeft, ChevronRight, Footprints } from "lucide-react";

import { TripMap } from "@/components/map/trip-map";
import { ActivityList } from "@/components/trips/activity-list";
import { AddActivityForm } from "@/components/trips/add-activity-form";
import { OptimizeDayButton } from "@/components/trips/optimize-day-button";
import { TimeBreakdown } from "@/components/trips/time-breakdown";
import { TripAccessProvider } from "@/components/trips/trip-access";
import { Button } from "@/components/ui/button";
import { requireTripPage, visibleTripTitle, type TripPageAccess } from "@/lib/access";
import { formatDay } from "@/lib/dates";
import { tripFeedback } from "@/lib/feedback";
import { dayArea, defaultTravelMode } from "@/lib/geo/area";
import { geocodeDestination } from "@/lib/geo/geocode";
import { formatDistance, formatDuration, getRoute } from "@/lib/geo/routing";
import type { TravelMode } from "@/lib/geo/types";
import { prisma } from "@/lib/prisma";
import { canReorder } from "@/lib/stop-order";

type Props = PageProps<"/trips/[id]/days/[dayNumber]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, dayNumber } = await params;
  const title = await visibleTripTitle(id);
  return { title: title ? `Day ${dayNumber} · ${title}` : "Day" };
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
  const { viewer, access } = await requireTripPage(id, `/trips/${id}/days/${dayNumber}`);
  return (
    <TripAccessProvider canEdit={access !== "viewer"}>
      <DayPlan
        id={id}
        dayNumber={dayNumber}
        modeParam={query.mode}
        viewer={viewer}
        access={access}
      />
    </TripAccessProvider>
  );
}

async function DayPlan({
  id,
  dayNumber,
  modeParam,
  viewer,
  access,
}: {
  id: string;
  dayNumber: number;
  modeParam: string | string[] | undefined;
} & TripPageAccess) {
  const canEdit = access !== "viewer";

  const trip = await prisma.trip.findUnique({
    where: { id },
    include: {
      days: {
        orderBy: { dayNumber: "asc" },
        include: { activities: { orderBy: [{ time: "asc" }, { position: "asc" }] } },
      },
    },
  });
  const day = trip?.days.find((d) => d.dayNumber === dayNumber);
  if (!trip || !day) notFound();
  const feedback = await tripFeedback(trip.id, viewer, access === "owner");
  const prev = trip.days.find((d) => d.dayNumber === dayNumber - 1);
  const next = trip.days.find((d) => d.dayNumber === dayNumber + 1);

  const center =
    trip.latitude != null && trip.longitude != null
      ? { lat: trip.latitude, lng: trip.longitude }
      : await geocodeDestination(trip.destination);

  const stops = day.activities.filter((a) => a.latitude != null && a.longitude != null);
  const unmapped = day.activities.length - stops.length;
  const points = stops.map((a) => ({ lat: a.latitude!, lng: a.longitude! }));
  const mode: TravelMode =
    modeParam === "drive" || modeParam === "walk" ? modeParam : defaultTravelMode(points);
  const route = await getRoute(points, mode);
  const area = dayArea(trip.days, dayNumber, center);
  const base = `/trips/${trip.id}/days/${dayNumber}`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href={`/trips/${trip.id}#day-${dayNumber}`}>
            <ArrowLeft aria-hidden />
            {trip.title}
          </Link>
        </Button>
        <div className="flex gap-1">
          {prev && (
            <Button asChild variant="ghost" size="sm">
              <Link href={`/trips/${trip.id}/days/${prev.dayNumber}`}>
                <ChevronLeft aria-hidden />
                Day {prev.dayNumber}
              </Link>
            </Button>
          )}
          {next && (
            <Button asChild variant="ghost" size="sm">
              <Link href={`/trips/${trip.id}/days/${next.dayNumber}`}>
                Day {next.dayNumber}
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <span className="text-ink font-semibold">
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
        center={area}
        markers={stops.map((a, i) => ({
          lat: a.latitude!,
          lng: a.longitude!,
          label: `${i + 1}. ${a.title}`,
          number: i + 1,
        }))}
        path={route?.path}
        className="h-64 w-full overflow-hidden rounded-xl border sm:h-96"
        ariaLabel={`Map of day ${day.dayNumber}`}
      />

      <OptimizeDayButton
        tripId={trip.id}
        dayId={day.id}
        mode={mode}
        disabled={!canReorder(day.activities)}
      />

      <section className="space-y-3" aria-labelledby="stops-heading">
        <h2 id="stops-heading" className="font-medium">
          Stops
        </h2>
        <ActivityList
          tripId={trip.id}
          activities={day.activities}
          days={trip.days.map((d) => ({
            id: d.id,
            label: `Day ${d.dayNumber} · ${formatDay(d.date)}`,
          }))}
          near={area}
          dayPage
          feedback={feedback}
        />
        {unmapped > 0 && (
          <p className="text-muted-foreground text-sm">
            {unmapped === 1 ? "1 stop has" : `${unmapped} stops have`} no map pin.
            {canEdit &&
              " Edit a stop and pick its location from the search to put it on the map."}
          </p>
        )}
        <AddActivityForm tripId={trip.id} dayId={day.id} near={area} />
      </section>

      <nav aria-label="Other days" className="grid grid-cols-2 gap-3">
        {prev && <DayLink tripId={trip.id} day={prev} direction="previous" />}
        {next && <DayLink tripId={trip.id} day={next} direction="next" />}
      </nav>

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

function DayLink({
  tripId,
  day,
  direction,
}: {
  tripId: string;
  day: { dayNumber: number; title: string | null };
  direction: "previous" | "next";
}) {
  const next = direction === "next";
  return (
    <Link
      href={`/trips/${tripId}/days/${day.dayNumber}`}
      className={`bg-card hover:border-ink/30 focus-visible:ring-ring/50 flex items-center gap-2 rounded-xl border p-3 outline-none focus-visible:ring-[3px] ${next ? "col-start-2 justify-end text-right" : ""}`}
    >
      {!next && <ChevronLeft className="size-4 shrink-0" aria-hidden />}
      <span className="min-w-0">
        <span className="text-ink block text-sm font-semibold">Day {day.dayNumber}</span>
        {day.title && (
          <span className="text-muted-foreground block truncate text-sm">{day.title}</span>
        )}
      </span>
      {next && <ChevronRight className="size-4 shrink-0" aria-hidden />}
    </Link>
  );
}
