import type { Metadata } from "next";

import { NewTripForm } from "@/components/trips/new-trip-form";

export const metadata: Metadata = { title: "Plan a trip" };

export default function NewTripPage() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-ink text-3xl font-bold tracking-tight">Plan a trip</h1>
        <p className="text-muted-foreground text-sm">
          We will create one day in your itinerary for every date in the range.
        </p>
      </div>
      <NewTripForm />
    </div>
  );
}
