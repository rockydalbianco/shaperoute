import { decimal } from "../i18n";
import { MIN_PACE_M } from "../units/format";

/**
 * Knots and nautical miles (TASK-533, ADR-0428): what a sailor reads. Pure:
 * metres and metres a second in, the numbers out; the units' names are the
 * same in every language.
 */

/** The international nautical mile, in metres. */
export const METRES_PER_NM = 1852;
/** One knot: a nautical mile an hour. */
const MPS_PER_KNOT = METRES_PER_NM / 3600;

export const KNOTS_UNIT = "kn";
export const NAUTICAL_MILES_UNIT = "NM";

/** Metres a second in knots. */
export function knots(mps: number): number {
  return mps / MPS_PER_KNOT;
}

/** Metres in nautical miles. */
export function nauticalMiles(metres: number): number {
  return metres / METRES_PER_NM;
}

/** "6.8": a speed in knots without its unit, written beside it; one decimal
 * in the app's language, as a ride's km/h (ADR-0454). */
export function knotsNumber(mps: number): string {
  return decimal(knots(Math.max(0, mps)));
}

/** "6.8 kn". */
export function knotsLabel(mps: number): string {
  return `${knotsNumber(mps)} ${KNOTS_UNIT}`;
}

/** "5.4 kn": the average speed of `metres` in `ms`; none for a way too
 * short to tell, as a run's pace (`MIN_PACE_M`). */
export function averageKnotsLabel(metres: number, ms: number): string | null {
  return metres < MIN_PACE_M || ms <= 0 ? null : knotsLabel(metres / (ms / 1000));
}

/** "7.30": a distance in nautical miles without its unit; two decimals, as
 * a run's kilometres. */
export function nauticalMilesNumber(metres: number): string {
  return decimal(nauticalMiles(Math.max(0, metres)), 2);
}

/** "7.30 NM". */
export function nauticalMilesLabel(metres: number): string {
  return `${nauticalMilesNumber(metres)} ${NAUTICAL_MILES_UNIT}`;
}
