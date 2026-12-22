"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { Clock, MapPin, Navigation, Pencil, Timer, Trash2, Undo2 } from "lucide-react";

import { deleteActivity, restoreActivity, setActivityDuration } from "@/app/actions";
import type { Activity } from "@/generated/prisma/client";
import { Button } from "@/components/ui/button";
import {
  DURATION_OPTIONS,
  endTime,
  formatMinutes,
  formatMinutesShort,
} from "@/lib/categories";
import { directionsUrl } from "@/lib/geo/directions";
import type { StopFeedback as Feedback } from "@/lib/feedback";
import type { LatLng } from "@/lib/geo/types";
import { SAVE_FAILED, trySave } from "@/lib/save";
import type { DayOption } from "./activity-fields";
import { CategoryBadge } from "./category-badge";
import { EditActivityForm } from "./edit-activity-form";
import { StopFeedback } from "./stop-feedback";
import { StopIcon } from "./stop-icon";
import { useCanEdit } from "./trip-access";

const UNDO_MS = 8000;

export function ActivityList({
  tripId,
  activities,
  days,
  near,
  dayPage = false,
  feedback,
}: {
  tripId: string;
  activities: Activity[];
  /** Days a stop can move to. */
  days: DayOption[];
  near?: LatLng | null;
  /** On the day page: numbers stops like the map's pins and adds directions. */
  dayPage?: boolean;
  /** Votes and comments by stop id. Left out while there are no accounts, and offline. */
  feedback?: Record<string, Feedback> | null;
}) {
  const canEdit = useCanEdit();
  const [visible, update] = useOptimistic(
    activities,
    (list, change: { remove: string } | { id: string; minutes: number }) =>
      "remove" in change
        ? list.filter((a) => a.id !== change.remove)
        : list.map((a) => (a.id === change.id ? { ...a, durationMinutes: change.minutes } : a))
  );
  const [removed, setRemoved] = useState<Activity | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [removed]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [notice]);

  const pinNumbers = new Map(
    visible
      .filter((a) => a.latitude != null && a.longitude != null)
      .map((a, i) => [a.id, i + 1])
  );

  function remove(activity: Activity) {
    setError(null);
    startTransition(async () => {
      update({ remove: activity.id });
      const err = await trySave(() => deleteActivity(tripId, activity.id), SAVE_FAILED);
      if (err) setError(err);
      else setRemoved(activity);
    });
  }

  function changeDuration(activity: Activity, minutes: number) {
    setError(null);
    startTransition(async () => {
      update({ id: activity.id, minutes });
      const err = await trySave(
        () => setActivityDuration(tripId, activity.id, minutes),
        SAVE_FAILED
      );
      if (err) setError(err);
    });
  }

  function undo(activity: Activity) {
    setRemoved(null);
    setError(null);
    startTransition(async () => {
      const result = await trySave(() => restoreActivity(tripId, activity), null);
      if (result?.error) setError(result.error);
      if (!result) {
        // Keep the offer to undo, or the stop would be lost for good.
        setError(SAVE_FAILED);
        setRemoved(activity);
      }
    });
  }

  return (
    <div className="space-y-3">
      {visible.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {canEdit ? "Nothing planned yet. Add the first stop below." : "Nothing planned yet."}
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((activity) => {
            if (editing === activity.id) {
              return (
                <li key={activity.id} className="bg-card border-ink/40 flex rounded-lg border p-3">
                  <EditActivityForm
                    tripId={tripId}
                    activity={activity}
                    days={days}
                    near={near}
                    onClose={(message) => {
                      setEditing(null);
                      setNotice(message ?? null);
                    }}
                  />
                </li>
              );
            }
            const until = endTime(activity.time, activity.durationMinutes);
            const pin = pinNumbers.get(activity.id);
            const directions = dayPage && directionsUrl(activity);
            return (
            <li
              key={activity.id}
              className="bg-card hover:border-ink/25 flex items-start gap-3 rounded-lg border p-3 transition-colors"
            >
              <div className="relative">
                <StopIcon activity={activity} className="max-sm:size-8" />
                {dayPage && (
                  <span
                    className={`ring-card absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full text-[10px] font-bold ring-2 ${pin ? "bg-ink text-white" : "bg-muted text-muted-foreground"}`}
                  >
                    <span aria-hidden>{pin ?? "–"}</span>
                    <span className="sr-only">{pin ? `Stop ${pin}` : "Not on the map"}</span>
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="-my-1 flex flex-wrap items-center gap-x-1">
                  {activity.time && (
                    <span className="text-ink flex items-center gap-1 text-sm font-semibold whitespace-nowrap tabular-nums">
                      <Clock className="text-muted-foreground size-3.5" aria-hidden />
                      <span>
                        {activity.time}
                        {until && <span className="text-muted-foreground font-normal">–{until}</span>}
                      </span>
                    </span>
                  )}
                  {canEdit ? (
                    <DurationPicker
                      activity={activity}
                      onChange={(m) => changeDuration(activity, m)}
                    />
                  ) : (
                    activity.durationMinutes && (
                      <span className="text-muted-foreground flex h-8 items-center gap-1 px-2 text-sm tabular-nums">
                        <Timer className="size-3.5" aria-hidden />
                        <span className="sr-only">Time needed:</span>
                        <span className="text-foreground font-medium">
                          {formatMinutesShort(activity.durationMinutes)}
                        </span>
                      </span>
                    )
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{activity.title}</span>
                  <CategoryBadge category={activity.category} />
                </div>
                {activity.location && (
                  <p className="text-muted-foreground flex items-center gap-1 text-sm">
                    <MapPin
                      className={`size-3.5 shrink-0 ${activity.latitude != null ? "text-ink" : ""}`}
                      aria-hidden
                    />
                    {activity.location}
                  </p>
                )}
                {activity.notes && (
                  <p className="text-sm whitespace-pre-line">{activity.notes}</p>
                )}
                {directions && (
                  <Button asChild variant="outline" size="sm" className="mt-1">
                    <a href={directions} target="_blank" rel="noreferrer">
                      <Navigation aria-hidden />
                      Directions
                      <span className="sr-only">to {activity.title}, opens Google Maps</span>
                    </a>
                  </Button>
                )}
                {feedback && (
                  <StopFeedback
                    tripId={tripId}
                    activityId={activity.id}
                    title={activity.title}
                    feedback={feedback[activity.id]}
                  />
                )}
              </div>
              {canEdit && (
                <div className="flex shrink-0 max-sm:flex-col">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${activity.title}`}
                    title="Edit"
                    onClick={() => {
                      setNotice(null);
                      setEditing(activity.id);
                    }}
                  >
                    <Pencil aria-hidden />
                  </Button>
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
                </div>
              )}
            </li>
            );
          })}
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
        {notice && <p className="text-muted-foreground text-sm">{notice}</p>}
        {error && <p className="text-destructive text-sm">{error}</p>}
      </div>
    </div>
  );
}

function DurationPicker({
  activity,
  onChange,
}: {
  activity: Activity;
  onChange: (minutes: number) => void;
}) {
  const current = activity.durationMinutes;
  const options =
    current && !DURATION_OPTIONS.includes(current)
      ? [...DURATION_OPTIONS, current].sort((a, b) => a - b)
      : DURATION_OPTIONS;
  return (
    <label className="hover:bg-muted text-muted-foreground relative flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 text-sm tabular-nums has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
      <Timer className="size-3.5" aria-hidden />
      <span className="text-foreground font-medium">
        {current ? formatMinutesShort(current) : "Time?"}
      </span>
      <span className="sr-only">Time needed for {activity.title}</span>
      <select
        className="absolute inset-0 cursor-pointer opacity-0"
        value={current ?? ""}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {!current && <option value="">Not set</option>}
        {options.map((m) => (
          <option key={m} value={m}>
            {formatMinutes(m)}
          </option>
        ))}
      </select>
    </label>
  );
}
