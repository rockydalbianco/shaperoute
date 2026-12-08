import type { GymPlanRun, GymRunKind } from "@shaperoute/shared-types";

import { decimal, t, tLater } from "../i18n";
import { chooseDrawShape, forgetPlanDay } from "../route/drawShapeDoor";
import { saveSport } from "../settings/sport";
import { chooseDrawDistance } from "../units/useDrawDistance";
import { METRES_PER_MILE } from "../units/format";
import { appUnits, type Units } from "../units/units";
import { RUN_NAMES } from "./proposal";
import type { DayShape } from "./shapePlan";

/**
 * A run day of a plan of the gym (TASK-433 C, the user's choices of
 * 2026-11-10): its words, and «Go to the run», which turns «Draw» to «Run»
 * with the day's distance written, so a shape is chosen or the run starts
 * without a route.
 */

/** The kinds, in the guide's order, with their short line; `lineMi` is the
 * line with miles in «Settings» (TASK-560 B), when it says a unit. */
export const RUN_KINDS: readonly {
  kind: GymRunKind;
  title: string;
  line: string;
  lineMi?: string;
}[] = [
  { kind: "easy", title: tLater("Easy@@run"), line: tLater("easy, you can talk") },
  { kind: "intervals", title: tLater("Intervals"), line: tLater("fast + recovery") },
  {
    kind: "long",
    title: tLater("Long@@run"),
    line: tLater("more km, slowly"),
    lineMi: tLater("more miles, slowly"),
  },
];

/** What the day's card says under its title, by kind. */
export const RUN_HINTS: Readonly<Record<GymRunKind, string>> = {
  easy: tLater("Easy, at a pace you can talk at."),
  intervals: tLater("Fast stretches with a slow jog between."),
  long: tLater("Longer than the others, slowly."),
};

/** «45 min». */
function minutesText(seconds: number): string {
  return `${Math.round(seconds / 60)} min`;
}

/** «5.5», «0.5»; with miles «3.4», to a tenth: a run's distance without its
 * unit, as a stepper writes it beside «km» or «mi». */
export function runDistanceValue(metres: number, units: Units = appUnits()): string {
  const value =
    units === "mi" ? Math.round((metres / METRES_PER_MILE) * 10) / 10 : metres / 1000;
  return Number.isInteger(value) ? String(value) : decimal(value);
}

/** «5.5 km», «0.5 km»; with miles «3.4 mi», «0.5 mi», to a tenth (TASK-560
 * A): a run is always in km or mi, even under one. */
export function runDistanceText(metres: number, units: Units = appUnits()): string {
  return `${runDistanceValue(metres, units)} ${units}`;
}

/** The metres of `metres` rounded to the stepper's step: `stepM` with
 * kilometres, half a mile with miles (TASK-560 A, the user's S3). */
export function roundRunDistance(metres: number, stepM: number, units: Units): number {
  if (units === "km") {
    return Math.round(metres / stepM) * stepM;
  }
  const half = METRES_PER_MILE / 2;
  return Math.round(Math.round(metres / half) * half);
}

/** How much: «5.5 km», «3.4 mi» with miles (TASK-560 A), «45 min»,
 * «6 × 400 m», «8 × 1:30»: the reps of intervals stay in metres, as on a
 * track. Only on the screen: the run keeps its metres. */
export function runAmount(run: GymPlanRun, units: Units = appUnits()): string {
  if (run.kind === "intervals") {
    const each =
      run.rep_m !== undefined
        ? `${run.rep_m} m`
        : `${Math.floor((run.rep_s ?? 0) / 60)}:${String((run.rep_s ?? 0) % 60).padStart(2, "0")}`;
    return `${run.reps ?? 1} × ${each}`;
  }
  return run.distance_m !== undefined
    ? runDistanceText(run.distance_m, units)
    : minutesText(run.duration_s ?? 0);
}

/** «Easy run · 5.5 km», «Easy run · 3.4 mi». */
export function runTitle(run: GymPlanRun, units: Units = appUnits()): string {
  return `${t(RUN_NAMES[run.kind])} · ${runAmount(run, units)}`;
}

/** The distance «Draw» is given: the run's, when it is one. */
export function runDistanceM(run: GymPlanRun): number | null {
  return run.kind !== "intervals" && run.distance_m !== undefined
    ? run.distance_m
    : null;
}

/** «Go to the run · 5.5 km»: «Draw» turns to «Run», the distance written;
 * a run of a plan with shapes (TASK-600) its shape or word too. */
export function goToRun(run: GymPlanRun, shape: DayShape | null = null): void {
  saveSport("run");
  const metres = runDistanceM(run);
  if (metres !== null) {
    chooseDrawDistance(metres);
    if (shape === null) {
      forgetPlanDay();
    } else {
      chooseDrawShape(shape, metres);
    }
  }
}
