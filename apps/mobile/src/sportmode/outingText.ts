import type { SportOuting } from "@shaperoute/shared-types";

import { dayLabel } from "../activities/activityText";
import { tPlural } from "../i18n";
import { appLanguage } from "../i18n/language";
import { runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";
import type { OutingMeasure } from "./sportMode";

/**
 * How the pages of «Outings» write their numbers (TASK-526 part A,
 * ADR-0421): heights in metres in every unit, as in the air and on the
 * slopes; distances in the app's units.
 */

/** «2,861 m», «2.861 m»: in the app's language, not the phone's. */
export function metresLabel(metres: number): string {
  return `${Math.round(metres).toLocaleString(appLanguage())} m`;
}

/** «+1,240 m»: metres climbed. */
export function climbLabel(metres: number): string {
  return `+${metresLabel(metres)}`;
}

/** A value in the sport's measure: metres climbed, or the distance. */
export function measureLabel(
  value: number,
  measure: OutingMeasure,
  units: Units,
): string {
  return measure === "climb" ? climbLabel(value) : runDistanceLabel(value, units);
}

/** «2 outings · +2,010 m»: how many, and how much in the sport's measure. */
export function outingsLine(
  count: number,
  value: number,
  measure: OutingMeasure,
  units: Units,
): string {
  const outings = tPlural(count, "{count} outing", "{count} outings");
  return count === 0 ? outings : `${outings} · ${measureLabel(value, measure, units)}`;
}

/** «Sat 28 Nov 2026 · Punta Rossa»: the day, and the outing's
 * name or place when it has one. */
export function outingHeading(outing: SportOuting): string {
  const name = outing.title ?? outing.place;
  const day = dayLabel(outing.started_at);
  return name === null || name.trim() === "" ? day : `${day} · ${name}`;
}

/** «2026-12-01»: a day on the phone's calendar, as the API reads it. */
export function dayText(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${String(day.getDate()).padStart(2, "0")}`;
}

/** The last year to `today`: what «Today» asks for, so the last outing and
 * the week show across the turn of a season. A day more at the end: the API
 * counts the days by UTC, and west of it tonight is already tomorrow. */
export function lastYearOf(today: Date): { from: string; to: string } {
  const day = (offset: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
  return { from: dayText(day(-364)), to: dayText(day(1)) };
}
