import type {
  GymPlanGoal,
  GymPlanItem,
  GymPlanMode,
  GymPlanRun,
  GymPlanSession,
  GymPlanWeek,
  GymProgram,
  GymRunKind,
} from "@shaperoute/shared-types";

import { tLater } from "../i18n";
import type { Language } from "../i18n/languages";
import {
  BODYWEIGHT_GOALS,
  type Equipment,
  bodyweightSession,
  equipmentOf,
  isBodyweightDay,
} from "./bodyweight";
import { type GymGroup, gymExercise } from "./catalog";
import { groupName } from "./groups";
import { DEFAULT_STEP_KG } from "./program";
import { isLongDay, longDayOf, raceOf } from "./targetWeeks";

/**
 * The plan the guide proposes (docs/sports/gym.md «Le schede guidate», the
 * user's choices of 2026-11-10): from the goal and the days of the week, a
 * workout for each day with exercises of the catalog and the sets and reps
 * of the goal, ready to start and to retouch. The loads stay empty: the
 * owner writes them at the first workout.
 */

/** The goals, in the guide's order, with what each sets. */
export const GOALS: readonly {
  goal: GymPlanGoal;
  title: string;
  /** Sets × reps of the first exercises, of the others, the rest. */
  main: { sets: number; reps: number };
  other: { sets: number; reps: number };
  restS: number;
  /** Seconds of a timed exercise. */
  holdS: number;
  /** Exercises a workout. */
  count: number;
}[] = [
  {
    goal: "muscle",
    title: tLater("More muscle"),
    main: { sets: 4, reps: 10 },
    other: { sets: 3, reps: 12 },
    restS: 90,
    holdS: 45,
    count: 5,
  },
  {
    goal: "strength",
    title: tLater("More strength"),
    main: { sets: 5, reps: 5 },
    other: { sets: 3, reps: 8 },
    restS: 180,
    holdS: 45,
    count: 5,
  },
  {
    goal: "tone",
    title: tLater("Tone up and lose weight"),
    main: { sets: 3, reps: 15 },
    other: { sets: 3, reps: 15 },
    restS: 45,
    holdS: 60,
    count: 5,
  },
  {
    goal: "fit",
    title: tLater("Get back in shape"),
    main: { sets: 3, reps: 12 },
    other: { sets: 3, reps: 12 },
    restS: 60,
    holdS: 30,
    count: 4,
  },
];

export function goalOf(goal: GymPlanGoal | undefined): (typeof GOALS)[number] {
  return GOALS.find((one) => one.goal === goal) ?? GOALS[0];
}

/** A workout the guide can propose: its name (the English text, or the
 * one muscle group it works) and its exercises, the main ones first. */
type Workout = ({ name: string } | { group: GymGroup }) & {
  exercises: readonly string[];
};

/** How the guide writes the workouts' names: `t` for the English texts,
 * the language for the groups' names (groups.ts: «Back» is «Indietro» in
 * the app's texts). */
export type Naming = { t: (text: string) => string; language: Language };

