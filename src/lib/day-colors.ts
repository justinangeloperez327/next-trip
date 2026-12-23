/**
 * Pin and line colours that tell days apart on maps, with a matching dot on
 * each day tab. Everywhere else days use the app's ink, and colour means the
 * type of stop (see categories.ts). All keep white text readable (3:1+).
 */
export const DAY_COLORS = [
  "#0E7C7B", // lagoon
  "#2F62C8", // cobalt
  "#B66A0C", // saffron
  "#B83A6E", // bougainvillea
  "#6650B8", // dusk
  "#3B7D3A", // pine
  "#A84A2A", // canyon
] as const;

export function dayColor(dayNumber: number): string {
  return DAY_COLORS[(Math.max(1, dayNumber) - 1) % DAY_COLORS.length];
}
