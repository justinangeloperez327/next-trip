import type { ActivityCategory } from "@/generated/prisma/enums";

/** A stop in the order the day shows it: by time, then stops with no time. */
export type OrderStop = {
  id: string;
  category: ActivityCategory;
  time: string | null;
  durationMinutes: number | null;
  latitude: number | null;
  longitude: number | null;
};

/** Seconds from one stop to another, by stop id. */
export type TravelCost = (fromId: string, toId: string) => number;

// Meals, trains and check-ins happen when they happen.
const KEEPS_TIME: ActivityCategory[] = ["FOOD", "TRANSPORT", "LODGING"];

const hasPin = (s: OrderStop) => s.latitude != null && s.longitude != null;

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};
const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

type Run = {
  stops: OrderStop[];
  /** Pinned stops just before and after, which stay where they are. */
  before: OrderStop | undefined;
  after: OrderStop | undefined;
};

function runOf(stops: OrderStop[], group: OrderStop[]): Run {
  const pinned = stops.filter(hasPin);
  const at = pinned.indexOf(group[0]);
  return { stops: group, before: pinned[at - 1], after: pinned[at + group.length] };
}

/**
 * Groups of neighbouring stops that can trade places. A timed group ends at any
 * stop that keeps its time or has no pin. Stops with no time form one last group.
 */
function movableGroups(stops: OrderStop[]): OrderStop[][] {
  const groups: OrderStop[][] = [[]];
  for (const s of stops.filter((s) => s.time)) {
    if (hasPin(s) && !KEEPS_TIME.includes(s.category)) groups[groups.length - 1].push(s);
    else groups.push([]);
  }
  groups.push(stops.filter((s) => !s.time && hasPin(s)));
  // With nothing before it, a group's first stop stays first.
  return groups.filter((g) => g.length > 0 && g.length >= (runOf(stops, g).before ? 2 : 3));
}

export function canReorder(stops: OrderStop[]): boolean {
  return movableGroups(stops).length > 0;
}

function length(run: Run, order: OrderStop[], cost: TravelCost): number {
  const path = [run.before, ...order, run.after].filter((s) => s !== undefined);
  return path.reduce((sum, s, i) => (i === 0 ? 0 : sum + cost(path[i - 1].id, s.id)), 0);
}

/**
 * Improves the order by moving one stop, or turning a stretch around, until
 * neither helps. Never longer than the order it starts from.
 */
function shortest(run: Run, cost: TravelCost): OrderStop[] {
  let best = run.stops;
  let bestLength = length(run, best, cost);
  const first = run.before ? 0 : 1;
  for (let improved = true; improved; ) {
    improved = false;
    for (let i = first; i < best.length; i++) {
      for (let j = first; j < best.length; j++) {
        if (i === j) continue;
        const moved = best.toSpliced(i, 1).toSpliced(j, 0, best[i]);
        const turned =
          i < j
            ? [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)]
            : moved;
        for (const order of [moved, turned]) {
          const total = length(run, order, cost);
          // A second's difference isn't worth a change, and rounding can't loop.
          if (total < bestLength - 1) {
            best = order;
            bestLength = total;
            improved = true;
          }
        }
      }
    }
  }
  return best;
}

/**
 * New times for a run: it starts and ends when it did and keeps the same gaps,
 * so the stops around it aren't affected. Null if a start would pass midnight.
 */
function retime(before: OrderStop[], after: OrderStop[]): string[] | null {
  const starts = before.map((s) => toMinutes(s.time!));
  const lasts = (s: OrderStop) => s.durationMinutes ?? 0;
  const times: number[] = [starts[0]];
  for (let i = 1; i < after.length; i++) {
    const gap = starts[i] - (starts[i - 1] + lasts(before[i - 1]));
    times.push(times[i - 1] + lasts(after[i - 1]) + gap);
  }
  // Overlapping stops have a negative gap, which could put them out of order.
  const valid = times.every((t, i) => t < 24 * 60 && (i === 0 || t >= times[i - 1]));
  return valid ? times.map(toTime) : null;
}

/** The day in its shortest order, with new times where stops traded places. */
export function planOrder(stops: OrderStop[], cost: TravelCost): { id: string; time: string | null }[] {
  const plan = [...stops];
  const times = stops.map((s) => s.time);
  for (const group of movableGroups(stops)) {
    const slots = group.map((s) => stops.indexOf(s));
    // Neighbours come from the plan so far, as an earlier group may have changed.
    const order = shortest(runOf(plan, group), cost);
    const newTimes = group[0].time ? retime(group, order) : order.map(() => null);
    if (!newTimes) continue;
    slots.forEach((slot, i) => {
      plan[slot] = order[i];
      times[slot] = newTimes[i];
    });
  }
  return plan.map((s, i) => ({ id: s.id, time: times[i] }));
}