const FULL_A: Workout = {
  name: tLater("Full body A"),
  exercises: ["back_squat", "bench_press", "lat_pulldown", "overhead_press", "plank"],
};
const FULL_B: Workout = {
  name: tLater("Full body B"),
  exercises: [
    "leg_press",
    "dumbbell_bench_press",
    "seated_cable_row",
    "lateral_raise",
    "crunch",
  ],
};
const PUSH: Workout = {
  name: tLater("Chest, shoulders, triceps"),
  exercises: [
    "bench_press",
    "incline_bench_press",
    "overhead_press",
    "lateral_raise",
    "triceps_pushdown",
  ],
};
const PULL: Workout = {
  name: tLater("Back, biceps"),
  exercises: [
    "lat_pulldown",
    "seated_cable_row",
    "dumbbell_row",
    "face_pull",
    "barbell_curl",
  ],
};
const LEGS: Workout = {
  name: tLater("Legs, core"),
  exercises: ["back_squat", "leg_press", "leg_curl", "standing_calf_raise", "plank"],
};
const UPPER_A: Workout = {
  name: tLater("Upper body A"),
  exercises: [
    "bench_press",
    "barbell_row",
    "overhead_press",
    "barbell_curl",
    "triceps_pushdown",
  ],
};
const UPPER_B: Workout = {
  name: tLater("Upper body B"),
  exercises: [
    "dumbbell_bench_press",
    "lat_pulldown",
    "dumbbell_shoulder_press",
    "hammer_curl",
    "skull_crusher",
  ],
};
const LOWER_A: Workout = {
  name: tLater("Lower body A"),
  exercises: [
    "back_squat",
    "romanian_deadlift",
    "leg_extension",
    "standing_calf_raise",
    "plank",
  ],
};
const LOWER_B: Workout = {
  name: tLater("Lower body B"),
  exercises: [
    "leg_press",
    "hip_thrust",
    "leg_curl",
    "seated_calf_raise",
    "hanging_leg_raise",
  ],
};
const CHEST: Workout = {
  group: "chest",
  exercises: [
    "bench_press",
    "incline_bench_press",
    "pec_deck",
    "chest_press_machine",
    "dips",
  ],
};
const BACK: Workout = {
  group: "back",
  exercises: [
    "lat_pulldown",
    "barbell_row",
    "seated_cable_row",
    "straight_arm_pulldown",
    "back_extension",
  ],
};
const LEGS_ONLY: Workout = {
  group: "legs",
  exercises: [
    "back_squat",
    "leg_press",
    "romanian_deadlift",
    "leg_extension",
    "leg_curl",
  ],
};
const SHOULDERS: Workout = {
  group: "shoulders",
  exercises: ["overhead_press", "lateral_raise", "rear_delt_fly", "face_pull", "shrug"],
};
const ARMS: Workout = {
  name: tLater("Arms, core"),
  exercises: [
    "barbell_curl",
    "triceps_pushdown",
    "hammer_curl",
    "overhead_triceps_extension",
    "crunch",
  ],
};

/** The workouts of a week of `count` days, in their order. */
const SPLITS: Readonly<Record<number, readonly Workout[]>> = {
  1: [FULL_A],
  2: [FULL_A, FULL_B],
  3: [PUSH, PULL, LEGS],
  4: [UPPER_A, LOWER_A, UPPER_B, LOWER_B],
  5: [CHEST, BACK, LEGS_ONLY, SHOULDERS, ARMS],
  6: [PUSH, PULL, LEGS, UPPER_B, LOWER_B, ARMS],
  7: [PUSH, PULL, LEGS, UPPER_B, LOWER_B, ARMS, FULL_B],
};

/** The second week of «two weeks in turn»: other exercises of the same
 * muscles, by the split of the first. */
const TURNS: Readonly<Record<number, readonly Workout[]>> = {
  1: [FULL_B],
  2: [FULL_B, FULL_A],
  3: [UPPER_B, LOWER_B, ARMS],
  4: [UPPER_B, LOWER_B, UPPER_A, LOWER_A],
  5: [PUSH, PULL, LOWER_B, UPPER_B, ARMS],
  6: [UPPER_A, LOWER_A, FULL_A, PUSH, PULL, LEGS],
  7: [UPPER_A, LOWER_A, FULL_A, PUSH, PULL, LEGS, ARMS],
};

/** The days the guide picks for `count` workouts a week: a day of rest in
 * between where it can. */
export function proposedDays(count: number): number[] {
  switch (count) {
    case 1:
      return [1];
    case 2:
      return [1, 4];
    case 3:
      return [1, 3, 5];
    case 4:
      return [1, 2, 4, 5];
    case 5:
      return [1, 2, 3, 4, 5];
    case 6:
      return [1, 2, 3, 4, 5, 6];
    default:
      return [1, 2, 3, 4, 5, 6, 7];
  }
}

/** An exercise of the catalog with the values of `goal`. */
export function proposedItem(
  key: string,
  goal: GymPlanGoal,
  main: boolean,
): GymPlanItem {
  const kind = gymExercise(key)?.kind ?? "load";
  const values = goalOf(goal);
  const { sets, reps } = main ? values.main : values.other;
  if (kind === "timed") {
    return { exercise: key, kind, sets: values.other.sets, duration_s: values.holdS };
  }
  if (kind === "cardio") {
    return { exercise: key, kind, sets: 1, duration_s: 600 };
  }
  return { exercise: key, kind, sets, reps };
}

