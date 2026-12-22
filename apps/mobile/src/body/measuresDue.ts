import { addDays, isLocalDay, type LocalDay, monthOf } from "../nutrition/localDay";
import { MEASURES, type Measurements } from "./measurements";
import { measureMonthSwitchedOn, type MeasureMonth } from "./measureReminder";
import { measuresPaused } from "./measureMonthOn";

/**
 * When the diary asks for the month's measurements (TASK-674 part A, the
 * user's choice 4). Apart from `measureReminder.ts`, which is loaded with
 * the app (src/startupModules.ts) and so stays light: this one reads the
 * measurements, only when the diary's card is drawn.
 */

/** «Not now» takes the card away for a week, as for the weight. */
export const MEASURE_NOT_NOW_DAYS = 7;

/** The latest day any measurement was written; null with none. */
export function lastMeasureDay(measurements: Measurements): LocalDay | null {
  let last: LocalDay | null = null;
  for (const measure of MEASURES) {
    const day = measurements[measure][measurements[measure].length - 1]?.day;
    if (day !== undefined && (last === null || day > last)) {
      last = day;
    }
  }
  return last;
}

/**
 * Whether the diary shows «Time for your measurements» on `today` (the
 * user's choice 4): only to who wrote a measurement already, from the 1st
 * of the month until one of the month is written, and not in the week
 * after a «Not now». Never while the measurements are paused (TASK-673).
 */
export function measuresDue(
  measurements: Measurements,
  setting: MeasureMonth,
  today: LocalDay,
  switchedOn: boolean = measureMonthSwitchedOn(),
  paused: boolean = measuresPaused(),
): boolean {
  if (!switchedOn || paused || !isLocalDay(today)) {
    return false;
  }
  const last = lastMeasureDay(measurements);
  if (last === null || monthOf(last) === monthOf(today)) {
    return false;
  }
  return (
    setting.notNow === null || today >= addDays(setting.notNow, MEASURE_NOT_NOW_DAYS)
  );
}
