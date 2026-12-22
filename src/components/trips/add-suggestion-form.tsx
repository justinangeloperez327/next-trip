"use client";

import { useActionState } from "react";
import { Check, Plus } from "lucide-react";

import { addSuggestion, type FormState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { Suggestion } from "@/lib/geo/types";
import { SAVE_FAILED, trySave } from "@/lib/save";
import { useCanEdit } from "./trip-access";

export function AddSuggestionForm({
  tripId,
  suggestion,
  days,
}: {
  tripId: string;
  suggestion: Suggestion;
  days: { id: string; label: string }[];
}) {
  const canEdit = useCanEdit();
  const [state, action, pending] = useActionState<FormState, FormData>(
    (prev, formData) =>
      trySave<FormState, FormState>(() => addSuggestion(tripId, prev, formData), {
        error: SAVE_FAILED,
      }),
    {}
  );
  const selectId = `add-${suggestion.id}`;

  if (!canEdit) return null;

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="title" value={suggestion.name} />
      <input type="hidden" name="location" value={suggestion.name} />
      <input type="hidden" name="category" value={suggestion.category} />
      <input type="hidden" name="latitude" value={suggestion.lat} />
      <input type="hidden" name="longitude" value={suggestion.lng} />
      <input type="hidden" name="time" value="" />
      <input type="hidden" name="notes" value="" />
      <label htmlFor={selectId} className="sr-only">
        Day for {suggestion.name}
      </label>
      <select
        id={selectId}
        name="dayId"
        className="border-input dark:bg-input/30 h-8 min-w-0 flex-1 rounded-md border bg-transparent px-2 text-sm"
      >
        {days.map((d) => (
          <option key={d.id} value={d.id}>
            {d.label}
          </option>
        ))}
      </select>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {state.savedAt && !pending ? <Check aria-hidden /> : <Plus aria-hidden />}
        {pending ? "Adding…" : "Add"}
      </Button>
      <span role="status" className={state.error ? "text-destructive w-full text-sm" : "sr-only"}>
        {state.error ?? state.message ?? ""}
      </span>
    </form>
  );
}
