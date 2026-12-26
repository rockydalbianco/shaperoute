import type {
  GymPlanSession,
  GymPlanTarget,
  GymPlanWeek,
  GymProgram,
} from "@shaperoute/shared-types";

import { sessionsOfWeek } from "./program";
import { dateOf, weekdayOf, weeksUntil } from "./targetPlan";
import { isLongDay, isTargetDay, longDayOf, measureOf, raceOf } from "./targetWeeks";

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
  if (on === undefined || long === null || !endsOnDate(program)) {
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
  if (byHand(last)) {
    leftOut.length = 0;
  } else if (race !== undefined && (race.day !== raceDay || leftOut.length > 0)) {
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
  const last = program.weeks;
  for (const guides of [[last - 1, last], [last], [last - 1]]) {
    const without = {
      ...program,
      custom: program.custom.filter((one) => !guides.includes(one.week)),
    };
    if (
      without.custom.length < program.custom.length &&
      sameValues(withRaceWeek(without).custom, program.custom)
    ) {
      return without;
    }
  }
  return program;
}

/** The same values, whatever the order of the fields: the API gives them
 * back in its own. */
export function sameValues(a: unknown, b: unknown): boolean {
  return JSON.stringify(a, inOrder) === JSON.stringify(b, inOrder);
}

function inOrder(_key: string, value: unknown): unknown {
  return value === null || typeof value !== "object" || Array.isArray(value)
    ? value
    : Object.fromEntries(
        Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      );
}

/** Whether the weeks of `program` end on the date it leads to, in a week
 * that can be written: the first is the plan itself. */
function endsOnDate(program: GymProgram): boolean {
  const on = program.target?.on;
  return (
    on !== undefined &&
    program.weeks >= 2 &&
    program.weeks === weeksUntil(dateOf(program.starts_on), on)
  );
}

/** `program` whose last weeks were written by hand, with the race of that
 * week on its day and the day before free: what is in it stays as written.
 * The program itself when it is so already. */
export function placedByHand(program: GymProgram): {
  program: GymProgram;
  leftOut: GymPlanSession[];
} {
  const target = program.target;
  if (target?.on === undefined || !endsOnDate(program)) {
    return { program, leftOut: [] };
  }
  const raceDay = weekdayOf(target.on);
  const leftOut: GymPlanSession[] = [];
  let moved = false;
  const custom = program.custom.map((week) => {
    const race =
      week.week === program.weeks ? raceOf(week.sessions, program) : undefined;
    // The day before a Monday is the Sunday of the week before.
    const free =
      race !== undefined
        ? [raceDay, raceDay - 1]
        : week.week === program.weeks - 1 && raceDay === 1
          ? [7]
          : [];
    const out = week.sessions.filter((one) => one !== race && free.includes(one.day));
    if (out.length === 0 && (race === undefined || race.day === raceDay)) {
      return week;
    }
    moved = true;
    leftOut.push(...out);
    return {
      ...week,
      sessions: week.sessions
        .filter((one) => !out.includes(one))
        .map((one) => (one === race ? { ...one, day: raceDay } : one))
        .sort((a, b) => a.day - b.day),
    };
  });
  return moved ? { program: { ...program, custom }, leftOut } : { program, leftOut };
}

/** Whether a long workout of the last week can be the race, changed by hand:
 * in minutes, or going further than most of the target. */
function isRaceByHand(one: GymPlanSession, target: GymPlanTarget): boolean {
  const day = one.run ?? one.outing;
  if (day === undefined || !isLongDay(one, target)) {
    return false;
  }
  const metres = measureOf(day, target);
  return metres === null
    ? day.duration_s !== undefined
    : metres > 0.8 * (target.climb_m ?? target.distance_m ?? 0);
}

/** `program` whose last week, by hand, lost its race: an app of before took
 * out of it what was on a day of no other week. The program itself when its
 * race is there, or something else is on its day. */
export function withLostRace(program: GymProgram): GymProgram {
  const target = program.target;
  const long = longDayOf(program);
  const last = program.custom.find((one) => one.week === program.weeks);
  if (
    target === undefined ||
    long === null ||
    last === undefined ||
    // Week B is no race's week.
    program.mode === "alternate" ||
    last.sessions.some((one) => isRaceByHand(one, target))
  ) {
    return program;
  }
  const day = target.on !== undefined ? weekdayOf(target.on) : long.day;
  const ofSport = (sessions: readonly GymPlanSession[]) =>
    sessions.filter((one) => isTargetDay(one, target)).length;
  if (
    last.sessions.some(
      (one) => one.day === day || (one.day === long.day && isLongDay(one, target)),
    ) ||
    ofSport(last.sessions) >= ofSport(program.sessions)
  ) {
    return program;
  }
  const { adapt: _adapt, ...plain } = program;
  const race = sessionsOfWeek({ ...plain, custom: [] }, program.weeks).find(
    (one) => one.day === long.day,
  );
  return race === undefined
    ? program
    : {
        ...program,
        custom: program.custom.map((week) =>
          week === last
            ? {
                ...week,
                sessions: [...week.sessions, { ...race, day }].sort(
                  (a, b) => a.day - b.day,
                ),
              }
            : week,
        ),
      };
}
