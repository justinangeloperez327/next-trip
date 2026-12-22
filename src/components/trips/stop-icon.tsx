import { createElement } from "react";

import type { ActivityCategory } from "@/generated/prisma/enums";
import { activityIcon, categoryColor } from "@/lib/categories";
import { cn } from "@/lib/utils";

/** Small tinted tile with a picture of what the stop is. */
export function StopIcon({
  activity,
  className,
}: {
  activity: { title: string; category: ActivityCategory };
  className?: string;
}) {
  const color = categoryColor(activity.category);
  return (
    <span
      className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", className)}
      style={{ backgroundColor: `${color}1A`, color }}
      aria-hidden
    >
      {createElement(activityIcon(activity), { className: "size-[18px]" })}
    </span>
  );
}
