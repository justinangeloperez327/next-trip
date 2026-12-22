"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowLeft, CalendarDays, ListChecks, Map as MapIcon, MapPin, Wallet, WifiOff } from "lucide-react";

import { ActivityList } from "@/components/trips/activity-list";
import { DayCard } from "@/components/trips/day-card";
import { TimeBreakdown } from "@/components/trips/time-breakdown";
import { TodayLink } from "@/components/trips/today-link";
import { TripAccessProvider } from "@/components/trips/trip-access";
import { TripBudgetFacts } from "@/components/trips/trip-budget-facts";
import { TripChecklist } from "@/components/trips/trip-checklist";
import { TripCosts } from "@/components/trips/trip-costs";
import { TripTabs, type TripTab } from "@/components/trips/trip-tabs";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { daysBetweenInclusive, formatDay, formatRange, plural, toDateInput } from "@/lib/dates";
import { dayColor } from "@/lib/day-colors";
import { readCopy, type OfflineCopy, type OfflineTrip } from "@/lib/offline";

// Links here are plain <a> tags: each one loads a page, which gets the live
// version as soon as there is signal again.

const savedFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

const noChanges = () => () => {};

export function OfflineView() {
  // The address the person asked for, not /offline.
  const path = useSyncExternalStore(noChanges, () => window.location.pathname, () => null);
  const [copy, setCopy] = useState<OfflineCopy | null>();

  useEffect(() => {
    readCopy()
      .catch(() => null)
      .then(setCopy);
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);

  if (path === null || copy === undefined) return null;

  return (
    <div data-offline className="space-y-6">
      <div
        role="status"
        className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm"
      >
        <p className="flex min-w-0 flex-1 items-start gap-2.5">
          <WifiOff className="text-ink mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <span className="font-medium">No connection.</span>{" "}
            {copy
              ? `This is your copy from ${savedFormat.format(copy.savedAt)}. You can change it when you're back online.`
              : "No trips are saved on this device yet. Open Next Trip once with a connection to save them."}
          </span>
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </div>
      {copy && (
        <TripAccessProvider canEdit={false}>
          <SavedPage path={path} trips={copy.trips} viewerId={copy.viewerId} />
        </TripAccessProvider>
      )}
    </div>
  );
}

function SavedPage({
  path,
  trips,
  viewerId,
}: {
  path: string;
  trips: OfflineTrip[];
  viewerId?: string;
}) {
  const [, tripId, dayNumber] = path.match(/^\/trips\/([^/]+)(?:\/days\/(\d+))?\/?$/) ?? [];
  const trip = trips.find((t) => t.id === tripId);
  const day = trip?.days.find((d) => d.dayNumber === Number(dayNumber));
  if (trip && day) return <SavedDay trip={trip} day={day} />;
  if (trip) return <SavedTrip trip={trip} viewerId={viewerId} />;
  return (
    <SavedTripList
      trips={trips}
      note={path === "/" || path === "/offline" ? undefined : "The page you opened needs a connection."}
    />
  );
}

function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild variant="ghost" size="sm" className="-ml-3">
      <a href={href}>
        <ArrowLeft aria-hidden />
        {label}
      </a>
    </Button>
  );
}

function today(trip: OfflineTrip) {
  return trip.days.map((d) => ({
    tripId: trip.id,
    dayNumber: d.dayNumber,
    date: toDateInput(d.date),
    title: d.title,
  }));
}

function Facts({ trip }: { trip: OfflineTrip }) {
  return (
    <>
      <span className="flex items-center gap-1.5">
        <MapPin className="size-4" aria-hidden />
        {trip.destination}
      </span>
      <span className="flex items-center gap-1.5">
        <CalendarDays className="size-4" aria-hidden />
        {formatRange(trip.startDate, trip.endDate)} ·{" "}
        {plural(daysBetweenInclusive(trip.startDate, trip.endDate), "day")}
      </span>
      <TripBudgetFacts trip={trip} />
    </>
  );
}

