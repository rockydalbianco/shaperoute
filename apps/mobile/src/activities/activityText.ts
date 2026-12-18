import { favoriteTitle } from "../favorites/favoriteRoute";
import { decimal, t, tLater } from "../i18n";
import { clockLabel } from "../navigation/freeRun";
import { paddlePaceLabel } from "../navigation/paddle";
import { swimPaceLabel } from "../navigation/swim";
import { findProfile } from "../sports";
import { MIN_PACE_M, paceLabel, runDistanceLabel } from "../units/format";
import { speedIn, speedUnit } from "../units/runFormat";
import { inKnots, inNauticalMiles, isWaterSport } from "../water/waterSport";
import { averageKnotsLabel, nauticalMilesLabel } from "../water/waterUnits";

/**
 * A run of «My activities» in words (TASK-172): when it began, where, what
 * it drew, how far and how fast. The moment is read on the phone's clock.
 */

// In English; shown with t() in the app's language (TASK-210).
const DAYS = [
  tLater("Sun"),
  tLater("Mon"),
  tLater("Tue"),
  tLater("Wed"),
  tLater("Thu"),
  tLater("Fri"),
  tLater("Sat"),
];
export const MONTHS = [
  tLater("Jan"),
  tLater("Feb"),
  tLater("Mar"),
  tLater("Apr"),
  tLater("May"),
  tLater("Jun"),
  tLater("Jul"),
  tLater("Aug"),
  tLater("Sep"),
  tLater("Oct"),
  tLater("Nov"),
  tLater("Dec"),
];

function two(value: number): string {
  return String(value).padStart(2, "0");
}

/** "Fri 2 Oct 2026": the day the run began, on the phone's clock, without
 * the time (a drawing others see, TASK-117); "" for a moment that is not one. */
export function dayLabel(startedAt: string): string {
  const when = new Date(startedAt);
  if (Number.isNaN(when.getTime())) {
    return "";
  }
  // One text, so a language can put the day and the month in its own order.
  return t("{weekday} {day} {month} {year}", {
    weekday: t(DAYS[when.getDay()]),
    day: String(when.getDate()),
    month: t(MONTHS[when.getMonth()]),
    year: String(when.getFullYear()),
  });
}

/** "Fri 2 Oct 2026 · 08:12": the day and the time the run began, on the
 * phone's clock; "" for a moment that is not one. */
export function startedLabel(startedAt: string): string {
  const when = new Date(startedAt);
  if (Number.isNaN(when.getTime())) {
    return "";
  }
  return `${dayLabel(startedAt)} · ${two(when.getHours())}:${two(when.getMinutes())}`;
}

type Drawn = { shape: string | null; word: string | null; title: string | null };

/** "Trento · Star", "Trento", "Star": where the run began and what its
 * route drew; "Run" when nobody knows either, and for a flight, which is
 * no run, "Paragliding" (TASK-305). */
export function whereAndWhat(
  run: Drawn & { place: string | null; activity?: string },
  /** Whether the run followed a route: without one it drew nothing. */
  withRoute: boolean,
): string {
  const parts = [run.place, withRoute ? favoriteTitle(run) : null].filter(
    (part): part is string => part !== null && part !== "",
  );
  if (parts.length > 0) {
    return parts.join(" · ");
  }
  return run.activity === "paragliding" ? t("Paragliding") : t("Run");
}

/** "4.01 km · 19:00 · 4:44 /km": distance, time and average pace, in the
 * app's units (TASK-182: "2.49 mi · 19:00 · 7:37 /mi"); no pace for a run
 * too short to have one. On the water the pace is a paddler's, "5:37
 * /500 m" (TASK-251); an API before it says no sport, and the pace is a
 * run's. */
export function runFacts(run: {
  distance_m: number;
  duration_s: number;
  /** As the API writes it: "paddling" is an outing on the water,
   * "swimming" a swim (TASK-323 D). */
  activity?: string;
}): string {
  const ms = run.duration_s * 1000;
  return [
    // A boat's in nautical miles (TASK-533 part B).
    inNauticalMiles(run.activity)
      ? nauticalMilesLabel(run.distance_m)
      : runDistanceLabel(run.distance_m),
    clockLabel(ms),
    sportPaceLabel(run.activity, run.distance_m, ms),
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
}

/** The sports of a match indoors: football and five-a-side (TASK-552 part
 * B6b), basketball, tennis and padel (part D1b-A; the API sends these only
 * to an app that reads `indoor_court`). */
const INDOOR_MATCH_ACTIVITIES: readonly string[] = [
  "football",
  "futsal",
  "basketball",
  "tennis",
  "padel",
];

/** Whether `run` is a match indoors (TASK-552 parts B6b and D1b-A): one of
 * INDOOR_MATCH_ACTIVITIES saved without a track and without a route. */
export function isIndoorMatchRun(run: {
  activity?: string;
  route_preview?: unknown;
  track_preview?: readonly unknown[];
}): boolean {
  return (
    run.activity !== undefined &&
    INDOOR_MATCH_ACTIVITIES.includes(run.activity) &&
    (run.route_preview === null || run.route_preview === undefined) &&
    (run.track_preview === undefined || run.track_preview.length === 0)
  );
}

/** "4.21 km (estimate) · 1:05:00": a match indoors, its metres estimated
 * from the steps (part 0 choice 3); with none, its time alone (the user's
 * choice «Sì, solo il tempo»). No pace: a match has none. */
export function indoorMatchFacts(run: {
  distance_m: number;
  duration_s: number;
}): string {
  const time = clockLabel(run.duration_s * 1000);
  return run.distance_m > 0
    ? `${t("{distance} (estimate)", { distance: runDistanceLabel(run.distance_m) })} · ${time}`
    : time;
}

/** The pace of `metres` in `ms` as the sport writes it (src/sports): per
 * 500 m on the water, per 100 m swimming, per km otherwise. A flight has
 * its speed instead, "14.8 km/h", as the page of its post (ADR-0340): a
 * pace per km says nothing in the air (TASK-305); a surf session too, and
 * the three moved by the wind theirs in knots, "5.4 kn" (TASK-533 part B). */
export function sportPaceLabel(
  activity: string | undefined,
  metres: number,
  ms: number,
): string | null {
  if (inKnots(activity)) {
    // Under sail, on a windsurf, with a kite: knots (TASK-533 part B).
    return averageKnotsLabel(metres, ms);
  }
  if (activity === "paragliding" || isWaterSport(activity)) {
    return metres < MIN_PACE_M || ms <= 0
      ? null
      : `${decimal(speedIn(metres, ms))} ${speedUnit()}`;
  }
  switch (findProfile(activity)?.pace) {
    case "paddle":
      return paddlePaceLabel(metres, ms);
    case "swim":
      return swimPaceLabel(metres, ms);
    default:
      return paceLabel(metres, ms);
  }
}