function sessionOf(
  workout: Workout,
  day: number,
  goal: GymPlanGoal,
  naming: Naming,
): GymPlanSession {
  const count = goalOf(goal).count;
  return {
    day,
    name:
      "group" in workout
        ? groupName(workout.group, naming.language)
        : naming.t(workout.name),
    items: workout.exercises
      .slice(0, count)
      .map((key, index) => proposedItem(key, goal, index < 2)),
  };
}

/**
 * The program the guide proposes for `goal` on `days` (1 Monday to 7
 * Sunday), changing as `mode` says over `weeks`; the workouts' names are
 * written in the app's language, and the plan keeps them as written.
 */
/** The run days the guide picks for `count` runs: the days without the
 * gym, Tuesday and Saturday first (TASK-433 C). */
const RUN_DAY_ORDER = [2, 6, 4, 7, 3, 5, 1];

export function proposedRunDays(count: number, gymDays: number[]): number[] {
  return RUN_DAY_ORDER.filter((day) => !gymDays.includes(day))
    .slice(0, Math.max(0, count))
    .sort((a, b) => a - b);
}

/** The names of the run days, by kind. */
export const RUN_NAMES: Readonly<Record<GymRunKind, string>> = {
  easy: tLater("Easy run"),
  intervals: tLater("Intervals"),
  long: tLater("Long run"),
};

/** The runs the guide proposes, in order: easy, long, intervals; shorter
 * to get back in shape. */
export function proposedRun(index: number, goal: GymPlanGoal): GymPlanRun {
  const fit = goal === "fit";
  switch (index % 3) {
    case 0:
      return { kind: "easy", distance_m: fit ? 3000 : 5000 };
    case 1:
      return { kind: "long", distance_m: fit ? 5000 : 8000 };
    default:
      return fit
        ? { kind: "intervals", reps: 5, rep_m: 200 }
        : { kind: "intervals", reps: 6, rep_m: 400 };
  }
}

/** The workout that grows in a sport with a distance. */
export function isLongKind(one: GymPlanSession): boolean {
  const kind = one.run?.kind ?? one.outing?.kind;
  return kind === "long" || kind === "climb";
}

/**
 * Where the workouts of a sport go on the days it has now, from the old day
 * of each to its new one (TASK-704): each stays on its day while that is
 * still one of its sport's; the others take the days left, the long one
 * first and the last of them. One without a day is not in it, but the long
 * one `toTarget`, which leads to it, takes the day of another.
 */
export function placedOn(
  own: readonly GymPlanSession[],
  days: readonly number[],
  toTarget: boolean,
): Map<number, number> {
  const placed = new Map<number, number>();
  const free = new Set(days);
  for (const one of own) {
    if (free.delete(one.day)) {
      placed.set(one.day, one.day);
    }
  }
  const long = own.filter(isLongKind).sort(byDay).at(-1);
  if (long !== undefined && !placed.has(long.day)) {
    const taken = [...placed.keys()].sort((a, b) => a - b).at(-1);
    if (free.size === 0 && toTarget && taken !== undefined) {
      placed.delete(taken);
      free.add(taken);
    }
    if (free.size > 0) {
      const day = Math.max(...free);
      free.delete(day);
      placed.set(long.day, day);
    }
  }
  const left = [...free].sort((a, b) => a - b);
  for (const one of [...own].sort(byDay)) {
    const day = placed.has(one.day) ? undefined : left.shift();
    if (day !== undefined) {
      placed.set(one.day, day);
    }
  }
  // Of two long ones the last leads to the target: it is still the same one.
  const lead = long === undefined ? undefined : placed.get(long.day);
  if (toTarget && long !== undefined && lead !== undefined) {
    const after = own
      .filter((one) => isLongKind(one) && (placed.get(one.day) ?? 0) > lead)
      .sort((a, b) => (placed.get(a.day) ?? 0) - (placed.get(b.day) ?? 0))
      .at(-1);
    if (after !== undefined) {
      placed.set(long.day, placed.get(after.day) ?? lead);
      placed.set(after.day, lead);
    }
  }
  return placed;
}

/** Whether week 2 of «Weeks A / B in turn» has only workouts the guide gives
 * a week B, for as many days as it had when it was made: the days of week 1,
 * its runs and its days out can be others now. */
