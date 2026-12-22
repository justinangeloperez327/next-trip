"use client";

import { useState } from "react";

import type { FormState } from "@/app/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDays, daysBetweenInclusive, parseDateInput, toDateInput } from "@/lib/dates";
import { FieldError } from "./field-error";

function countDays(start: string, end: string): number | null {
  const from = parseDateInput(start);
  const to = parseDateInput(end);
  return from && to && to >= from ? daysBetweenInclusive(from, to) : null;
}

function plural(count: number): string {
  return `${count} ${count === 1 ? "day" : "days"}`;
}

/**
 * Start and end date of an existing trip. Moving the start moves the end too,
 * so the trip keeps its length until the end date is changed.
 */
export function TripDateFields({
  startDate,
  endDate,
  errors,
}: {
  startDate: string;
  endDate: string;
  errors: FormState["fieldErrors"];
}) {
  const [start, setStart] = useState(startDate);
  const [end, setEnd] = useState(endDate);
  const savedLength = countDays(startDate, endDate) ?? 1;
  // The last valid length, kept while a date is half typed.
  const [length, setLength] = useState(savedLength);

  function changeStart(value: string) {
    setStart(value);
    const from = parseDateInput(value);
    if (from) setEnd(toDateInput(addDays(from, length - 1)));
  }

  function changeEnd(value: string) {
    setEnd(value);
    const count = countDays(start, value);
    if (count) setLength(count);
  }

  const count = countDays(start, end);
  const effects: string[] = [];
  if (count) {
    if (start !== startDate) effects.push("Every day and its stops move to the new dates.");
    if (count > savedLength) {
      effects.push(`Adds ${plural(count - savedLength)} at the end.`);
    } else if (count < savedLength) {
      effects.push(`Removes the last ${plural(savedLength - count)}.`);
    }
  }

  return (
    <div className="space-y-2">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="trip-start">Start date</Label>
          <Input
            id="trip-start"
            name="startDate"
            type="date"
            required
            value={start}
            onChange={(e) => changeStart(e.target.value)}
            aria-invalid={!!errors?.startDate}
            aria-describedby="trip-start-error trip-dates-hint"
          />
          <FieldError id="trip-start-error" errors={errors?.startDate} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="trip-end">End date</Label>
          <Input
            id="trip-end"
            name="endDate"
            type="date"
            required
            min={start}
            value={end}
            onChange={(e) => changeEnd(e.target.value)}
            aria-invalid={!!errors?.endDate}
            aria-describedby="trip-end-error trip-dates-hint"
          />
          <FieldError id="trip-end-error" errors={errors?.endDate} />
        </div>
      </div>
      <p id="trip-dates-hint" aria-live="polite" className="text-muted-foreground text-sm">
        {count ? [`${plural(count)}.`, ...effects].join(" ") : "Pick an end date on or after the start."}
      </p>
    </div>
  );
}
