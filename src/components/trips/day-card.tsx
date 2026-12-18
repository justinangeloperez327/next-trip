import Link from "next/link";
import { Clock, MapPin, Route, Trash2 } from "lucide-react";

import { deleteActivity } from "@/app/actions";
import type { Activity, Day } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { categoryLabel } from "@/lib/categories";
import { formatDay } from "@/lib/dates";
import { AddActivityForm } from "./add-activity-form";
import { DayTitleForm } from "./day-title-form";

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
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardDescription>
            Day {day.dayNumber} · {formatDay(day.date)}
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
        {day.activities.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Nothing planned yet. Add the first stop below.
          </p>
        ) : (
          <ul className="space-y-3">
            {day.activities.map((activity) => (
              <li
                key={activity.id}
                className="flex items-start justify-between gap-3 rounded-lg border p-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {activity.time && (
                      <span className="flex items-center gap-1 font-mono text-sm tabular-nums">
                        <Clock className="size-3.5" aria-hidden />
                        {activity.time}
                      </span>
                    )}
                    <span className="font-medium">{activity.title}</span>
                    <Badge variant="secondary">{categoryLabel(activity.category)}</Badge>
                  </div>
                  {activity.location && (
                    <p className="text-muted-foreground flex items-center gap-1 text-sm">
                      <MapPin
                        className={`size-3.5 shrink-0 ${activity.latitude != null ? "text-emerald-600" : ""}`}
                        aria-hidden
                      />
                      {activity.location}
                    </p>
                  )}
                  {activity.notes && (
                    <p className="text-sm whitespace-pre-line">{activity.notes}</p>
                  )}
                </div>
                <form action={deleteActivity.bind(null, tripId, activity.id)}>
                  <Button
                    type="submit"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${activity.title}`}
                    title="Remove"
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <Separator />
        <AddActivityForm tripId={tripId} dayId={day.id} near={near} />
      </CardContent>
    </Card>
  );
}
