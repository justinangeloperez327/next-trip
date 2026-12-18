import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";

import { deleteTrip } from "@/app/actions";
import { DayCard } from "@/components/trips/day-card";
import { Button } from "@/components/ui/button";
import { daysBetweenInclusive, formatRange } from "@/lib/dates";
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
  const removeTrip = deleteTrip.bind(null, trip.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">{trip.title}</h1>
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
        </div>
        <form action={removeTrip}>
          <Button type="submit" variant="outline" size="sm">
            Delete trip
          </Button>
        </form>
      </div>

      <ol className="space-y-6">
        {trip.days.map((day) => (
          <li key={day.id}>
            <DayCard tripId={trip.id} day={day} />
          </li>
        ))}
      </ol>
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
