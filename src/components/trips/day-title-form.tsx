"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Pencil } from "lucide-react";

import { renameDay } from "@/app/actions";
import { useCanEdit } from "./trip-access";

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
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSaved = useRef(title ?? "");
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(t);
  }, [saved]);

  function save() {
    const value = inputRef.current?.value.trim() ?? "";
    if (value === lastSaved.current) return;
    const formData = new FormData();
    formData.set("title", value);
    startTransition(async () => {
      const err = await renameDay(tripId, dayId, formData);
      setError(err);
      if (err) return;
      lastSaved.current = value;
      setSaved(true);
    });
  }

  if (!canEdit) return title ?? "Untitled";

  const inputId = `day-title-${dayId}`;

  return (
    <form
      className="group/title flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        inputRef.current?.blur();
      }}
    >
      <label htmlFor={inputId} className="sr-only">
        Day title
      </label>
      <div className="relative min-w-0 flex-1">
        <input
          ref={inputRef}
          id={inputId}
          name="title"
          defaultValue={title ?? ""}
          placeholder="Name this day, e.g. Old Tbilisi"
          maxLength={120}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.currentTarget.value = lastSaved.current;
              e.currentTarget.blur();
            }
          }}
          className="placeholder:text-muted-foreground/70 hover:bg-muted focus-visible:ring-ring/50 focus-visible:bg-background -mx-1.5 w-full rounded-md bg-transparent px-1.5 py-0.5 pr-8 outline-none focus-visible:ring-[3px]"
        />
        <Pencil
          className="text-muted-foreground pointer-events-none absolute top-1/2 right-1 size-3.5 -translate-y-1/2 opacity-60 transition-opacity group-focus-within/title:opacity-0 group-hover/title:opacity-100"
          aria-hidden
        />
      </div>
      <span
        aria-live="polite"
        className={`flex items-center gap-1 text-xs font-normal ${error ? "text-destructive max-w-48" : "text-muted-foreground shrink-0"}`}
      >
        {pending ? (
          "Saving…"
        ) : error ? (
          error
        ) : saved ? (
          <>
            <Check className="size-3.5" aria-hidden />
            Saved
          </>
        ) : null}
      </span>
    </form>
  );
}