export function isGuidesTurn(program: GymProgram): boolean {
  const week = program.custom.find((one) => one.week === 2);
  const goal = program.goal ?? "muscle";
  const naming: Naming = { t: (text) => text, language: "en" };
  const equipment = equipmentOf({ sessions: week?.sessions ?? [] });
  const itemsOf = (one: GymPlanSession) =>
    JSON.stringify(one.items.map((item) => [item.exercise, item.sets, item.reps]));
  const guides = new Set(
    [
      ...Object.values(TURNS)
        .flat()
        .map((workout) => sessionOf(workout, 1, goal, naming)),
      ...[0, 1].map((turn) => bodyweightSession(turn, 1, goal, equipment, naming.t)),
    ].map(itemsOf),
  );
  return (week?.sessions ?? []).every(
    (one) => one.items.length === 0 || guides.has(itemsOf(one)),
  );
}

/** Which run a day more gets: the first kind the plan has not, never a
 * second long one; only easy ones toward a target, whose runs grow. */
function runIndex(runs: readonly GymPlanSession[], toTarget: boolean): number {
  if (toTarget) {
    return 0;
  }
  const missing = [0, 1, 2].find(
    (index) => !runs.some((one) => one.run?.kind === proposedRun(index, "muscle").kind),
  );
  return missing ?? runs.length;
}

function runSession(
  day: number,
  index: number,
  goal: GymPlanGoal,
  naming: Naming,
): GymPlanSession {
  const run = proposedRun(index, goal);
  return { day, name: naming.t(RUN_NAMES[run.kind]), items: [], run };
}

/** A run day of a program. */
export function isRunDay(session: GymPlanSession): boolean {
  return session.run !== undefined;
}

function byDay(a: GymPlanSession, b: GymPlanSession): number {
  return a.day - b.day;
}

/** The gym's workouts of a week as a turn of `TURNS`, its run days as
 * they are. */
function turnOf(
  sessions: GymPlanSession[],
  goal: GymPlanGoal,
  naming: Naming,
): GymPlanSession[] {
  const gym = sessions.filter(isGymDay).sort(byDay);
  const count = Math.min(7, Math.max(1, gym.length));
  const turned = gym.map((session, index) =>
    sessionOf(TURNS[count][index], session.day, goal, naming),
  );
  // The bodyweight days the other way round: B where A was (TASK-461 A2).
  const equipment = equipmentOf({ sessions });
  const body = sessions
    .filter(isBodyweightDay)
    .sort(byDay)
    .map((session, index) =>
      bodyweightSession(index + 1, session.day, goal, equipment, naming.t),
    );
  return [
    ...turned,
    ...body,
    ...sessions.filter((one) => !isGymDay(one) && !isBodyweightDay(one)),
  ].sort(byDay);
}

/** A workout of the gym: neither a run, a day out nor a bodyweight day. */
export function isGymDay(session: GymPlanSession): boolean {
  return (
    !isRunDay(session) && session.outing === undefined && !isBodyweightDay(session)
  );
}

/**
 * The program the guide proposes for `goal` on `days` (1 Monday to 7
 * Sunday) at the gym and `runDays` running (TASK-433 C), changing as
 * `mode` says over `weeks`; the workouts' names are written in the app's
 * language, and the plan keeps them as written.
 */
export function proposeProgram({
  goal,
  days,
  runDays = [],
  bodyDays = [],
  equipment = "none",
  mode,
  weeks,
  startsOn,
  naming,
}: {
  goal: GymPlanGoal;
  /** The gym's days. */
  days: number[];
  runDays?: number[];
  /** The bodyweight days (TASK-461 A2), with what one has. */
  bodyDays?: number[];
  equipment?: Equipment;
  mode: GymPlanMode;
  weeks: number;
  startsOn: string;
  naming: Naming;
}): GymProgram {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  const body = [...new Set(bodyDays)]
    .filter((day) => !sorted.includes(day))
    .sort((a, b) => a - b);
  const runs = [...new Set(runDays)]
    .filter((day) => !sorted.includes(day) && !body.includes(day))
    .sort((a, b) => a - b);
  const count = Math.min(7, Math.max(1, sorted.length));
  const split = SPLITS[count];
  const sessions = [
    ...sorted.map((day, index) => sessionOf(split[index], day, goal, naming)),
    ...body.map((day, index) =>
      bodyweightSession(index, day, goal, equipment, naming.t),
    ),
    ...runs.map((day, index) => runSession(day, index, goal, naming)),
  ].sort(byDay);
  const custom: GymPlanWeek[] =
    mode === "alternate" ? [{ week: 2, sessions: turnOf(sessions, goal, naming) }] : [];
  return {
    goal,
    starts_on: startsOn,
    weeks: cycleWeeks(mode, weeks),
    mode,
    step_kg: mode === "same" ? 0 : DEFAULT_STEP_KG,
    rest_s:
      sorted.length === 0 && body.length > 0
        ? BODYWEIGHT_GOALS[goal].restS
        : goalOf(goal).restS,
    sessions,
    custom,
  };
}

