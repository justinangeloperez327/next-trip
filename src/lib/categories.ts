import type { ActivityCategory } from "@/generated/prisma/enums";

export const CATEGORIES: { value: ActivityCategory; label: string }[] = [
  { value: "SIGHTSEEING", label: "Sightseeing" },
  { value: "FOOD", label: "Food" },
  { value: "TRANSPORT", label: "Transport" },
  { value: "LODGING", label: "Lodging" },
  { value: "ACTIVITY", label: "Activity" },
  { value: "OTHER", label: "Other" },
];

export function categoryLabel(value: ActivityCategory): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? "Other";
}
