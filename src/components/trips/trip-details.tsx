"use client";

import { useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";

import { updateTrip } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "./field-error";
import { useSaveForm } from "./use-save-form";

/** Trip name and notes, with an edit form. `children` sit between the two. */
export function TripDetails({
  tripId,
  title,
  notes,
  children,
}: {
  tripId: string;
  title: string;
  notes: string | null;
  children: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const { state, pending, onSubmit } = useSaveForm(
    (formData) => updateTrip(tripId, formData),
    () => setEditing(false)
  );

  if (editing) {
    return (
      <form onSubmit={onSubmit} className="bg-card max-w-xl space-y-4 rounded-xl border p-4">
        <div className="space-y-2">
          <Label htmlFor="trip-title">Trip name</Label>
          <Input
            id="trip-title"
            name="title"
            defaultValue={title}
            required
            maxLength={120}
            autoFocus
            aria-describedby="trip-title-error"
          />
          <FieldError id="trip-title-error" errors={state.fieldErrors?.title} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="trip-notes">Notes (optional)</Label>
          <Textarea
            id="trip-notes"
            name="notes"
            rows={4}
            maxLength={2000}
            defaultValue={notes ?? ""}
          />
          <FieldError id="trip-notes-error" errors={state.fieldErrors?.notes} />
        </div>
        {state.error && (
          <p role="alert" className="text-destructive text-sm">
            {state.error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <>
      <div className="flex items-start gap-1">
        <h1 className="text-ink text-4xl font-bold tracking-tight">{title}</h1>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="mt-1"
          aria-label="Edit trip name and notes"
          title="Edit name and notes"
          onClick={() => setEditing(true)}
        >
          <Pencil aria-hidden />
        </Button>
      </div>
      {children}
      {notes && <p className="max-w-prose text-sm whitespace-pre-line">{notes}</p>}
    </>
  );
}