/** The weeks of a cycle in `mode`: two in turn, one the same, else the
 * chosen ones. */
export function cycleWeeks(mode: GymPlanMode, weeks: number): number {
  if (mode === "alternate") {
    return 2;
  }
  return mode === "same" ? 1 : weeks;
}

/** The program with another mode or length: the first week stays, the
 * weeks written by hand that still fit stay, «alternate» gets its second
 * week. A plan toward a target keeps its own: its weeks climb to it, and
 * fewer would take the last one's distance to the first ones (TASK-704). */
export function withCycle(
  program: GymProgram,
  mode: GymPlanMode,
  weeks: number,
  naming: Naming,
): GymProgram {
  if (program.target !== undefined) {
    return program;
  }
  const length = cycleWeeks(mode, weeks);
  let custom = program.custom.filter((week) => week.week <= length);
  if (mode === "alternate" && !custom.some((week) => week.week === 2)) {
    custom = [
      { week: 2, sessions: turnOf(program.sessions, program.goal ?? "muscle", naming) },
    ];
  }
  return {
    ...program,
    mode,
    weeks: length,
    step_kg: mode === "same" ? 0 : program.step_kg || DEFAULT_STEP_KG,
    custom,
  };
}

/** The workouts' letters: A, B, C… in the order of the days. */
export function sessionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/** The program on other days of the week: its workouts of the gym, in
 * order, move to the new `days`, its run days to `runDays` (TASK-433 C); a
 * day more gets the guide's workout or run, a day less drops the last one.
 * A day out stays on its day, or goes where `outDays` says, from its day to
 * the new one, and is dropped when it is not there (TASK-704). A workout is
 * the gym's or bodyweight by its exercises, or by the day it had: `bodyDaysWere`,
 * when the guide knows it, so one remade by hand stays where it was.
 * The weeks written by hand follow their workouts' days. */
