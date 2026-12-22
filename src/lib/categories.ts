import {
  Bath,
  BedDouble,
  CableCar,
  Car,
  Castle,
  Church,
  Coffee,
  Landmark,
  Luggage,
  MapPin,
  MountainSnow,
  Plane,
  ShoppingBag,
  Sparkles,
  Trees,
  UtensilsCrossed,
  Wine,
  type LucideIcon,
} from "lucide-react";

import type { ActivityCategory } from "@/generated/prisma/enums";

type CategoryInfo = {
  value: ActivityCategory;
  label: string;
  /** Name used in the time breakdown, e.g. "3 h driving". */
  timeLabel: string;
  icon: LucideIcon;
  /** The stop type's colour, used on its icon, label and time bar. */
  color: string;
  /** Time a stop of this kind usually takes, used when none is given. */
  defaultMinutes: number;
};

export const CATEGORIES: CategoryInfo[] = [
  { value: "TRANSPORT", label: "Transport", timeLabel: "Driving and transfers", icon: Car, color: "#556574", defaultMinutes: 45 },
  { value: "SIGHTSEEING", label: "Sightseeing", timeLabel: "Sightseeing", icon: Landmark, color: "#2B5FC7", defaultMinutes: 90 },
  { value: "ACTIVITY", label: "Activity", timeLabel: "Activities", icon: Sparkles, color: "#2E7D4A", defaultMinutes: 120 },
  { value: "FOOD", label: "Food", timeLabel: "Food and drink", icon: UtensilsCrossed, color: "#BF5F0A", defaultMinutes: 75 },
  { value: "LODGING", label: "Lodging", timeLabel: "Hotel", icon: BedDouble, color: "#6C4CC0", defaultMinutes: 30 },
  { value: "OTHER", label: "Other", timeLabel: "Other", icon: MapPin, color: "#7A828C", defaultMinutes: 30 },
];

function info(value: ActivityCategory): CategoryInfo {
  return CATEGORIES.find((c) => c.value === value) ?? CATEGORIES[CATEGORIES.length - 1];
}

export function categoryLabel(value: ActivityCategory): string {
  return info(value).label;
}

export function categoryColor(value: ActivityCategory): string {
  return info(value).color;
}

export function defaultMinutes(value: ActivityCategory): number {
  return info(value).defaultMinutes;
}

// A more specific picture when the stop's name gives it away.
const KEYWORD_ICONS: [RegExp, LucideIcon][] = [
  [/\b(flight|fly|airport|land at)\b/i, Plane],
  [/\b(cable car|gondola|funicular|ropeway)\b/i, CableCar],
  [/\b(ski|skiing|slopes?|runs|snowboard)/i, MountainSnow],
  [/\b(baths?|spa|hot springs?)\b/i, Bath],
  [/\b(cathedral|church|monastery|temple|mosque|basilica)\b/i, Church],
  [/\b(fortress|castle|citadel|palace)\b/i, Castle],
  [/\b(market|shop|shopping|souvenirs?)\b/i, ShoppingBag],
  [/\b(wine|winery|bar|supra)\b/i, Wine],
  [/\b(coffee|caf[eé]|hot drink)\b/i, Coffee],
  [/\b(pack|luggage|check out)\b/i, Luggage],
  [/\b(park|garden|forest|hike)\b/i, Trees],
];

/** Icon for a stop: from its name when that's clear, otherwise from its category. */
export function activityIcon(activity: { title: string; category: ActivityCategory }): LucideIcon {
  for (const [pattern, icon] of KEYWORD_ICONS) {
    if (pattern.test(activity.title)) return icon;
  }
  return info(activity.category).icon;
}

/** Choices for "Time needed" in the add form, in minutes. */
export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480];

export function formatMinutes(total: number): string {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Shorter form for tight spots, e.g. "1h 30m". */
export function formatMinutesShort(total: number): string {
  if (total < 60) return `${total}m`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** "09:30" + 90 min → "11:00". Null when the time isn't set. */
export function endTime(time: string | null, minutes: number | null): string | null {
  if (!time || !minutes) return null;
  const [h, m] = time.split(":").map(Number);
  const end = (h * 60 + m + minutes) % (24 * 60);
  return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
}

export type TimeBreakdown = {
  total: number;
  parts: { category: ActivityCategory; label: string; color: string; icon: LucideIcon; minutes: number }[];
};

/** Minutes per kind of stop, largest first. Stops without a time needed are left out. */
export function timeBreakdown(
  activities: { category: ActivityCategory; durationMinutes: number | null }[]
): TimeBreakdown {
  const sums = new Map<ActivityCategory, number>();
  for (const a of activities) {
    if (!a.durationMinutes) continue;
    sums.set(a.category, (sums.get(a.category) ?? 0) + a.durationMinutes);
  }
  const parts = CATEGORIES.filter((c) => sums.has(c.value))
    .map((c) => ({
      category: c.value,
      label: c.timeLabel,
      color: c.color,
      icon: c.icon,
      minutes: sums.get(c.value)!,
    }))
    .sort((a, b) => b.minutes - a.minutes);
  return { total: parts.reduce((n, p) => n + p.minutes, 0), parts };
}
