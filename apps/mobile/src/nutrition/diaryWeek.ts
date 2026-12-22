import { addDays, type LocalDay, weekdayOf, weekOf } from "./localDay";

/**
 * The week «Send to my dietitian» sends (TASK-648, the user's answer 2 of
 * 2026-12-22): «This week», Monday to today, or «Last week», Monday to
 * Sunday before it. On Monday the sheet opens on «Last week», the week
 * just over; on the other days on «This week». Days of the phone's own
 * calendar, as the diary (localDay.ts).
 */

export type WeekChoice = "this" | "last";

/** The week the sheet opens on, on `today`. */
export function firstChoice(today: LocalDay): WeekChoice {
  return weekdayOf(today) === "mon" ? "last" : "this";
}

/** The days of the week chosen, Monday first: «This week» stops at today. */
export function daysOfChoice(choice: WeekChoice, today: LocalDay): readonly LocalDay[] {
  if (choice === "last") {
    return weekOf(addDays(today, -7));
  }
  return weekOf(today).filter((day) => day <= today);
}

/** The Monday of the week chosen: the date in the file's name. */
export function mondayOfChoice(choice: WeekChoice, today: LocalDay): LocalDay {
  return weekOf(choice === "last" ? addDays(today, -7) : today)[0] ?? today;
}
