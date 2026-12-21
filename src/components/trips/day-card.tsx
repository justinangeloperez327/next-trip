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
import { dayColor } from "@/lib/day-colors";
import { formatDay } from "@/lib/dates";
import { ActivityList } from "./activity-list";
import { AddActivityForm } from "./add-activity-form";
import { DayTitleForm } from "./day-title-form";
import { TimeBreakdown } from "./time-breakdown";

type DayWithActivities = Day & { activities: Activity[] };

export function DayCard({
  tripId,
  day,
  near,
}: {
  tripId: string;
  day: DayWithActivities;
  near?: { lat: number; lng: number } | null;
}) {
  const pinned = day.activities.filter((a) => a.latitude != null).length;
  const color = dayColor(day.dayNumber);
  return (
    <Card className="border-l-4" style={{ borderLeftColor: color }}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardDescription className="flex items-center gap-2">
            <span className="font-semibold" style={{ color }}>
              Day {day.dayNumber}
            </span>
            <span>{formatDay(day.date)}</span>
          </CardDescription>
          <Button asChild variant="ghost" size="sm" className="-my-1.5">
            <Link href={`/trips/${tripId}/days/${day.dayNumber}`}>
              <Route aria-hidden />
              {pinned >= 2 ? "Map and route" : "Open day map"}
            </Link>
          </Button>
        </div>
        <CardTitle className="text-lg">
          <DayTitleForm tripId={tripId} dayId={day.id} title={day.title} />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <TimeBreakdown activities={day.activities} />
        <ActivityList tripId={tripId} activities={day.activities} />
        <Separator />
        <AddActivityForm tripId={tripId} dayId={day.id} near={near} />
      </CardContent>
    </Card>
  );
}
