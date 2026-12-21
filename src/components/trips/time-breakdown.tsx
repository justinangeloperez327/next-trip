import { Clock } from "lucide-react";

import type { ActivityCategory } from "@/generated/prisma/enums";
import { formatMinutes, timeBreakdown } from "@/lib/categories";
import { cn } from "@/lib/utils";

/**
 * How a day (or trip) splits between driving, sightseeing, food and the rest,
 * from each stop's "time needed".
 */
export function TimeBreakdown({
  activities,
  heading = "Time planned",
  className,
}: {
  activities: { category: ActivityCategory; durationMinutes: number | null }[];
  heading?: string;
  className?: string;
}) {
  const { total, parts } = timeBreakdown(activities);
  if (total === 0) return null;

  return (
    <div className={cn("space-y-2", className)}>
      <p className="flex items-center gap-1.5 text-sm">
        <Clock className="text-muted-foreground size-3.5" aria-hidden />
        <span className="text-muted-foreground">{heading}</span>
        <span className="text-ink font-semibold">{formatMinutes(total)}</span>
      </p>
      <div className="bg-muted flex h-2 overflow-hidden rounded-full" aria-hidden>
        {parts.map((p) => (
          <div
            key={p.category}
            style={{ width: `${(p.minutes / total) * 100}%`, backgroundColor: p.color }}
            title={`${p.label}: ${formatMinutes(p.minutes)}`}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {parts.map((p) => {
          const Icon = p.icon;
          return (
            <li key={p.category} className="flex items-center gap-1.5">
              <Icon className="size-3.5 shrink-0" style={{ color: p.color }} aria-hidden />
              <span className="text-muted-foreground">{p.label}</span>
              <span className="font-medium tabular-nums">{formatMinutes(p.minutes)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