export function withDays(
  program: GymProgram,
  days: number[],
  naming: Naming,
  runDays: number[] = program.sessions.filter(isRunDay).map((one) => one.day),
  bodyDays: number[] = program.sessions.filter(isBodyweightDay).map((one) => one.day),
  outDays?: ReadonlyMap<number, number>,
  bodyDaysWere?: readonly number[],
): GymProgram {
  // The others go round the days out (TASK-461 B).
  const placed = program.sessions
    .filter((one) => one.outing !== undefined)
    .flatMap((session) => {
      const day = outDays === undefined ? session.day : outDays.get(session.day);
      return day === undefined
        ? []
        : [{ from: session.day, session: { ...session, day } }];
    });
  const outings = placed.map((one) => one.session);
  const outingDays = new Set(outings.map((one) => one.day));
  const sorted = [...new Set(days)]
    .filter((day) => !outingDays.has(day))
    .sort((a, b) => a - b);
  const body = [...new Set(bodyDays)]
    .filter((day) => !sorted.includes(day) && !outingDays.has(day))
    .sort((a, b) => a - b);
  const runs = [...new Set(runDays)]
    .filter(
      (day) => !sorted.includes(day) && !body.includes(day) && !outingDays.has(day),
    )
    .sort((a, b) => a - b);
  const goal = program.goal ?? "muscle";
  const equipment = equipmentOf(program);
  const isBody = (one: GymPlanSession) =>
    bodyDaysWere === undefined ? isBodyweightDay(one) : bodyDaysWere.includes(one.day);
  const strength = program.sessions
    .filter((one) => one.run === undefined && one.outing === undefined)
    .sort(byDay);
  const gymBefore = strength.filter((one) => !isBody(one));
  const bodyBefore = strength.filter(isBody);
  const runBefore = program.sessions.filter(isRunDay).sort(byDay);
  const toRun = program.target?.sport === "run";
  const long = longDayOf(program);
  const runsPlaced = placedOn(runBefore, runs, long?.run !== undefined);
  const runsNow: GymPlanSession[] = runBefore.flatMap((session) => {
    const day = runsPlaced.get(session.day);
    return day === undefined ? [] : [{ ...session, day }];
  });
  for (const day of runs) {
    if (!runsNow.some((one) => one.day === day)) {
      runsNow.push(runSession(day, runIndex(runsNow, toRun), goal, naming));
    }
  }
  const moved = new Map<number, number>([
    ...gymBefore.flatMap((session, index): [number, number][] =>
      index < sorted.length ? [[session.day, sorted[index]]] : [],
    ),
    ...bodyBefore.flatMap((session, index): [number, number][] =>
      index < body.length ? [[session.day, body[index]]] : [],
    ),
    ...runsPlaced,
    ...placed.map((one): [number, number] => [one.from, one.session.day]),
  ]);
  const count = Math.min(7, Math.max(1, sorted.length));
  const sessions = [
    ...sorted.map((day, index) =>
      index < gymBefore.length
        ? { ...gymBefore[index], day }
        : sessionOf(SPLITS[count][index], day, goal, naming),
    ),
    ...body.map((day, index) =>
      index < bodyBefore.length
        ? { ...bodyBefore[index], day }
        : bodyweightSession(index, day, goal, equipment, naming.t),
    ),
    ...runsNow,
    ...outings,
  ].sort(byDay);
  const target = program.target;
  const custom = program.custom.map((week) => {
    // The race of the last week can be on a day of no other week, or on one
    // of another sport: it stays there while the workout that leads to it
    // does, and goes with it (TASK-704).
    const race =
      target === undefined ||
      week.week !== program.weeks ||
      program.mode === "alternate"
        ? undefined
        : raceOf(week.sessions, program);
    const aside = race !== undefined && race.day !== long?.day;
    const stays =
      target !== undefined &&
      (aside || target.on !== undefined) &&
      sessions.some((one) => isLongDay(one, target));
    const dayOf = (session: GymPlanSession) =>
      session === race && (aside || stays)
        ? stays
          ? session.day
          : undefined
        : moved.get(session.day);
    return {
      ...week,
      sessions: week.sessions
        .flatMap((session) => {
          const day = dayOf(session);
          return day === undefined || (stays && session !== race && day === race?.day)
            ? []
            : [{ ...session, day }];
        })
        .sort(byDay),
    };
  });
  return { ...program, sessions, custom };
}

const WORKOUT_LETTER = tLater("Workout {letter}");

/** A plan written from nothing: a workout a day, named by its letter,
 * without exercises. */
export function emptyProgram(program: GymProgram, naming: Naming): GymProgram {
  return {
    ...program,
    sessions: program.sessions.map((session) =>
      isRunDay(session) || session.outing !== undefined
        ? session
        : {
            ...session,
            name: naming
              .t(WORKOUT_LETTER)
              .replace("{letter}", dayLetter(program.sessions, session.day)),
            items: [],
          },
    ),
    custom: [],
  };
}

/** The letter's index of the gym's workout on `day`: A, B, C… count only
 * the gym's days, a run day is «Run». */
export function gymIndex(sessions: GymPlanSession[], day: number): number {
  return sessions
    .filter(isGymDay)
    .sort(byDay)
    .findIndex((one) => one.day === day);
}

/** The letter of the workout on `day`: A, B, C… for the gym's days, A and
 * B in turn for the bodyweight ones (TASK-461 A2: «A · Lun, B · Mer, A ·
 * Ven»). */
export function dayLetter(sessions: GymPlanSession[], day: number): string {
  const body = sessions
    .filter(isBodyweightDay)
    .sort(byDay)
    .findIndex((one) => one.day === day);
  return sessionLetter(body >= 0 ? body % 2 : Math.max(0, gymIndex(sessions, day)));
}
