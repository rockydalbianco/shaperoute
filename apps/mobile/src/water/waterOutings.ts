import type { SportOuting } from "@shaperoute/shared-types";

import { durationText } from "../route/runTime";
import { runDistanceLabel } from "../units/format";
import { speedIn, speedUnit } from "../units/runFormat";
import type { Units } from "../units/units";
import { countsWaves, inKnots, inNauticalMiles, type WaterSport } from "./waterSport";
import { knotsLabel, nauticalMilesLabel } from "./waterUnits";

/**
 * What «Today» of the four sports on the water shows (TASK-533 part C,
 * ADR-0428, the sketch the user approved on 2026-12-02), from the outings
 * the API gave (GET /me/sport-outings): this month, and the bests. Pure, the
 * phone's own clock for the days. A number the API did not know (an outing
 * saved before part C1) counts nothing.
 */

/** This month's outings: how many, their distance and their time. */
export type WaterMonth = { count: number; distance_m: number; duration_s: number };

export function waterMonthOf(outings: readonly SportOuting[], today: Date): WaterMonth {
  const month: WaterMonth = { count: 0, distance_m: 0, duration_s: 0 };
  for (const outing of outings) {
    const at = new Date(outing.started_at);
    if (
      at.getFullYear() === today.getFullYear() &&
      at.getMonth() === today.getMonth()
    ) {
      month.count += 1;
      month.distance_m += outing.distance_m;
      month.duration_s += outing.duration_s;
    }
  }
  return month;
}

/** A best of the outings on the water: which, its value, who holds it. */
export type WaterBest = {
  kind: "topSpeed" | "longest" | "waves" | "longestWave";
  value: number;
  outing: SportOuting;
};

/** The bests of `sport` (the user's choice 5 of 2026-12-02): the top speed
 * and the longest outing; on a surfboard first the most waves and the
 * longest wave. */
export function waterBestKinds(sport: WaterSport): readonly WaterBest["kind"][] {
  return countsWaves(sport)
    ? ["waves", "longestWave", "topSpeed", "longest"]
    : ["topSpeed", "longest"];
}

function read(outing: SportOuting, kind: WaterBest["kind"]): number | null {
  switch (kind) {
    case "topSpeed":
      return outing.top_speed_mps ?? null;
    case "longest":
      return outing.duration_s;
    case "waves":
      return outing.waves ?? null;
    case "longestWave":
      return outing.longest_wave_m ?? null;
  }
}

/**
 * The bests of the outings given: a best nobody holds (no top speed known)
 * is left out; on a tie the earlier outing keeps it, as the bests of
 * «Outings» (sportmode/outingStats).
 */
export function waterBestsOf(
  outings: readonly SportOuting[],
  sport: WaterSport,
): WaterBest[] {
  const bests: WaterBest[] = [];
  // The list is the latest first: from the oldest, a tie stays with it.
  const oldestFirst = [...outings].reverse();
  for (const kind of waterBestKinds(sport)) {
    let best: WaterBest | null = null;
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

/** «27.4 kn» under sail, on a windsurf and with a kite; «23.5 km/h» (or
 * mph) on a surfboard, as at the end of the outing (water/waterNumbers). */
export function waterSpeedLabel(sport: WaterSport, mps: number, units: Units): string {
  return inKnots(sport)
    ? knotsLabel(mps)
    : `${speedIn(mps, 1000, units).toFixed(1)} ${speedUnit(units)}`;
}

/** «7.30 NM» for a boat, «18.6 km» (or miles) for a board. */
export function waterDistanceLabel(
  sport: WaterSport,
  metres: number,
  units: Units,
): string {
  return inNauticalMiles(sport)
    ? nauticalMilesLabel(metres)
    : runDistanceLabel(metres, units);
}

/** «124 m»: a wave's length, in metres in every unit, as at the end. */
export function waveLabel(metres: number): string {
  return `${Math.round(metres)} m`;
}

/** A best's value as the sport writes it. */
export function waterBestValue(
  best: WaterBest,
  sport: WaterSport,
  units: Units,
): string {
  switch (best.kind) {
    case "topSpeed":
      return waterSpeedLabel(sport, best.value, units);
    case "longest":
      return durationText(best.value);
    case "waves":
      return String(best.value);
    case "longestWave":
      return waveLabel(best.value);
  }
}

/** «84 km · 9 h 10 min»: this month's distance and time; on a surfboard
 * the time alone, the distance of a session saying little. */
export function waterMonthLine(
  sport: WaterSport,
  month: WaterMonth,
  units: Units,
): string {
  const time = durationText(month.duration_s);
  return countsWaves(sport)
    ? time
    : `${waterDistanceLabel(sport, month.distance_m, units)} · ${time}`;
}
