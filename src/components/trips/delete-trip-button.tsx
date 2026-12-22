"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";

import { deleteTrip } from "@/app/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { plural } from "@/lib/dates";
import { trySave } from "@/lib/save";

export function DeleteTripButton({
  tripId,
  tripTitle,
  dayCount,
  activityCount,
}: {
  tripId: string;
  tripTitle: string;
  dayCount: number;
  activityCount: number;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Trash2 aria-hidden />
          Delete trip
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete &ldquo;{tripTitle}&rdquo;?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes {dayCount === 1 ? "the 1 day" : `all ${dayCount} days`} and{" "}
            {plural(activityCount, "stop")} in this trip. You can&apos;t undo this.
          </AlertDialogDescription>
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Keep trip</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: "destructive" })}
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              setError(null);
              startTransition(async () => {
                const err = await trySave(async () => {
                  await deleteTrip(tripId);
                  return null;
                }, "Couldn't delete the trip. Check your connection and try again.");
                setError(err);
              });
            }}
          >
            {pending ? "Deleting…" : "Delete trip"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
