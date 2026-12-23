import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, ListChecks, Wallet, Map as MapIcon, MapPin, Sparkles } from "lucide-react";

import { TripMap } from "@/components/map/trip-map";
import { TripCosts } from "@/components/trips/trip-costs";
import { DayCard } from "@/components/trips/day-card";
import { DeleteTripButton } from "@/components/trips/delete-trip-button";
import { DestinationGuide } from "@/components/trips/destination-guide";
import { Suggestions } from "@/components/trips/suggestions";
import { TimeBreakdown } from "@/components/trips/time-breakdown";
import { TodayLink } from "@/components/trips/today-link";
import { TripAccessProvider } from "@/components/trips/trip-access";
import { TripBudgetFacts } from "@/components/trips/trip-budget-facts";
import { TripChecklist } from "@/components/trips/trip-checklist";
import { TripDetails } from "@/components/trips/trip-details";
import { TripPeople, type InviteLink } from "@/components/trips/trip-people";
import { UnmappedStops } from "@/components/trips/unmapped-stops";
import { TripTabs, type TripTab } from "@/components/trips/trip-tabs";
import { Button } from "@/components/ui/button";
import { requireTripPage, visibleTripTitle, type TripPageAccess } from "@/lib/access";
import { authConfig } from "@/lib/auth";
import { dayColor } from "@/lib/day-colors";
import {
  daysBetweenInclusive,
  formatDate,
  formatDay,
  formatRange,
  plural,
  toDateInput,
} from "@/lib/dates";
import { tripFeedback } from "@/lib/feedback";
import { dayArea } from "@/lib/geo/area";
import { dayMap } from "@/lib/geo/day-map";
import { geocodeDestination } from "@/lib/geo/geocode";
import { tripCosts, tripPeople, type TripPerson } from "@/lib/people";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({
  params,
}: PageProps<"/trips/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: (await visibleTripTitle(id)) ?? "Trip" };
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
  const { viewer, access } = await requireTripPage(id, `/trips/${id}`);
  return (
    <TripAccessProvider canEdit={access !== "viewer"}>
      <TripPlan id={id} viewer={viewer} access={access} />
    </TripAccessProvider>
  );
}

