"use client";

import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Activity } from "@/generated/prisma/client";
import type { ActivityCategory } from "@/generated/prisma/enums";
import { CATEGORIES, DURATION_OPTIONS, defaultMinutes, formatMinutes } from "@/lib/categories";
import type { LatLng } from "@/lib/geo/types";
import { FieldError } from "./field-error";
import { PlaceSearchInput } from "./place-search-input";

export type DayOption = { id: string; label: string };

const selectClass =
  "border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]";

/** The fields of a stop, shared by the add and edit forms. */
export function ActivityFields({
  idPrefix,
  activity,
  days,
  near,
  errors = {},
}: {
  idPrefix: string;
  /** The stop being edited. Leave out when adding one. */
  activity?: Activity;
  /** Days the stop can move to. Leave out to hide the day picker. */
  days?: DayOption[];
  near?: LatLng | null;
  errors?: Record<string, string[] | undefined>;
}) {
  const titleRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<ActivityCategory>(activity?.category ?? "SIGHTSEEING");
  // Follows the category's usual time until the person picks one.
  const [duration, setDuration] = useState<number | null>(activity?.durationMinutes ?? null);
  const shownDuration = duration ?? defaultMinutes(category);
  const durationChoices = DURATION_OPTIONS.includes(shownDuration)
    ? DURATION_OPTIONS
    : [...DURATION_OPTIONS, shownDuration].sort((a, b) => a - b);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[7rem_1fr]">
        <div className="space-y-2">
          <Label htmlFor={id("time")}>Time</Label>
          <Input id={id("time")} name="time" type="time" defaultValue={activity?.time ?? ""} />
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
            maxLength={200}
            defaultValue={activity?.title}
            aria-invalid={!!errors.title}
            aria-describedby={id("title-error")}
          />
          <FieldError id={id("title-error")} errors={errors.title} />
        </div>
      </div>
      {days && activity && (
        <div className="space-y-2">
          <Label htmlFor={id("day")}>Day</Label>
          <select id={id("day")} name="dayId" defaultValue={activity.dayId} className={selectClass}>
            {days.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem_8rem]">
        <div className="space-y-2">
          <Label htmlFor={id("location")}>Location (optional)</Label>
          <PlaceSearchInput
            id={id("location")}
            near={near}
            defaultValue={activity?.location ?? undefined}
            defaultLat={activity?.latitude?.toString()}
            defaultLng={activity?.longitude?.toString()}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("category")}>Category</Label>
          <select
            id={id("category")}
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ActivityCategory)}
            className={selectClass}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("duration")}>Time needed</Label>
          <select
            id={id("duration")}
            name="durationMinutes"
            value={shownDuration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className={selectClass}
          >
            {durationChoices.map((m) => (
              <option key={m} value={m}>
                {formatMinutes(m)}
              </option>
            ))}
          </select>
          <FieldError id={id("duration-error")} errors={errors.durationMinutes} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={id("notes")}>Notes (optional)</Label>
        <Textarea
          id={id("notes")}
          name="notes"
          rows={2}
          maxLength={2000}
          defaultValue={activity?.notes ?? ""}
        />
        <FieldError id={id("notes-error")} errors={errors.notes} />
      </div>
    </>
  );
}
