import type { GymPlanSession, GymPlanWeek, GymProgram } from "@shaperoute/shared-types";

import { sessionsOfWeek } from "./program";
import { weekdayOf, weeksUntil } from "./targetPlan";
import { longDayOf } from "./targetWeeks";

/**
 * The week of the race (TASK-704, the user's choice of 2026-12-25): in the
 * last week of a plan toward a date the target's distance is on the race's
 * day, wherever the long day is in the others, and the day before is free.
 *
 * It is written in the program as a week of its own (`custom`), so the API's
 * calendar, «Today» and an app of before say the same. Nothing in it says
 * that the guide wrote it, as the API takes no field it does not know: it is
 * the guide's when it is, value by value, the one the guide would write for
 * this program; one changed by hand is not, and is never written again.
 */

/** The weeks the guide writes for the race: that of the race and, for a race
 * on a Monday, the one before it, for its Sunday; and the workouts they have
 * no room for. None without a date, when the weeks do not end on it, when
 * the race is already on its day, or when that week was written by hand. */
export function raceWeeksOf(program: GymProgram): {
  weeks: GymPlanWeek[];
  leftOut: GymPlanSession[];
} {
  const none = { weeks: [], leftOut: [] };
  const on = program.target?.on;
  const long = longDayOf(program);
  const last = program.weeks;
  const byHand = (week: number) => program.custom.some((one) => one.week === week);
  if (
    on === undefined ||
    long === null ||
    // Week 1 is the plan itself: the API takes no other.
    last < 2 ||
    last !== weeksUntil(dateOf(program.starts_on), on) ||
    byHand(last)
  ) {
    return none;
  }
  // As written: the steps of the answers are added to it when it is read.
  const { adapt: _adapt, ...plain } = program;
  const week = (number: number) =>
    sessionsOfWeek({ ...plain, custom: [] }, number).sort((a, b) => a.day - b.day);
  const raceDay = weekdayOf(on);
  const full = week(last);
  const others = full.filter((one) => one.day !== long.day);
  const kept = others.filter((one) => one.day !== raceDay && one.day !== raceDay - 1);
  const race = full.find((one) => one.day === long.day);
  const weeks: GymPlanWeek[] = [];
  const leftOut = others.filter((one) => !kept.includes(one));
  if (race !== undefined && (race.day !== raceDay || leftOut.length > 0)) {
    weeks.push({
      week: last,
      sessions: [...kept, { ...race, day: raceDay }].sort((a, b) => a.day - b.day),
    });
  }
  // The day before a Monday is the Sunday of the week before.
  if (raceDay === 1 && last > 2 && !byHand(last - 1)) {
    const before = week(last - 1);
    const sunday = before.filter((one) => one.day === 7);
    if (sunday.length > 0) {
      weeks.unshift({
        week: last - 1,
        sessions: before.filter((one) => one.day !== 7),
      });
      leftOut.unshift(...sunday);
    }
  }
  return { weeks, leftOut };
}

/** `program` with the week of its race written. */
export function withRaceWeek(program: GymProgram): GymProgram {
  const { weeks } = raceWeeksOf(program);
  return weeks.length === 0
    ? program
    : {
        ...program,
        custom: [...program.custom, ...weeks].sort((a, b) => a.week - b.week),
      };
}

/** `program` without the week of the race the guide wrote, to be written
 * again when it is saved; one changed by hand stays. The program itself when
 * there is none. */
export function withoutRaceWeek(program: GymProgram): GymProgram {
  for (const from of [program.weeks - 1, program.weeks]) {
    const without = {
      ...program,
      custom: program.custom.filter((one) => one.week < from),
    };
    if (
      without.custom.length < program.custom.length &&
      same(withRaceWeek(without).custom, program.custom)
    ) {
      return without;
    }
  }
  return program;
}

/** The same values, whatever the order of the fields: the API gives them
 * back in its own. */
function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a, inOrder) === JSON.stringify(b, inOrder);
}

function inOrder(_key: string, value: unknown): unknown {
  return value === null || typeof value !== "object" || Array.isArray(value)
    ? value
    : Object.fromEntries(
        Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      );
}

/** YYYY-MM-DD as a day on the phone's calendar. */
function dateOf(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}