async function TripPlan({ id, viewer, access }: { id: string } & TripPageAccess) {
  const canEdit = access !== "viewer";
  const trip = await prisma.trip.findUnique({
    where: { id },
    include: {
      items: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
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

  const wholeTrip = trip.days.map((day) => dayMap(day, { forTrip: true }));
  const dayOptions = trip.days.map((d) => ({
    id: d.id,
    label: `Day ${d.dayNumber} · ${formatDay(d.date)}`,
  }));

  // Costs are between people, so they need accounts.
  const viewerId = viewer.kind === "user" ? viewer.user.id : null;
  const people = viewerId ? await tripPeople(trip.id) : [];
  const shared = viewerId ? await tripCosts(trip.id, people) : null;

  const feedback = await tripFeedback(trip.id, viewer, access === "owner");
  // Only names go to the browser; email addresses are for the owner.
  const assignable = people.map(({ id, name }) => ({ id, name }));

  const bookings = trip.items.filter((i) => i.list === "BOOKING");
  const packing = trip.items.filter((i) => i.list === "PACKING");

  const tabs: TripTab[] = [
    {
      id: "overview",
      label: "Overview",
      marker: <MapIcon className="size-3.5" aria-hidden />,
      detail: "Map and notes",
      panel: (
        <div className="space-y-6">
          {trip.notes && <p className="max-w-prose text-sm whitespace-pre-line">{trip.notes}</p>}
          <TimeBreakdown
            activities={trip.days.flatMap((d) => d.activities)}
            heading="Whole trip"
            className="max-w-xl"
          />
          <div className="space-y-4">
            <TripMap
              center={center}
              markers={wholeTrip.flatMap((d) => d.markers)}
              lines={wholeTrip.map((d) => d.line)}
              className="h-80 w-full overflow-hidden rounded-xl border sm:h-[28rem]"
              ariaLabel={`Map of every day in ${trip.destination}`}
            />
            <Suspense fallback={<div className="bg-muted h-72 animate-pulse rounded-xl" />}>
              <DestinationGuide destination={trip.destination} />
            </Suspense>
          </div>
          {access === "owner" && (
            <DeleteTripButton
              tripId={trip.id}
              tripTitle={trip.title}
              dayCount={trip.days.length}
              activityCount={trip.days.reduce((n, d) => n + d.activities.length, 0)}
            />
          )}
        </div>
      ),
    },
    ...trip.days.map((day) => ({
      id: `day-${day.dayNumber}`,
      isDay: true,
      label: `Day ${day.dayNumber}`,
      // Matches this day's pins on the trip map.
      marker: (
        <span
          className="size-2 rounded-full in-aria-selected:ring-2 in-aria-selected:ring-white"
          style={{ backgroundColor: dayColor(day.dayNumber) }}
          aria-hidden
        />
      ),
      badge: day.activities.length === 0 ? "empty" : String(day.activities.length),
      detail: day.title ?? "Untitled",
      panel: (
        <DayCard
          tripId={trip.id}
          day={day}
          days={dayOptions}
          near={dayArea(trip.days, day.dayNumber, center)}
          canEdit={canEdit}
          feedback={feedback}
          map={<DayMap day={day} canEdit={canEdit} />}
        />
      ),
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
        <section className="space-y-4" aria-labelledby="bookings-heading">
          <div>
            <h2 id="bookings-heading" className="text-ink text-2xl font-bold tracking-tight">
              Before you go
            </h2>
            <p className="text-muted-foreground text-sm">
              {viewer.kind === "open"
                ? "Anyone with the link can see this page, so leave out booking references and passport numbers."
                : "Only the people on this trip can see this page."}
            </p>
          </div>
          <div className="grid items-start gap-4 md:grid-cols-2">
            <TripChecklist
              tripId={trip.id}
              list="BOOKING"
              items={bookings}
              people={assignable}
              viewerId={viewerId}
            />
            <TripChecklist
              tripId={trip.id}
              list="PACKING"
              items={packing}
              people={assignable}
              viewerId={viewerId}
            />
          </div>
        </section>
      ),
    },
    ...(shared && viewerId
      ? [
          {
            id: "costs",
            label: "Costs",
            marker: <Wallet className="size-3.5" aria-hidden />,
            detail:
              shared.costs.length === 0
                ? "None yet"
                : plural(shared.costs.filter((c) => !c.isPayment).length, "cost"),
            panel: <TripCosts tripId={trip.id} viewerId={viewerId} {...shared} />,
          },
        ]
      : []),
    {
      id: "places",
      label: "Places to visit",
      marker: <Sparkles className="size-3.5 text-[#B66A0C] in-aria-selected:text-ink" aria-hidden />,
      tone: "sun",
      panel: (
        <section className="space-y-4" aria-labelledby="suggestions-heading">
          <div>
            <h2 id="suggestions-heading" className="text-ink text-2xl font-bold tracking-tight">
              Places to visit
            </h2>
            <p className="text-muted-foreground text-sm">
              Popular spots near {trip.destination}.
              {canEdit && " Add one to a day and it shows up on that day’s map."}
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
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <TodayLink
        days={trip.days.map((d) => ({
          tripId: trip.id,
          dayNumber: d.dayNumber,
          date: toDateInput(d.date),
          title: d.title,
        }))}
      />
      <div className="space-y-2">
        <TripDetails
          tripId={trip.id}
          title={trip.title}
          destination={trip.destination}
          notes={trip.notes}
          startDate={toDateInput(trip.startDate)}
          endDate={toDateInput(trip.endDate)}
          travelers={trip.travelers}
          budget={trip.budget}
          budgetCurrency={trip.budgetCurrency}
        >
          <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden />
              {trip.destination}
            </span>
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden />
              {formatRange(trip.startDate, trip.endDate)} · {plural(totalDays, "day")}
            </span>
            <TripBudgetFacts trip={trip} />
          </div>
        </TripDetails>
        {viewerId && (
          <People
            tripId={trip.id}
            viewerId={viewerId}
            people={people}
            isOwner={access === "owner"}
          />
        )}
      </div>

      {/* Overview comes first in the row, but the plan is what opens. */}
      <TripTabs tabs={tabs} defaultId="day-1" />
    </div>
  );
}

/** Only this day's stops. The Overview tab has every day's. */
function DayMap({ day, canEdit }: { day: Parameters<typeof dayMap>[0]; canEdit: boolean }) {
  const { markers, line, unmapped } = dayMap(day);
  if (markers.length === 0) return null;
  return (
    <div className="space-y-2 print:hidden">
      <TripMap
        markers={markers}
        lines={[line]}
        className="h-56 w-full overflow-hidden rounded-xl border sm:h-80"
        ariaLabel={`Map of day ${day.dayNumber}`}
      />
      <UnmappedStops count={unmapped} canEdit={canEdit} />
    </div>
  );
}

async function People({
  tripId,
  viewerId,
  people,
  isOwner,
}: {
  tripId: string;
  viewerId: string;
  people: TripPerson[];
  isOwner: boolean;
}) {
  if (!isOwner) {
    // Email addresses are for the owner only.
    return (
      <TripPeople
        tripId={tripId}
        viewerId={viewerId}
        people={people.map(({ id, name, role }) => ({ id, name, role }))}
      />
    );
  }
  const links = await prisma.tripInvite.findMany({
    where: { tripId, expiresAt: { gt: new Date() } },
  });
  const invites: InviteLink[] = links.map((link) => ({
    role: link.role,
    url: `${authConfig()?.baseUrl ?? ""}/invite/${link.token}`,
    expires: formatDate(link.expiresAt),
  }));
  return <TripPeople tripId={tripId} viewerId={viewerId} people={people} invites={invites} />;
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
