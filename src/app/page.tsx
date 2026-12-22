import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Plus } from "lucide-react";

import { GoogleSignIn } from "@/components/google-sign-in";
import { TodayLink } from "@/components/trips/today-link";
import { TripBudgetFacts } from "@/components/trips/trip-budget-facts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getViewer, visibleTrips } from "@/lib/access";
import { daysBetweenInclusive, formatRange, plural, toDateInput } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

export default function HomePage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-ink text-3xl font-bold tracking-tight">Your trips</h1>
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
  const viewer = await getViewer();
  if (viewer.kind === "signed-out") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed p-10 text-center">
        <div>
          <h2 className="font-medium">Sign in to see your trips</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            You&apos;ll find your own trips here, and the ones you&apos;re invited to.
          </p>
        </div>
        <GoogleSignIn next="/" />
      </div>
    );
  }

  const trips = await prisma.trip.findMany({
    where: visibleTrips(viewer),
    orderBy: { startDate: "asc" },
    include: {
      owner: { select: { name: true } },
      members: {
        where: { userId: viewer.kind === "user" ? viewer.user.id : "" },
        select: { role: true },
      },
      days: {
        orderBy: { dayNumber: "asc" },
        select: { dayNumber: true, date: true, title: true, _count: { select: { activities: true } } },
      },
    },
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
    <div className="space-y-6">
      <TodayLink
        days={trips.flatMap((trip) =>
          trip.days.map((d) => ({
            tripId: trip.id,
            dayNumber: d.dayNumber,
            date: toDateInput(d.date),
            title: d.title,
          }))
        )}
      />
      <ul className="grid gap-4 sm:grid-cols-2">
        {trips.map((trip) => (
          <li key={trip.id}>
            <Link href={`/trips/${trip.id}`} className="block rounded-xl focus-visible:outline-2">
              <Card className="hover:border-ink/30 gap-0 overflow-hidden pt-0 transition-colors hover:shadow-md">
                <DayBar days={trip.days} />
                <CardHeader className="pt-5">
                  <CardTitle className="text-ink text-lg font-bold">{trip.title}</CardTitle>
                  <CardDescription className="flex flex-col gap-1">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="size-3.5" aria-hidden />
                      {trip.destination}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="size-3.5" aria-hidden />
                      {formatRange(trip.startDate, trip.endDate)}
                    </span>
                    <TripBudgetFacts trip={trip} iconClassName="size-3.5" />
                  </CardDescription>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Badge variant="secondary">
                      {plural(daysBetweenInclusive(trip.startDate, trip.endDate), "day")}
                    </Badge>
                    {trip.members.length > 0 && (
                      <Badge variant="outline">
                        {trip.owner ? `Shared by ${trip.owner.name}` : "Shared with you"}
                      </Badge>
                    )}
                  </div>
                </CardHeader>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One segment per day; days with nothing planned are faded. */
function DayBar({
  days,
}: {
  days: { dayNumber: number; _count: { activities: number } }[];
}) {
  const planned = days.filter((d) => d._count.activities > 0).length;
  return (
    <div
      className="flex h-2 gap-0.5"
      role="img"
      aria-label={`${planned} of ${days.length} days planned`}
    >
      {days.map((d) => (
        <span
          key={d.dayNumber}
          className="flex-1"
          style={{
            backgroundColor: "var(--ink)",
            opacity: d._count.activities > 0 ? 1 : 0.18,
          }}
        />
      ))}
    </div>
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
