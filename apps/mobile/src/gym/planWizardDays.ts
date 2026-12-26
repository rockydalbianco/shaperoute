import type { GymPlanSession, GymProgram } from "@shaperoute/shared-types";

import { isBodyweightDay } from "./bodyweight";
import { isLongKind, isRunDay, type Naming, placedOn, withDays } from "./proposal";
import { sessionsOfWeek } from "./program";
import { type PlanSport, sportOfSession } from "./SportsDoor";
import { MAX_TARGET_DAYS, sportDays } from "./targetPlan";
import { longDayOf, raceOf } from "./targetWeeks";
import { targetSportOf } from "./TargetSteps";

/**
 * The days of the guide when its reader goes back to them (TASK-704): each
 * workout stays on its day while that is its sport's, the one that leads to
 * the target is never lost while its sport has a day, what was changed by
 * hand stays, and a day of the week never has two workouts (the API refuses
 * such a plan, gym_plans.py).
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

/** The weeks of a cycle that leads nowhere, at most (gym_plans.py), and
 * those of one that lost what it led to. */
const MAX_CYCLE_WEEKS = 12;
const CYCLE_WEEKS = 8;

/** `program` without a target: no more weeks than such a plan can have. */
function withoutTarget(program: GymProgram): GymProgram {
  const { target: _target, shapes: _shapes, ...rest } = program;
  const weeks = rest.weeks > MAX_CYCLE_WEEKS ? CYCLE_WEEKS : rest.weeks;
  return { ...rest, weeks, custom: rest.custom.filter((one) => one.week <= weeks) };
}

/** A program opened in the guide, without what the API refuses and the guide
 * of before TASK-704 could write: two workouts on a day (the first stays),
 * exercises inside a run or a day out, more than 12 weeks that lead to
 * nothing. The program itself when it has none of these. */
export function mended(program: GymProgram): GymProgram {
  const sound = (sessions: GymPlanSession[]) => {
    const once = onceEach(sessions);
    const odd = (one: GymPlanSession) =>
      one.items.length > 0 && (one.run !== undefined || one.outing !== undefined);
    return once.some(odd)
      ? once.map((one) => (odd(one) ? { ...one, items: [] } : one))
      : once;
  };
  const sessions = sound(program.sessions);
  const custom = program.custom.map((week) => {
    const now = sound(week.sessions);
    return now === week.sessions ? week : { ...week, sessions: now };
  });
  const whole =
    sessions === program.sessions &&
    custom.every((week, i) => week === program.custom[i])
      ? program
      : { ...program, sessions, custom };
  return whole.target === undefined && whole.weeks > MAX_CYCLE_WEEKS
    ? withoutTarget(whole)
    : whole;
}

/** `program` as it is saved: without its target when the workout that leads
 * to it, which `opened` had, is gone. */
export function withoutLostTarget(
  program: GymProgram,
  opened: GymProgram | null,
): GymProgram {
  return opened !== null && longDayOf(opened) !== null && longDayOf(program) === null
    ? withoutTarget(program)
    : program;
}

/** `outs` in week 2 of «Weeks A / B in turn» too, on the days it has not:
 * the turn is of the gym's workouts, not of the days out. */
export function inBothTurns(
  program: GymProgram,
  outs: readonly GymPlanSession[],
): GymProgram {
  if (program.mode !== "alternate" || outs.length === 0) {
    return program;
  }
  return {
    ...program,
    custom: program.custom.map((week) =>
      week.week === 2 ? { ...week, sessions: withMore(week.sessions, outs) } : week,
    ),
  };
}

/** `sessions` with those of `more` whose day is free. */
function withMore(
  sessions: readonly GymPlanSession[],
  more: readonly GymPlanSession[],
): GymPlanSession[] {
  return [
    ...sessions,
    ...more.filter((one) => !sessions.some((other) => other.day === one.day)),
  ].sort(byDay);
}

type DaysOf = (sport: PlanSport) => readonly number[];
type NameOf = (day: Omit<GymPlanSession, "name">) => string;

/** The sports whose workouts come back as they were opened. */
const BACK_DOORS = ["gym", "body", "run", ...OUTING_DOORS] as const;

