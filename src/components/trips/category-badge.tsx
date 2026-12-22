import type { ActivityCategory } from "@/generated/prisma/enums";
import { categoryColor, categoryLabel } from "@/lib/categories";
import { cn } from "@/lib/utils";

/** Stop type label, tinted in the type's colour to match its icon and time bar. */
export function CategoryBadge({
  category,
  className,
}: {
  category: ActivityCategory;
  className?: string;
}) {
  const color = categoryColor(category);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        className
      )}
      style={{ backgroundColor: `${color}17`, color }}
    >
      {categoryLabel(category)}
    </span>
  );
}