function SavedTripList({ trips, note }: { trips: OfflineTrip[]; note?: string }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-ink text-3xl font-bold tracking-tight">Your saved trips</h1>
        {note && <p className="text-muted-foreground text-sm">{note}</p>}
      </div>
      <TodayLink days={trips.flatMap(today)} />
      {trips.length === 0 && <p className="text-muted-foreground text-sm">No trips yet.</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {trips.map((trip) => (
          <li key={trip.id}>
            <a href={`/trips/${trip.id}`} className="block rounded-xl focus-visible:outline-2">
              <Card className="hover:border-ink/30 transition-colors">
                <CardHeader>
                  <CardTitle className="text-ink text-lg font-bold">{trip.title}</CardTitle>
                  <CardDescription className="flex flex-col gap-1">
                    <Facts trip={trip} />
                  </CardDescription>
                </CardHeader>
              </Card>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SavedTrip({ trip, viewerId }: { trip: OfflineTrip; viewerId?: string }) {
  const { costs = [], people = [] } = trip;
  const onTrip = people.filter((p) => p.onTrip);
  const bookings = trip.items.filter((i) => i.list === "BOOKING");
  const packing = trip.items.filter((i) => i.list === "PACKING");
  const tabs: TripTab[] = [
    {
      id: "overview",
      label: "Overview",
      marker: <MapIcon className="size-3.5" aria-hidden />,
      detail: "Notes",
      panel: (
        <div className="space-y-6">
          {trip.notes && <p className="max-w-prose text-sm whitespace-pre-line">{trip.notes}</p>}
          <TimeBreakdown
            activities={trip.days.flatMap((d) => d.activities)}
            heading="Whole trip"
            className="max-w-xl"
          />
          <p className="text-muted-foreground text-sm">Maps need a connection.</p>
        </div>
      ),
    },
    ...trip.days.map((day) => ({
      id: `day-${day.dayNumber}`,
      isDay: true,
      label: `Day ${day.dayNumber}`,
      marker: (
        <span
          className="size-2 rounded-full in-aria-selected:ring-2 in-aria-selected:ring-white"
          style={{ backgroundColor: dayColor(day.dayNumber) }}
          aria-hidden
        />
      ),
      badge: day.activities.length === 0 ? "empty" : String(day.activities.length),
      detail: day.title ?? "Untitled",
      panel: <DayCard tripId={trip.id} day={day} days={[]} canEdit={false} offline />,
    })),
    {
      id: "bookings",
      label: "Bookings",
      marker: <ListChecks className="size-3.5" aria-hidden />,
      detail:
        bookings.length === 0
          ? "None yet"
          : `${bookings.filter((i) => i.done).length} of ${bookings.length} booked`,
      panel: (
        <div className="grid items-start gap-4 md:grid-cols-2">
          <TripChecklist tripId={trip.id} list="BOOKING" items={bookings} people={onTrip} viewerId={viewerId} />
          <TripChecklist tripId={trip.id} list="PACKING" items={packing} people={onTrip} viewerId={viewerId} />
        </div>
      ),
    },
    ...(viewerId && costs.length > 0
      ? [
          {
            id: "costs",
            label: "Costs",
            marker: <Wallet className="size-3.5" aria-hidden />,
            detail: plural(costs.filter((c) => !c.isPayment).length, "cost"),
            panel: <TripCosts tripId={trip.id} viewerId={viewerId} costs={costs} people={people} />,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <BackLink href="/" label="All trips" />
      <TodayLink days={today(trip)} />
      <div className="space-y-2">
        <h1 className="text-ink text-4xl font-bold tracking-tight">{trip.title}</h1>
        <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Facts trip={trip} />
        </div>
      </div>
      <TripTabs tabs={tabs} defaultId="day-1" />
    </div>
  );
}

function SavedDay({ trip, day }: { trip: OfflineTrip; day: OfflineTrip["days"][number] }) {
  return (
    <div className="space-y-6">
      <BackLink href={`/trips/${trip.id}#day-${day.dayNumber}`} label={trip.title} />
      <div className="space-y-1">
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <span className="text-ink font-semibold">Day {day.dayNumber}</span>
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
      <ActivityList tripId={trip.id} activities={day.activities} days={[]} dayPage />
    </div>
  );
}
