"use client";

import { useState, useTransition } from "react";
import { Shuffle, Undo2 } from "lucide-react";

import { optimizeDay, undoOptimizeDay, type FormState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { TravelMode } from "@/lib/geo/types";
import { SAVE_FAILED, trySave } from "@/lib/save";
import { useCanEdit } from "./trip-access";

export function OptimizeDayButton({
  tripId,
  dayId,
  mode,
  disabled,
}: {
  tripId: string;
  dayId: string;
  mode: TravelMode;
  /** No stops on this day can trade places. */
  disabled?: boolean;
}) {
  const canEdit = useCanEdit();
  const [state, setState] = useState<FormState>({});
  const [pending, startTransition] = useTransition();

  function run(save: () => Promise<FormState>, onFailure: FormState) {
    startTransition(async () => {
      const result = await trySave(save, onFailure);
      startTransition(() => setState(result));
    });
  }

  if (!canEdit) return null;

  const { undo } = state;
  const hint = "Meals, transport and hotels keep their times.";
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={disabled || pending}
          onClick={() => run(() => optimizeDay(tripId, dayId, mode), { error: SAVE_FAILED })}
        >
          <Shuffle aria-hidden />
          {pending ? "Saving…" : "Reorder stops for shortest route"}
        </Button>
        {undo && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
              run(() => undoOptimizeDay(tripId, dayId, undo), { error: SAVE_FAILED, undo })
            }
          >
            <Undo2 aria-hidden />
            Undo
          </Button>
        )}
      </div>
      <p
        role="status"
        className={`text-sm ${state.error ? "text-destructive" : "text-muted-foreground"}`}
      >
        {state.error ??
          state.message ??
          (disabled ? `Nothing to reorder on this day. ${hint}` : hint)}
      </p>
    </div>
  );
}
