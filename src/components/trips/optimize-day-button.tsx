"use client";

import { useActionState } from "react";
import { Shuffle } from "lucide-react";

import { optimizeDay, type FormState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { TravelMode } from "@/lib/geo/types";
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
  disabled?: boolean;
}) {
  const canEdit = useCanEdit();
  const [state, action, pending] = useActionState<FormState, FormData>(
    optimizeDay.bind(null, tripId, dayId, mode),
    {}
  );
  if (!canEdit) return null;

  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <Button type="submit" size="sm" disabled={disabled || pending}>
        <Shuffle aria-hidden />
        {pending ? "Finding the best order…" : "Reorder stops for shortest route"}
      </Button>
      <p role="status" className={`text-sm ${state.error ? "text-destructive" : "text-muted-foreground"}`}>
        {state.error ?? state.message ?? ""}
      </p>
    </form>
  );
}