const isStrength = (one: GymPlanSession) =>
  one.run === undefined && one.outing === undefined;

/** The days of `program` with a workout of bodyweight exercises. What a day
 * is for is asked to the draft after that: its exercises can be changed. */
export function bodyDaysIn(program: GymProgram): number[] {
  return program.sessions.filter(isBodyweightDay).map((one) => one.day);
}

/** Whether a workout of a plan with the bodyweight days `bodyDays` is of
 * `door`. */
function isOf(door: PlanSport, one: GymPlanSession, bodyDays: readonly number[]) {
  return isStrength(one)
    ? door === (bodyDays.includes(one.day) ? "body" : "gym")
    : door === sportOfSession(one);
}

/** The workouts of a door on its days: from the old day to the new one. */
function placedDoor(
  program: GymProgram,
  door: PlanSport,
  days: readonly number[],
  bodyDays: readonly number[],
): { own: GymPlanSession[]; placed: Map<number, number> } {
  const own = program.sessions.filter((one) => isOf(door, one, bodyDays));
  const long = longDayOf(program);
  return {
    own,
    placed: placedOn(
      own,
      days,
      own.some((one) => one === long),
    ),
  };
}

/** Where the days out of `program` go on the days their sports have now. */
export function outingDaysOn(program: GymProgram, daysOf: DaysOf): Map<number, number> {
  return new Map(
    OUTING_DOORS.flatMap((door) => [
      ...placedDoor(program, door, daysOf(door), []).placed,
    ]),
  );
}

/** The days out a sport has more: easy ones after its longest; for a sport
 * the plan had not, those of the guide that keep fit. */
function moreOf(
  door: (typeof OUTING_DOORS)[number],
  own: readonly GymPlanSession[],
  days: readonly number[],
  nameOf: NameOf,
): GymPlanSession[] {
  if (days.length === 0) {
    return [];
  }
  const outing = own[0]?.outing;
  const sport = outing?.sport ?? targetSportOf(door, false);
  if (outing === undefined && days.length <= MAX_TARGET_DAYS) {
    return sportDays({ aim: { sport, keepFit: true }, level: null, days, nameOf });
  }
  const longest = Math.max(0, ...own.map((one) => one.outing?.distance_m ?? 0));
  // The first of two days of a sport is the easy one.
  const [easy] = sportDays({
    aim: { sport, keepFit: true },
    level: longest > 0 ? longest : null,
    pool: outing?.pool,
    days: [1, 2],
    nameOf,
  });
  return days.map((day) => ({ ...easy, day }));
}

/**
 * `program`, a plan kept, on the days its sports have now. A sport whose
 * days were taken off and are back has again the workouts of `opened`, the
 * plan as it was opened, also in the weeks by hand; its days more are easy.
 * `bodyDays`: those of `program`.
 */
