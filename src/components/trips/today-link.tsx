"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Sun } from "lucide-react";

export type TripDate = {
  tripId: string;
  dayNumber: number;
  /** Calendar date, "2027-01-25". */
  date: string;
  title: string | null;
};

// The date where the phone is, which during a trip is the date at the destination.
function localDate(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Look again when the person comes back to the page, in case it's a new day.
function subscribe(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** Shortcut to today's plan. Shows nothing unless one of the days is today. */
export function TodayLink({ days }: { days: TripDate[] }) {
  const today = useSyncExternalStore(subscribe, localDate, () => null);
  const current = days.filter((d) => d.date === today);
  if (current.length === 0) return null;

  return (
    <div className="space-y-2">
      {current.map((d) => (
        <Link
          key={d.tripId}
          href={`/trips/${d.tripId}/days/${d.dayNumber}`}
          className="bg-ink text-primary-foreground focus-visible:ring-ring/50 flex items-center gap-3 rounded-xl p-4 outline-none focus-visible:ring-[3px]"
        >
          <Sun className="text-sun size-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm opacity-80">Today · Day {d.dayNumber}</span>
            <span className="block font-semibold">{d.title ?? "Open today's plan"}</span>
          </span>
          <ArrowRight className="size-4 shrink-0" aria-hidden />
        </Link>
      ))}
    </div>
  );
}
