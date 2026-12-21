import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";

import { TripMap } from "@/components/map/trip-map";
import { DayCard } from "@/components/trips/day-card";
import { DayStrip } from "@/components/trips/day-strip";
import { DeleteTripButton } from "@/components/trips/delete-trip-button";
import { DestinationGuide } from "@/components/trips/destination-guide";
import { Suggestions } from "@/components/trips/suggestions";
import { TimeBreakdown } from "@/components/trips/time-breakdown";
import { Button } from "@/components/ui/button";
import { dayColor } from "@/lib/day-colors";
import { daysBetweenInclusive, formatDay, formatRange } from "@/lib/dates";
import { geocodeDestination } from "@/lib/geo/geocode";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({
  params,
}: PageProps<"/trips/[id]">): Promise<Metadata> {
  const { id } = await params;
  const trip = await prisma.trip.findUnique({
    where: { id },
    select: { title: true },
  });
  return { title: trip?.title ?? "Trip" };
}

export default function TripPage({ params }: PageProps<"/trips/[id]">) {
  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-3">
        <Link href="/">
          <ArrowLeft aria-hidden />
          All trips
        </Link>
      </Button>
      <Suspense fallback={<ItinerarySkeleton />}>
        <Itinerary params={params} />
      </Suspense>
    </div>
  );
}

async function Itinerary({ params }: Pick<PageProps<"/trips/[id]">, "params">) {
  const { id } = await params;
  const trip = await prisma.trip.findUnique({
    where: { id },
    include: {
      days: {
        orderBy: { dayNumber: "asc" },
        include: { activities: { orderBy: [{ time: "asc" }, { position: "asc" }] } },
      },
    },
  });
  if (!trip) notFound();

  const totalDays = daysBetweenInclusive(trip.startDate, trip.endDate);
  const center =
    trip.latitude != null && trip.longitude != null
      ? { lat: trip.latitude, lng: trip.longitude }
      : await geocodeDestination(trip.destination);

  const markers = trip.days.flatMap((day) =>
    day.activities
      .filter((a) => a.latitude != null && a.longitude != null)
      .map((a) => ({
        lat: a.latitude!,
        lng: a.longitude!,
        label: `Day ${day.dayNumber}: ${a.title}`,
        number: day.dayNumber,
        color: dayColor(day.dayNumber),
      }))
  );
  const dayOptions = trip.days.map((d) => ({
    id: d.id,
    label: `Day ${d.dayNumber} · ${formatDay(d.date)}`,
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-ink text-4xl font-bold tracking-tight">{trip.title}</h1>
          <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden />
              {trip.destination}
            </span>
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden />
              {formatRange(trip.startDate, trip.endDate)} · {totalDays} days
            </span>
          </div>
          {trip.notes && (
            <p className="max-w-prose text-sm whitespace-pre-line">{trip.notes}</p>
          )}
          <TimeBreakdown
            activities={trip.days.flatMap((d) => d.activities)}
            heading="Whole trip"
            className="max-w-xl pt-2"
          />
        </div>
        <DeleteTripButton
          tripId={trip.id}
          tripTitle={trip.title}
          dayCount={trip.days.length}
          activityCount={trip.days.reduce((n, d) => n + d.activities.length, 0)}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-[3fr_2fr]">
        <TripMap
          center={center}
          markers={markers}
          ariaLabel={`Map of ${trip.destination}`}
        />
        <Suspense fallback={<div className="bg-muted h-72 animate-pulse rounded-xl" />}>
          <DestinationGuide destination={trip.destination} />
        </Suspense>
      </div>

      <DayStrip
        placesAnchor="places"
        items={trip.days.map((d) => ({
          anchor: `day-${d.dayNumber}`,
          label: `Day ${d.dayNumber}`,
          title: d.title,
          count: d.activities.length,
          color: dayColor(d.dayNumber),
        }))}
      />

      <ol className="-mt-4 space-y-6">
        {trip.days.map((day) => (
          <li key={day.id} id={`day-${day.dayNumber}`} className="scroll-mt-24">
            <DayCard tripId={trip.id} day={day} near={center} />
          </li>
        ))}
      </ol>

      <section id="places" className="scroll-mt-24 space-y-4" aria-labelledby="suggestions-heading">
        <div>
          <h2 id="suggestions-heading" className="text-ink text-2xl font-bold tracking-tight">
            Places to visit
          </h2>
          <p className="text-muted-foreground text-sm">
            Popular spots near {trip.destination}. Add one to a day and it shows up on that
            day&apos;s map.
          </p>
        </div>
        <Suspense fallback={<SuggestionsSkeleton />}>
          <Suggestions
            tripId={trip.id}
            center={center}
            destination={trip.destination}
            days={dayOptions}
          />
        </Suspense>
      </section>
    </div>
  );
}

function ItinerarySkeleton() {
  return (
    <div className="space-y-6">
      <div className="bg-muted h-16 w-2/3 animate-pulse rounded-lg" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="bg-muted h-40 animate-pulse rounded-xl" />
      ))}
    </div>
  );
}

function SuggestionsSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="bg-muted h-56 animate-pulse rounded-xl" />
      ))}
    </div>
  );
}
