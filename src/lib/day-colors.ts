/**
 * Each day of a trip gets its own route colour. The same colour marks the
 * day's chip, card, map pins and route line, so a day is easy to spot
 * everywhere. All of them keep white text readable (3:1 or better).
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
