// Trip dates are stored as Postgres DATE values. We treat them as UTC
// calendar days everywhere so a "Dec 20" trip stays Dec 20 in every timezone.

const DAY_MS = 24 * 60 * 60 * 1000;

export function parseDateInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "2027-01-25", the inverse of parseDateInput. */
export function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function daysBetweenInclusive(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
}

/** "1 day", "9 days". */
export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

const longFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const shortFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDay(date: Date): string {
  return longFormat.format(date);
}

export function formatDate(date: Date): string {
  return shortFormat.format(date);
}

export function formatRange(start: Date, end: Date): string {
  return `${shortFormat.format(start)} – ${shortFormat.format(end)}`;
}
