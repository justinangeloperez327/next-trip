"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { addActivity } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { LatLng } from "@/lib/geo/types";
import { ActivityFields } from "./activity-fields";
import { useSaveForm } from "./use-save-form";
import { useCanEdit } from "./trip-access";

export function AddActivityForm({
  tripId,
  dayId,
  near,
}: {
  tripId: string;
  dayId: string;
  near?: LatLng | null;
}) {
  const canEdit = useCanEdit();
  const [open, setOpen] = useState(false);
  const { state, pending, onSubmit } = useSaveForm(
    (formData) => addActivity(tripId, {}, formData),
    () => {}
  );

  if (!canEdit) return null;

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Add activity
      </Button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="dayId" value={dayId} />
      {/* A save starts a fresh set of fields, ready for the next stop. */}
      <ActivityFields
        key={state.savedAt ?? 0}
        idPrefix={`add-${dayId}`}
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
          {pending ? "Adding…" : "Add activity"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
