"use client";

import { updateActivity } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { Activity } from "@/generated/prisma/client";
import type { LatLng } from "@/lib/geo/types";
import { ActivityFields, type DayOption } from "./activity-fields";
import { useSaveForm } from "./use-save-form";

export function EditActivityForm({
  tripId,
  activity,
  days,
  near,
  onClose,
}: {
  tripId: string;
  activity: Activity;
  days: DayOption[];
  near?: LatLng | null;
  /** Called after a save, or with nothing when cancelled. */
  onClose: (message?: string) => void;
}) {
  const { state, pending, onSubmit } = useSaveForm(
    (formData) => updateActivity(tripId, activity.id, formData),
    (saved) => onClose(saved.message)
  );

  return (
    <form
      onSubmit={onSubmit}
      aria-label={`Edit ${activity.title}`}
      className="min-w-0 flex-1 space-y-4"
    >
      <ActivityFields
        idPrefix={`edit-${activity.id}`}
        activity={activity}
        days={days}
        near={near}
        errors={state.fieldErrors}
      />
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onClose()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
