import type { ReactNode } from "react";
import Link from "next/link";
import { Route } from "lucide-react";

import type { Activity, Day } from "@/generated/prisma/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatDay } from "@/lib/dates";
import type { StopFeedback } from "@/lib/feedback";
import type { DayOption } from "./activity-fields";
import { ActivityList } from "./activity-list";
import { AddActivityForm } from "./add-activity-form";
import { DayTitleForm } from "./day-title-form";
import { TimeBreakdown } from "./time-breakdown";

type DayWithActivities = Day & { activities: Activity[] };

export function DayCard({
  tripId,
  day,
  days,
  near,
  canEdit,
  feedback,
  map,
  offline = false,
}: {
  tripId: string;
  day: DayWithActivities;
  days: DayOption[];
  near?: { lat: number; lng: number } | null;
  canEdit: boolean;
  feedback?: Record<string, StopFeedback> | null;
  /** The day's stops on a map, shown above the list. */
  map?: ReactNode;
  /** Leaves out the link to the map, which needs a connection. */
  offline?: boolean;
}) {
  return (
    <Card className="border-l-ink border-l-4">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardDescription className="flex items-center gap-2">
            <span className="text-ink font-semibold">
              Day {day.dayNumber}
            </span>
            <span>{formatDay(day.date)}</span>
          </CardDescription>
          {!offline && (
            <Button asChild variant="ghost" size="sm" className="-my-1.5">
              <Link href={`/trips/${tripId}/days/${day.dayNumber}`}>
                <Route aria-hidden />
                Map and route
              </Link>
            </Button>
          )}
        </div>
        <CardTitle className="text-lg">
          <DayTitleForm tripId={tripId} dayId={day.id} title={day.title} />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <TimeBreakdown activities={day.activities} />
        {map}
        <ActivityList
          tripId={tripId}
          activities={day.activities}
          days={days}
          near={near}
          feedback={feedback}
        />
        {canEdit && (
          <>
            <Separator />
            <AddActivityForm tripId={tripId} dayId={day.id} near={near} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
