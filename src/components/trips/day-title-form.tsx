"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Pencil } from "lucide-react";

import { renameDay } from "@/app/actions";
import { SAVE_FAILED, trySave } from "@/lib/save";
import { cn } from "@/lib/utils";
import { useCanEdit } from "./trip-access";

const PLACEHOLDER = "Name this day, e.g. Old Tbilisi";

export function DayTitleForm({
  tripId,
  dayId,
  title,
}: {
  tripId: string;
  dayId: string;
  title: string | null;
}) {
  const canEdit = useCanEdit();
  const [value, setValue] = useState(title ?? "");
  const lastSaved = useRef(title ?? "");
  // Set by Escape, so leaving the field doesn't save what was typed.
  const cancelled = useRef(false);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(t);
  }, [saved]);

  function save() {
    setError(null);
    if (cancelled.current) {
      cancelled.current = false;
      setValue(lastSaved.current);
      return;
    }
    const next = value.trim();
    setValue(next);
    if (next === lastSaved.current) return;
    const formData = new FormData();
    formData.set("title", next);
    startTransition(async () => {
      const err = await trySave(() => renameDay(tripId, dayId, formData), SAVE_FAILED);
      if (err) {
        // Keep what was typed. Leaving the field again retries.
        setError(err);
        return;
      }
      lastSaved.current = next;
      setSaved(true);
    });
  }

  if (!canEdit) return title ?? "Untitled";

  const inputId = `day-title-${dayId}`;
  const box = "col-start-1 row-start-1 px-1.5 py-0.5 pr-8 wrap-anywhere whitespace-pre-wrap";

  return (
    <div>
      <div className="group/title flex items-start gap-2">
        <label htmlFor={inputId} className="sr-only">
          Day title
        </label>
        <div className="relative -mx-1.5 grid min-w-0 flex-1">
          {/* Same text in the same cell, so the field grows to show all of it. */}
          <span className={cn(box, "invisible")} aria-hidden>
            {value || PLACEHOLDER}
          </span>
          <textarea
            id={inputId}
            name="title"
            rows={1}
            value={value}
            placeholder={PLACEHOLDER}
            maxLength={120}
            aria-describedby={error ? `${inputId}-error` : undefined}
            onChange={(e) => setValue(e.target.value.replace(/\n/g, " "))}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.blur();
              } else if (e.key === "Escape") {
                cancelled.current = true;
                e.currentTarget.blur();
              }
            }}
            className={cn(
              box,
              "placeholder:text-muted-foreground/70 hover:bg-muted focus-visible:ring-ring/50 focus-visible:bg-background w-full resize-none overflow-hidden rounded-md bg-transparent outline-none focus-visible:ring-[3px]"
            )}
          />
          <Pencil
            className="text-muted-foreground pointer-events-none absolute top-1.5 right-2.5 size-3.5 opacity-60 transition-opacity group-focus-within/title:opacity-0 group-hover/title:opacity-100"
            aria-hidden
          />
        </div>
        <span
          aria-live="polite"
          className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs font-normal"
        >
          {pending ? (
            "Saving…"
          ) : saved ? (
            <>
              <Check className="size-3.5" aria-hidden />
              Saved
            </>
          ) : null}
        </span>
      </div>
      {error && (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="text-destructive mt-1 text-sm font-normal"
        >
          {error}
        </p>
      )}
    </div>
  );
}
