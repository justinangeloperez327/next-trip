"use client";

import { useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";

import { updateTrip } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "./field-error";
import { RemoveDaysDialog } from "./remove-days-dialog";
import { useCanEdit } from "./trip-access";
import { TripBudgetFields } from "./trip-budget-fields";
import { TripDateFields } from "./trip-date-fields";
import { useSaveForm } from "./use-save-form";

type Trip = {
  tripId: string;
  title: string;
  destination: string;
  notes: string | null;
  /** Calendar dates, "2027-01-25". */
  startDate: string;
  endDate: string;
  travelers: number | null;
  budget: number | null;
  budgetCurrency: string | null;
};

/**
 * Trip name with a form to edit it and the rest of the trip's details.
 * `children` sit under the name.
 */
export function TripDetails({ children, ...trip }: Trip & { children: ReactNode }) {
  const canEdit = useCanEdit();
  const [editing, setEditing] = useState(false);

  if (editing) return <TripDetailsForm {...trip} onClose={() => setEditing(false)} />;

  return (
    <>
      <div className="flex items-start gap-1">
        <h1 className="text-ink text-4xl font-bold tracking-tight">{trip.title}</h1>
        {canEdit && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="mt-1"
            aria-label="Edit trip details"
            title="Edit trip"
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden />
          </Button>
        )}
      </div>
      {children}
    </>
  );
}

function TripDetailsForm({
  tripId,
  title,
  destination,
  notes,
  startDate,
  endDate,
  travelers,
  budget,
  budgetCurrency,
  onClose,
}: Trip & { onClose: () => void }) {
  const { state, pending, onSubmit } = useSaveForm(
    (formData) => updateTrip(tripId, formData),
    onClose
  );

  return (
    <form
      id="trip-details-form"
      onSubmit={onSubmit}
      className="bg-card max-w-xl space-y-4 rounded-xl border p-4"
    >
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
        <Label htmlFor="trip-destination">Destination</Label>
        <Input
          id="trip-destination"
          name="destination"
          defaultValue={destination}
          required
          maxLength={120}
          aria-describedby="trip-destination-error"
        />
        <FieldError id="trip-destination-error" errors={state.fieldErrors?.destination} />
      </div>
      <TripDateFields startDate={startDate} endDate={endDate} errors={state.fieldErrors} />
      <TripBudgetFields
        travelers={travelers?.toString()}
        budget={budget?.toString()}
        budgetCurrency={budgetCurrency ?? undefined}
        errors={state.fieldErrors}
      />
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
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
      </div>
      <RemoveDaysDialog removal={state.removal} formId="trip-details-form" pending={pending} />
    </form>
  );
}
