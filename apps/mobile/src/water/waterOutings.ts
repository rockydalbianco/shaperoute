import type { SportOuting } from "@shaperoute/shared-types";

import { decimal } from "../i18n";
import { durationText } from "../route/runTime";
import { runDistanceLabel } from "../units/format";
import { speedIn, speedUnit } from "../units/runFormat";
import type { Units } from "../units/units";
import { countsWaves, inKnots, inNauticalMiles, type WaterSport } from "./waterSport";
import type { WaterTile } from "./waterTodayLayout";
import { knotsLabel, nauticalMilesLabel } from "./waterUnits";

/**
 * What «Today» of the four sports on the water shows (TASK-533 part C,
 * ADR-0428, the sketch the user approved on 2026-12-02), from the outings
 * the API gave (GET /me/sport-outings): the bests and the tiles of the last
 * outing (part C3; this month gave way to the season, waterSeason.ts). Pure, the
 * phone's own clock for the days. A number the API did not know (an outing
 * saved before part C1) counts nothing.
 */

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
    : `${decimal(speedIn(mps, 1000, units))} ${speedUnit(units)}`;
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

/** The average speed of an outing, pauses left out; null without a time. */
export function averageSpeedOf(outing: SportOuting): number | null {
  return outing.duration_s > 0 ? outing.distance_m / outing.duration_s : null;
}

/**
 * The value of one tile of «Last outing» (TASK-533 part C3), in the sport's
 * units; null for a number the API did not know (an outing saved before
 * part C1, a session without waves): the tile then says «–».
 */
export function waterTileValue(
  tile: WaterTile,
  outing: SportOuting,
  sport: WaterSport,
  units: Units,
): string | null {
  switch (tile) {
    case "waves":
      return outing.waves === null || outing.waves === undefined
        ? null
        : String(outing.waves);
    case "longestWave":
      return outing.longest_wave_m === null || outing.longest_wave_m === undefined
        ? null
        : waveLabel(outing.longest_wave_m);
    case "topSpeed":
      return outing.top_speed_mps === null || outing.top_speed_mps === undefined
        ? null
        : waterSpeedLabel(sport, outing.top_speed_mps, units);
    case "distance":
      return waterDistanceLabel(sport, outing.distance_m, units);
    case "time":
      return durationText(outing.duration_s);
    case "avgSpeed": {
      const mps = averageSpeedOf(outing);
      return mps === null ? null : waterSpeedLabel(sport, mps, units);
    }
  }
}
