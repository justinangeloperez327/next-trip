"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";

import { addActivity, type FormState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORIES } from "@/lib/categories";
import { FieldError } from "./field-error";
import { PlaceSearchInput } from "./place-search-input";

export function AddActivityForm({
  tripId,
  dayId,
  near,
}: {
  tripId: string;
  dayId: string;
  near?: { lat: number; lng: number } | null;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(
    addActivity.bind(null, tripId),
    {}
  );
  const titleRef = useRef<HTMLInputElement>(null);
  const errors = state.fieldErrors ?? {};
  const v = state.values ?? {};

  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open, state]);

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Add activity
      </Button>
    );
  }

  const id = (name: string) => `${dayId}-${name}`;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="dayId" value={dayId} />
      <div className="grid gap-4 sm:grid-cols-[7rem_1fr]">
        <div className="space-y-2">
          <Label htmlFor={id("time")}>Time</Label>
          <Input id={id("time")} name="time" type="time" defaultValue={v.time} />
          <FieldError id={id("time-error")} errors={errors.time} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("title")}>What</Label>
          <Input
            ref={titleRef}
            id={id("title")}
            name="title"
            placeholder="e.g. Narikala Fortress"
            required
            defaultValue={v.title}
            aria-invalid={!!errors.title}
            aria-describedby={id("title-error")}
          />
          <FieldError id={id("title-error")} errors={errors.title} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div className="space-y-2">
          <Label htmlFor={id("location")}>Location (optional)</Label>
          <PlaceSearchInput
            key={state.savedAt ?? 0}
            id={id("location")}
            near={near}
            defaultValue={v.location}
            defaultLat={v.latitude}
            defaultLng={v.longitude}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("category")}>Category</Label>
          <select
            id={id("category")}
            name="category"
            defaultValue={v.category ?? "SIGHTSEEING"}
            className="border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={id("notes")}>Notes (optional)</Label>
        <Input id={id("notes")} name="notes" defaultValue={v.notes} />
      </div>
      {state.error && <p className="text-destructive text-sm">{state.error}</p>}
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
