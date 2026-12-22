"use client";

import { useActionState } from "react";

import { createTrip, type FormState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SAVE_FAILED, trySave } from "@/lib/save";
import { FieldError } from "./field-error";
import { TripBudgetFields } from "./trip-budget-fields";

export function NewTripForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    (prev, formData) =>
      trySave<FormState, FormState>(() => createTrip(prev, formData), {
        error: SAVE_FAILED,
        values: Object.fromEntries(
          [...formData].filter((e): e is [string, string] => typeof e[1] === "string")
        ),
      }),
    {}
  );
  const errors = state.fieldErrors ?? {};
  const v = state.values ?? {};

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="title">Trip name</Label>
            <Input
              id="title"
              name="title"
              defaultValue={v.title}
              placeholder="e.g. Georgia getaway"
              maxLength={120}
              required
              aria-invalid={!!errors.title}
              aria-describedby="title-error"
            />
            <FieldError id="title-error" errors={errors.title} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="destination">Destination</Label>
            <Input
              id="destination"
              name="destination"
              defaultValue={v.destination}
              placeholder="e.g. Tbilisi, Georgia"
              maxLength={120}
              required
              aria-invalid={!!errors.destination}
              aria-describedby="destination-error"
            />
            <FieldError id="destination-error" errors={errors.destination} />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start date</Label>
              <Input
                id="startDate"
                name="startDate"
                defaultValue={v.startDate}
                type="date"
                required
                aria-invalid={!!errors.startDate}
                aria-describedby="startDate-error"
              />
              <FieldError id="startDate-error" errors={errors.startDate} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="endDate">End date</Label>
              <Input
                id="endDate"
                name="endDate"
                defaultValue={v.endDate}
                type="date"
                required
                aria-invalid={!!errors.endDate}
                aria-describedby="endDate-error"
              />
              <FieldError id="endDate-error" errors={errors.endDate} />
            </div>
          </div>

          <TripBudgetFields
            travelers={v.travelers}
            budget={v.budget}
            budgetCurrency={v.budgetCurrency}
            errors={errors}
          />

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              name="notes"
              defaultValue={v.notes}
              placeholder="Flights, visas, packing reminders…"
              maxLength={2000}
              aria-invalid={!!errors.notes}
              aria-describedby="notes-error"
            />
            <FieldError id="notes-error" errors={errors.notes} />
          </div>

          {state.error && (
            <p role="alert" className="text-destructive text-sm">
              {state.error}
            </p>
          )}

          <Button type="submit" disabled={pending} className="w-full sm:w-auto">
            {pending ? "Creating trip…" : "Create trip"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
