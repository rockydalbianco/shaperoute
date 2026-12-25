import type { GymPlanSession, GymProgram } from "@shaperoute/shared-types";

import { isRunDay } from "./proposal";
import { type PlanSport, sportOfSession } from "./SportsDoor";
import { sportDays } from "./targetPlan";

/**
 * The days of the guide when its reader goes back to them (TASK-704): a day
 * out moves with its sport instead of being made again beside itself, what
 * was changed by hand stays, and a day of the week never has two workouts
 * (the API refuses such a plan, gym_plans.py).
 */

/** The sports of the door whose days are days out. */
export const OUTING_DOORS = ["walk", "bike", "swim", "mountain"] as const;

function byDay(a: GymPlanSession, b: GymPlanSession): number {
  return a.day - b.day;
}

/** One workout a day: the first written; the list itself when it is so. */
function onceEach(sessions: GymPlanSession[]): GymPlanSession[] {
  const once = sessions.filter(
    (one, i) => sessions.findIndex((other) => other.day === one.day) === i,
  );
  return once.length === sessions.length ? sessions : once;
}

/** A program opened in the guide: one kept with two workouts on a day, by
 * the guide of before TASK-704, has the first of them. */
export function onceADay(program: GymProgram): GymProgram {
  const sessions = onceEach(program.sessions);
  const custom = program.custom.map((week) => {
    const once = onceEach(week.sessions);
    return once === week.sessions ? week : { ...week, sessions: once };
  });
  return sessions === program.sessions &&
    custom.every((week, i) => week === program.custom[i])
    ? program
    : { ...program, sessions, custom };
}

/**
 * The days out of `sessions` on the days their sport has now, in order: the
 * old day of each to its new one (one without a day left is not in it), and
 * the days its sport has more, each an easy one after its longest.
 */
export function outingDaysOn(
  sessions: readonly GymPlanSession[],
  daysOf: (sport: PlanSport) => readonly number[],
  nameOf: (day: Omit<GymPlanSession, "name">) => string,
): { moved: Map<number, number>; more: GymPlanSession[] } {
  const moved = new Map<number, number>();
  const more: GymPlanSession[] = [];
  for (const door of OUTING_DOORS) {
    const own = sessions
      .filter((one) => one.outing !== undefined && sportOfSession(one) === door)
      .sort(byDay);
    const days = [...new Set(daysOf(door))].sort((a, b) => a - b);
    own.forEach((one, i) => {
      if (i < days.length) {
        moved.set(one.day, days[i]);
      }
    });
    const outing = own[0]?.outing;
    if (outing === undefined) {
      continue;
    }
    const longest = Math.max(...own.map((one) => one.outing?.distance_m ?? 0));
    for (const day of days.slice(own.length)) {
      // The first of two days of a sport is the easy one.
      const [easy] = sportDays({
        aim: { sport: outing.sport, keepFit: true },
        level: longest > 0 ? longest : null,
        pool: outing.pool,
        days: [1, 2],
        nameOf,
      });
      more.push({ ...easy, day });
    }
  }
  return { moved, more };
}

function sameWorkout(a: GymPlanSession, b: GymPlanSession): boolean {
  return JSON.stringify({ ...a, day: 0 }) === JSON.stringify({ ...b, day: 0 });
}

/**
 * The days the guide makes again, with what was changed by hand since it
 * made them: a day like the one of `made` in its place among those of its
 * sport is the one of `current`; one its answers changed is the new one.
 */
export function withEdits(
  fresh: readonly GymPlanSession[],
  made: readonly GymPlanSession[],
  current: readonly GymPlanSession[],
): GymPlanSession[] {
  const place = (list: readonly GymPlanSession[], one: GymPlanSession) =>
    list
      .filter((other) => sportOfSession(other) === sportOfSession(one))
      .sort(byDay)
      .indexOf(one);
  return fresh.map((one) => {
    const before = made.find(
      (other) =>
        sportOfSession(other) === sportOfSession(one) &&
        place(made, other) === place(fresh, one),
    );
    const now =
      before === undefined || !sameWorkout(before, one)
        ? undefined
        : current.find(
            (other) =>
              other.day === before.day &&
              isRunDay(other) === isRunDay(one) &&
              (other.outing === undefined) === (one.outing === undefined),
          );
    return now === undefined ? one : { ...now, day: one.day };
  });
}
