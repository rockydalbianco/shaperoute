import type { SportOuting } from "@shaperoute/shared-types";

import { countsWaves, type WaterSport } from "./waterSport";

/**
 * The numbers of the season on the water (TASK-533 part C3; the user's
 * «Sì, così» of 2026-12-05): the calendar year of today, its hours in the
 * water month by month, and one number for each of the last outings, waves
 * on a surfboard, the top speed under sail, on a windsurf and with a kite.
 * From the outings of the last year that «Today» already has; on the
 * phone's clock, as the month of part C2.
 */

/** The year so far: how many outings, how long, how far, how many waves. */
export type WaterSeason = {
  year: number;
  count: number;
  duration_s: number;
  distance_m: number;
  /** The waves of the outings that counted them; null when none did. */
  waves: number | null;
};

/** The outings of today's calendar year, summed. */
export function waterSeasonOf(
  outings: readonly SportOuting[],
  today: Date,
): WaterSeason {
  const year = today.getFullYear();
  const season: WaterSeason = {
    year,
    count: 0,
    duration_s: 0,
    distance_m: 0,
    waves: null,
  };
  for (const outing of outings) {
    if (new Date(outing.started_at).getFullYear() !== year) {
      continue;
    }
    season.count += 1;
    season.duration_s += outing.duration_s;
    season.distance_m += outing.distance_m;
    if (outing.waves !== null && outing.waves !== undefined) {
      season.waves = (season.waves ?? 0) + outing.waves;
    }
  }
  return season;
}

/** The seconds in the water of each month of today's year, January first:
 * always twelve, the months to come at zero. */
export function waterMonthSeconds(
  outings: readonly SportOuting[],
  today: Date,
): number[] {
  const year = today.getFullYear();
  const months = Array.from({ length: 12 }, () => 0);
  for (const outing of outings) {
    const day = new Date(outing.started_at);
    if (day.getFullYear() === year) {
      months[day.getMonth()] += outing.duration_s;
    }
  }
  return months;
}

/** How many outings the chart of each outing shows. */
export const OUTING_CHART_COUNT = 8;

/** What the chart of each outing follows: the waves on a surfboard, the top
 * speed on the other three. */
export type OutingMeasure = "waves" | "topSpeed";

export function outingMeasureOf(sport: WaterSport): OutingMeasure {
  return countsWaves(sport) ? "waves" : "topSpeed";
}

/** One point of the chart of each outing. */
export type OutingPoint = { outing: SportOuting; value: number };

/**
 * The last outings that know the measure, oldest first, as a chart reads
 * left to right; at most `OUTING_CHART_COUNT`. `outings` come newest first,
 * as the API gives them. Waves as they are, speeds in metres a second.
 */
export function outingSeries(
  outings: readonly SportOuting[],
  sport: WaterSport,
): OutingPoint[] {
  const measure = outingMeasureOf(sport);
  const points: OutingPoint[] = [];
  for (const outing of outings) {
    const value = measure === "waves" ? outing.waves : outing.top_speed_mps;
    if (value === null || value === undefined || !Number.isFinite(value)) {
      continue;
    }
    points.push({ outing, value });
    if (points.length === OUTING_CHART_COUNT) {
      break;
    }
  }
  return points.reverse();
}

/** The place of the highest point; the later of two equal, the one the
 * runner remembers. -1 for none. */
export function highestIndex(points: readonly OutingPoint[]): number {
  let best = -1;
  points.forEach((point, i) => {
    if (best === -1 || point.value >= points[best].value) {
      best = i;
    }
  });
  return best;
}
