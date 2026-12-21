"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { Clock, MapPin, Trash2, Undo2 } from "lucide-react";

import { deleteActivity, restoreActivity } from "@/app/actions";
import type { Activity } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { categoryLabel } from "@/lib/categories";

const UNDO_MS = 8000;

export function ActivityList({
  tripId,
  activities,
}: {
  tripId: string;
  activities: Activity[];
}) {
  const [visible, hide] = useOptimistic(activities, (list, id: string) =>
    list.filter((a) => a.id !== id)
  );
  const [removed, setRemoved] = useState<Activity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [removed]);

  function remove(activity: Activity) {
    setError(null);
    startTransition(async () => {
      hide(activity.id);
      const id = await deleteActivity(tripId, activity.id);
      if (id) setRemoved(activity);
    });
  }

  function undo(activity: Activity) {
    setRemoved(null);
    startTransition(async () => {
      const result = await restoreActivity(tripId, activity);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-3">
      {visible.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nothing planned yet. Add the first stop below.
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((activity) => (
            <li
              key={activity.id}
              className="bg-background/60 hover:bg-background flex items-start justify-between gap-3 rounded-lg border p-3 transition-colors"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {activity.time && (
                    <span className="text-ink flex items-center gap-1 text-sm font-semibold tabular-nums">
                      <Clock className="text-muted-foreground size-3.5" aria-hidden />
                      {activity.time}
                    </span>
                  )}
                  <span className="font-medium">{activity.title}</span>
                  <Badge variant="secondary">{categoryLabel(activity.category)}</Badge>
                </div>
                {activity.location && (
                  <p className="text-muted-foreground flex items-center gap-1 text-sm">
                    <MapPin
                      className={`size-3.5 shrink-0 ${activity.latitude != null ? "text-[#0E7C7B]" : ""}`}
                      aria-hidden
                    />
                    {activity.location}
                  </p>
                )}
                {activity.notes && (
                  <p className="text-sm whitespace-pre-line">{activity.notes}</p>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${activity.title}`}
                title="Remove"
                onClick={() => remove(activity)}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div aria-live="polite">
        {removed && (
          <div className="bg-muted flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm">
            <span className="min-w-0 truncate">Removed &ldquo;{removed.title}&rdquo;</span>
            <Button type="button" variant="outline" size="sm" onClick={() => undo(removed)}>
              <Undo2 aria-hidden />
              Undo
            </Button>
          </div>
        )}
        {error && <p className="text-destructive text-sm">{error}</p>}
      </div>
    </div>
  );
}
