/**
 * How the app writes a time as a clock does, "4:05" or "1:02:03", and to the
 * minute, "42 min" (TASK-576). Before, a dozen screens each wrote their own,
 * and they rounded the seconds in different ways: one could even write
 * "0:60", and 25 s were «0 min» on one card and «1 min» on another page.
 */

import { t } from "../i18n";

/** How a fraction of a second becomes a whole one: `round` for a time that
 * is over, `floor` for a clock that runs, `ceil` for one that counts down. */
export type Rounding = "round" | "floor" | "ceil";

export type ClockOptions = {
  rounding?: Rounding;
  /** With hours (the default), an hour or more reads "1:02:03"; without,
   * the minutes go on, "62:03", as a pace or a short clip writes them. */
  hours?: boolean;
};

const two = (value: number): string => String(value).padStart(2, "0");

/** "0:07", "12:34", "1:02:03": `seconds` on a clock; never below "0:00". */
export function clockText(
  seconds: number,
  { rounding = "round", hours = true }: ClockOptions = {},
): string {
  const whole = Number.isFinite(seconds) ? Math.max(0, Math[rounding](seconds)) : 0;
  const h = hours ? Math.floor(whole / 3600) : 0;
  const m = Math.floor((whole - h * 3600) / 60);
  return h > 0 ? `${h}:${two(m)}:${two(whole % 60)}` : `${m}:${two(whole % 60)}`;
}

/** "1 min", "42 min", "1 h 05 min": a time to the minute, never "0 min" (the
 * user's choice 1 of 2026-12-05: what 18 screens already wrote). */
export function minutesText(seconds: number): string {
  const minutes = Number.isFinite(seconds) ? Math.max(1, Math.round(seconds / 60)) : 1;
  if (minutes < 60) {
    return t("{minutes} min", { minutes });
  }
  return t("{hours} h {minutes} min", {
    hours: Math.floor(minutes / 60),
    minutes: two(minutes % 60),
  });
}
