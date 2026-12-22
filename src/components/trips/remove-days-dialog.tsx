"use client";

import { useState } from "react";

import type { TripDayRemoval } from "@/app/actions";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Asks before a shorter trip deletes days that are already planned. Opens for
 * each new `removal` the server sends, and confirms by submitting the form again.
 */
export function RemoveDaysDialog({
  removal,
  formId,
  pending,
}: {
  removal: TripDayRemoval | undefined;
  formId: string;
  pending: boolean;
}) {
  const [dismissed, setDismissed] = useState<TripDayRemoval>();
  if (!removal) return null;

  const one = removal.days.length === 1;
  return (
    <AlertDialog
      open={removal !== dismissed}
      onOpenChange={(open) => {
        if (!open && !pending) setDismissed(removal);
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          document.getElementById("trip-end")?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {one ? "Remove a planned day?" : `Remove ${removal.days.length} planned days?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            The new dates make the trip shorter, so {one ? "this day" : "these days"} and everything
            planned on {one ? "it" : "them"} will be deleted. You can&apos;t undo this. To keep a
            stop, move it to an earlier day first.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
          {removal.days.map((d) => (
            <li key={d.dayNumber} className="flex justify-between gap-4">
              <span className="min-w-0">
                <span className="font-medium">Day {d.dayNumber}</span>
                {d.title && ` · ${d.title}`}
              </span>
              <span className="text-muted-foreground shrink-0">
                {d.stops} {d.stops === 1 ? "stop" : "stops"}
              </span>
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Keep {one ? "day" : "days"}</AlertDialogCancel>
          <Button
            type="submit"
            form={formId}
            name="confirmRemoval"
            value={removal.token}
            variant="destructive"
            disabled={pending}
          >
            {pending ? "Removing…" : `Remove ${one ? "day" : "days"}`}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
