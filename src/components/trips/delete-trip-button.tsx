"use client";

import { useTransition } from "react";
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
            This removes all {dayCount} days and {activityCount}{" "}
            {activityCount === 1 ? "activity" : "activities"} in this trip. You can&apos;t undo
            this.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Keep trip</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: "destructive" })}
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              startTransition(() => deleteTrip(tripId));
            }}
          >
            {pending ? "Deleting…" : "Delete trip"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
