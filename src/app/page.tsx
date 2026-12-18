import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { daysBetweenInclusive, formatRange } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

export default function HomePage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your trips</h1>
          <p className="text-muted-foreground text-sm">
            Plan each day of your next getaway.
          </p>
        </div>
        <Button asChild>
          <Link href="/trips/new">
            <Plus aria-hidden />
            Plan a trip
          </Link>
        </Button>
      </div>

      <Suspense fallback={<TripListSkeleton />}>
        <TripList />
      </Suspense>
    </div>
  );
}

async function TripList() {
  const trips = await prisma.trip.findMany({
    orderBy: { startDate: "asc" },
    include: { _count: { select: { days: true } } },
  });

  if (trips.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center">
        <h2 className="font-medium">No trips yet</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Start with a destination and dates, for example 5 days in Georgia.
        </p>
        <Button asChild className="mt-4">
          <Link href="/trips/new">Plan your first trip</Link>
        </Button>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {trips.map((trip) => (
        <li key={trip.id}>
          <Link href={`/trips/${trip.id}`} className="block rounded-xl focus-visible:outline-2">
            <Card className="hover:border-foreground/20 transition-colors">
              <CardHeader>
                <CardTitle>{trip.title}</CardTitle>
                <CardDescription className="flex flex-col gap-1">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="size-3.5" aria-hidden />
                    {trip.destination}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="size-3.5" aria-hidden />
                    {formatRange(trip.startDate, trip.endDate)}
                  </span>
                </CardDescription>
                <Badge variant="secondary" className="mt-1">
                  {daysBetweenInclusive(trip.startDate, trip.endDate)} days
                </Badge>
              </CardHeader>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function TripListSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {[0, 1].map((i) => (
        <div key={i} className="bg-muted h-36 animate-pulse rounded-xl" />
      ))}
    </div>
  );
}
