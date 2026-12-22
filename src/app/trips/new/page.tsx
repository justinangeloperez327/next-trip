import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { NewTripForm } from "@/components/trips/new-trip-form";
import { getViewer, signInPath } from "@/lib/access";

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
      <Suspense fallback={<div className="bg-muted h-96 animate-pulse rounded-xl" />}>
        <SignedInForm />
      </Suspense>
    </div>
  );
}

async function SignedInForm() {
  const viewer = await getViewer();
  if (viewer.kind === "signed-out") redirect(signInPath("/trips/new"));
  return <NewTripForm />;
}
