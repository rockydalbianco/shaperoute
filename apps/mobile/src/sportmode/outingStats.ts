import type { SportOuting } from "@shaperoute/shared-types";

import type { OutingMeasure } from "./sportMode";

/**
 * What the pages of «SportOutings» show, from the outings of the season the API
 * gave (GET /me/sport-outings, TASK-526 part A, ADR-0421): pure, the phone's own
 * clock for the days. A climb or a top the API did not know counts nothing.
 */

/** The sums of the season. `top_m` the highest of all; null without one. */
export type SeasonTotals = {
  count: number;
  distance_m: number;
  duration_s: number;
  climb_m: number;
  top_m: number | null;
};

export function totalsOf(outings: readonly SportOuting[]): SeasonTotals {
  let distance = 0;
  let duration = 0;
  let climb = 0;
  let top: number | null = null;
  for (const outing of outings) {
    distance += outing.distance_m;
    duration += outing.duration_s;
    climb += outing.climb_m ?? 0;
    if (outing.top_m !== null && (top === null || outing.top_m > top)) {
      top = outing.top_m;
    }
  }
  return {
    count: outings.length,
    distance_m: distance,
    duration_s: duration,
    climb_m: climb,
    top_m: top,
  };
}

/** The value of an outing in the sport's measure: metres climbed, or run. */
export function valueOf(outing: SportOuting, measure: OutingMeasure): number {
  return measure === "climb" ? (outing.climb_m ?? 0) : outing.distance_m;
}

/** Monday of the week of `day`, at midnight on the phone's clock. */
function mondayOf(day: Date): Date {
  const monday = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

/**
 * This week from Monday, as the gym's (ADR-0398): for each of the seven
 * days, the sum of its outings in the sport's measure, and how many.
 */
export function weekOf(
  outings: readonly SportOuting[],
  today: Date,
  measure: OutingMeasure,
): { value: number; count: number }[] {
  const monday = mondayOf(today).getTime();
  const days = Array.from({ length: 7 }, () => ({ value: 0, count: 0 }));
  for (const outing of outings) {
    const at = new Date(outing.started_at);
    const index = Math.floor(
      (new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime() - monday) /
        86_400_000,
    );
    // A day of a summer-time change is 23 or 25 hours long: rounded down,
    // the index still names the day.
    if (index >= 0 && index < 7) {
      days[index].value += valueOf(outing, measure);
      days[index].count += 1;
    }
  }
  return days;
}

/** The days of this month (1…31) with an outing, and the month's length. */
export function monthOf(
  outings: readonly SportOuting[],
  today: Date,
): { length: number; days: ReadonlySet<number>; count: number } {
  const year = today.getFullYear();
  const month = today.getMonth();
  const days = new Set<number>();
  let count = 0;
  for (const outing of outings) {
    const at = new Date(outing.started_at);
    if (at.getFullYear() === year && at.getMonth() === month) {
      days.add(at.getDate());
      count += 1;
    }
  }
  return { length: new Date(year, month + 1, 0).getDate(), days, count };
}

/** A record of the season: which, its value, the outing that holds it. */
export type OutingBest = {
  kind: "climb" | "top" | "longest" | "farthest";
  value: number;
  outing: SportOuting;
};

/**
 * The records of the season (the user's choice of 2026-11-29): up a
 * mountain the most climb, the highest top and the longest outing; on
 * cross-country skis the farthest and the longest. A record nobody holds
 * (no climb known) is left out; on a tie, the earlier outing keeps it.
 */
export function bestsOf(
  outings: readonly SportOuting[],
  measure: OutingMeasure,
): OutingBest[] {
  const kinds: OutingBest["kind"][] =
    measure === "climb" ? ["climb", "top", "longest"] : ["farthest", "longest"];
  const read = (outing: SportOuting, kind: OutingBest["kind"]): number | null => {
    switch (kind) {
      case "climb":
        return outing.climb_m;
      case "top":
        return outing.top_m;
      case "longest":
        return outing.duration_s;
      case "farthest":
        return outing.distance_m;
    }
  };
  const bests: OutingBest[] = [];
  // The list is the latest first: from the oldest, a tie stays with it.
  const oldestFirst = [...outings].reverse();
  for (const kind of kinds) {
    let best: OutingBest | null = null;
    for (const outing of oldestFirst) {
      const value = read(outing, kind);
      if (value !== null && value > 0 && (best === null || value > best.value)) {
        best = { kind, value, outing };
      }
    }
    if (best !== null) {
      bests.push(best);
    }
  }
  return bests;
}