export function keptOnDays(
  program: GymProgram,
  opened: GymProgram,
  daysOf: DaysOf,
  naming: Naming,
  nameOf: NameOf,
  bodyDays: readonly number[],
): GymProgram {
  const bodyThen = bodyDaysIn(opened);
  // As written, without the steps of the answers.
  const { adapt: _adapt, ...plain } = opened;
  const back = BACK_DOORS.filter(
    (door) =>
      daysOf(door).length > 0 &&
      placedDoor(program, door, [], bodyDays).own.length === 0 &&
      placedDoor(opened, door, [], bodyThen).own.length > 0,
  );
  const returned = back.flatMap((door) => {
    const { own, placed } = placedDoor(opened, door, daysOf(door), bodyThen);
    return own.flatMap((one) => {
      const day = placed.get(one.day);
      return day === undefined ? [] : [{ from: one.day, door, day }];
    });
  });
  /** Those of `sessions`, of `opened`, on their days of now. */
  const again = (sessions: readonly GymPlanSession[]) =>
    returned.flatMap(({ from, door, day }) =>
      sessions
        .filter((one) => one.day === from && isOf(door, one, bodyThen))
        .map((one) => ({ ...one, day })),
    );
  const taken = new Set(returned.map((one) => one.day));
  const on = withDays(
    program,
    daysOf("gym").filter((day) => !taken.has(day)),
    naming,
    daysOf("run").filter((day) => !taken.has(day)),
    daysOf("body").filter((day) => !taken.has(day)),
    outingDaysOn(program, daysOf),
    bodyDays,
  );
  const whole = withMore(on.sessions, again(opened.sessions));
  const more = OUTING_DOORS.flatMap((door) =>
    moreOf(
      door,
      whole.filter((one) => one.outing !== undefined && sportOfSession(one) === door),
      daysOf(door).filter((day) => !whole.some((one) => one.day === day)),
      nameOf,
    ),
  );
  return inBothTurns(
    {
      ...on,
      sessions: withMore(whole, more),
      custom: on.custom.map((week) => {
        const then = opened.custom.find((one) => one.week === week.week);
        const target = program.target ?? opened.target;
        // One written when they were off had none to begin with.
        const guides = sessionsOfWeek(
          { ...plain, target, custom: [] },
          Math.min(opened.weeks, Math.max(1, week.week)),
        );
        const written = then?.sessions ?? guides;
        // The race can be on a day of no other week; its distance is that of
        // the target now, and only its own.
        const guidesRace = guides.find((one) => one.day === longDayOf(opened)?.day);
        const found =
          week.week === opened.weeks && opened.mode !== "alternate"
            ? then === undefined
              ? guidesRace
              : raceOf(then.sessions, opened)
            : undefined;
        const race =
          found !== undefined && back.some((door) => isOf(door, found, bodyThen))
            ? found
            : undefined;
        const nowRace =
          race === undefined || guidesRace === undefined
            ? race
            : { ...guidesRace, day: race.day };
        const sessions = written.map((one) =>
          one === race && nowRace !== undefined ? nowRace : one,
        );
        // Toward a date it comes first: on its day nothing else is done.
        const dated =
          then !== undefined && target?.on !== undefined && nowRace !== undefined
            ? [nowRace]
            : [];
        return returned.length === 0
          ? week
          : {
              ...week,
              sessions: withMore(
                withMore(dated, week.sessions),
                again(sessions.filter((one) => !dated.includes(one))),
              ),
            };
      }),
    },
    more,
  );
}

function sameWorkout(a: GymPlanSession, b: GymPlanSession): boolean {
  return JSON.stringify({ ...a, day: 0 }) === JSON.stringify({ ...b, day: 0 });
}

/** The workout of `made` that each of `fresh`, of one sport, takes after:
 * the long one the long one, then that of its day, then in order. */
function beforeOf(
  fresh: readonly GymPlanSession[],
  made: readonly GymPlanSession[],
): Map<GymPlanSession, GymPlanSession> {
  const pairs = new Map<GymPlanSession, GymPlanSession>();
  const left = [...made].sort(byDay);
  const pair = (one: GymPlanSession, before: GymPlanSession | undefined) => {
    if (before !== undefined && !pairs.has(one)) {
      pairs.set(one, before);
      left.splice(left.indexOf(before), 1);
    }
  };
  const long = [...fresh].filter(isLongKind).sort(byDay).at(-1);
  if (long !== undefined) {
    pair(long, left.filter(isLongKind).at(-1));
  }
  for (const one of fresh) {
    pair(
      one,
      left.find((other) => other.day === one.day),
    );
  }
  for (const one of [...fresh].sort(byDay)) {
    pair(one, left[0]);
  }
  return pairs;
}

/**
 * The days a new plan is made of again, with what was changed by hand since
 * the guide made them: one like the one of `made` it takes after is that of
 * `current`; one its answers changed is the new one.
 */
export function withEdits(
  fresh: readonly GymPlanSession[],
  made: readonly GymPlanSession[],
  current: readonly GymPlanSession[],
): GymPlanSession[] {
  const pairs = new Map(
    [...new Set(fresh.map(sportOfSession))].flatMap((sport) => [
      ...beforeOf(
        fresh.filter((one) => sportOfSession(one) === sport),
        made.filter((one) => sportOfSession(one) === sport),
      ),
    ]),
  );
  return fresh.map((one) => {
    const before = pairs.get(one);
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
