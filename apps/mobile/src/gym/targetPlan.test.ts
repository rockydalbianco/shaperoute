import type { GymPlanSession, GymProgram } from "@shaperoute/shared-types";

import { isGymProgram } from "../api/gymPlans";
import { isoDate, sessionOn, sessionsOfWeek } from "./program";
import {
  type TargetPlan,
  type TargetPlanAnswers,
  type UnnamedDay,
  laterDate,
  targetPlan,
  towardMetres,
  weeksUntil,
} from "./targetPlan";
import { canStartOn, draftOf, openedPlan, settled } from "./planDraft";
import { withoutRaceWeek } from "./raceWeek";

// TASK-461 B and C (ADR-0371): the plan the guide's answers make, with the
// user's approved words of 2026-11-11 («Verso i 10 km», «Verso i 1000 m»).

const GYM: GymPlanSession = {
  day: 1,
  name: "Full body A",
  items: [{ exercise: "bodyweight_squat", kind: "bodyweight", sets: 3, reps: 10 }],
};

/** A name that says what the day is, as the guide's words will. */
function nameOf(day: UnnamedDay): string {
  const one = day.run ?? day.outing;
  return `${day.outing?.sport ?? "run"} ${one?.kind ?? "?"}`;
}

// Monday 16 November 2026.
const MONDAY = new Date(2026, 10, 16, 9);

function answers(changes: Partial<TargetPlanAnswers>): TargetPlanAnswers {
  return {
    aim: { sport: "run", distance_m: 10_000 },
    level: 6200,
    days: [3, 6],
    others: [GYM],
    base: { mode: "reps", step_kg: 0, goal: "fit", rest_s: 60 },
    startsOn: MONDAY,
    nameOf,
    ...changes,
  };
}

function programOf(plan: TargetPlan): GymProgram {
  if (plan.kind !== "plan") {
    throw new Error(`a plan, not ${plan.kind}`);
  }
  expect(isGymProgram(plan.program)).toBe(true);
  return plan.program;
}

test("toward 10 km from 6.2 km: 8 weeks, an easy run and the long one", () => {
  const program = programOf(targetPlan(answers({})));
  expect(program).toEqual({
    mode: "reps",
    step_kg: 0,
    goal: "fit",
    rest_s: 60,
    starts_on: "2026-11-16",
    weeks: 8,
    custom: [],
    target: { sport: "run", distance_m: 10_000 },
    sessions: [
      GYM,
      { day: 3, name: "run easy", items: [], run: { kind: "easy", distance_m: 3000 } },
      { day: 6, name: "run long", items: [], run: { kind: "long", distance_m: 6000 } },
    ],
  });
});

test("three days: easy, intervals, long; a half marathon's intervals are longer", () => {
  const ten = programOf(targetPlan(answers({ days: [2, 4, 7] })));
  expect(ten.sessions.map((one) => one.run)).toEqual([
    undefined,
    { kind: "easy", distance_m: 3000 },
    { kind: "intervals", reps: 6, rep_m: 400 },
    { kind: "long", distance_m: 6000 },
  ]);
  const half = targetPlan(
    answers({
      aim: { sport: "run", distance_m: 21_097 },
      level: 12_000,
      days: [2, 4, 7],
    }),
  );
  expect(programOf(half).sessions[2].run).toEqual({
    kind: "intervals",
    reps: 5,
    rep_m: 1000,
  });
});

test("from zero: walk-run on the other days, a long run of 2 km", () => {
  const program = programOf(targetPlan(answers({ level: null, days: [2, 4, 7] })));
  expect(program.sessions.map((one) => one.run)).toEqual([
    undefined,
    { kind: "intervals", reps: 8, rep_s: 60 },
    { kind: "intervals", reps: 8, rep_s: 60 },
    { kind: "long", distance_m: 2000 },
  ]);
  // A tenth a week from 2 km to 10 km.
  expect(program.weeks).toBe(23);
});

test("a date too near: the weeks needed, those there are, and where they lead", () => {
  // Sunday 13 December: the 4th week from the start.
  expect(
    targetPlan(
      answers({ aim: { sport: "run", distance_m: 10_000, on: "2026-12-13" } }),
    ),
  ).toEqual({ kind: "short", needed: 8, have: 4, reachable: 7500 });
});

test("a date: the plan runs to its week, the long one on its day", () => {
  // Saturday 16 January 2027: the 9th week.
  const program = programOf(
    targetPlan(
      answers({
        aim: { sport: "run", distance_m: 10_000, on: "2027-01-16" },
        days: [3, 6],
      }),
    ),
  );
  expect(program.weeks).toBe(9);
  expect(program.target).toEqual({
    sport: "run",
    distance_m: 10_000,
    on: "2027-01-16",
  });
  expect(program.sessions[2]).toMatchObject({ day: 6, run: { kind: "long" } });
  // A race on a Wednesday: the long one goes there.
  const wednesday = programOf(
    targetPlan(
      answers({
        aim: { sport: "run", distance_m: 10_000, on: "2027-01-13" },
        days: [3, 6],
      }),
    ),
  );
  expect(wednesday.sessions.map((one) => one.run?.kind)).toEqual([
    undefined,
    "long",
    "easy",
  ]);
});

test("a date over 24 weeks away, or before the start, is far", () => {
  expect(
    targetPlan(
      answers({ aim: { sport: "run", distance_m: 10_000, on: "2027-08-01" } }),
    ),
  ).toMatchObject({ kind: "far" });
  expect(
    targetPlan(
      answers({ aim: { sport: "run", distance_m: 10_000, on: "2026-11-01" } }),
    ),
  ).toEqual({ kind: "far", have: 0 });
});

test("more than 24 weeks without a date: short, with where 24 weeks lead", () => {
  expect(
    targetPlan(answers({ aim: { sport: "run", distance_m: 42_195 }, level: 3000 })),
  ).toEqual({ kind: "short", needed: null, have: 24, reachable: 16_500 });
});

test("toward 60 km by bike: easy, intervals by the clock, the long ride", () => {
  const program = programOf(
    targetPlan(
      answers({
        aim: { sport: "bike", distance_m: 60_000 },
        level: 30_400,
        days: [3, 5, 7],
      }),
    ),
  );
  expect(program.sessions.map((one) => one.outing)).toEqual([
    undefined,
    { sport: "bike", kind: "easy", distance_m: 15_000 },
    { sport: "bike", kind: "intervals", reps: 5, rep_s: 180 },
    { sport: "bike", kind: "long", distance_m: 30_000 },
  ]);
  expect(program.weeks).toBe(11);
});

test("a swim says its water on every day; its sets are 8 × 100 m", () => {
  const open = programOf(
    targetPlan(
      answers({
        aim: { sport: "swim", distance_m: 2000 },
        level: 1000,
        pool: false,
        days: [2, 4, 6],
      }),
    ),
  );
  expect(open.sessions.slice(1).map((one) => one.outing)).toEqual([
    { sport: "swim", kind: "easy", distance_m: 500, pool: false },
    { sport: "swim", kind: "intervals", reps: 8, rep_m: 100, pool: false },
    { sport: "swim", kind: "long", distance_m: 1000, pool: false },
  ]);
  const pool = programOf(
    targetPlan(answers({ aim: { sport: "swim", distance_m: 2000 }, level: 1000 })),
  );
  expect(pool.sessions[2].outing?.pool).toBe(true);
});

test("on foot: walks and a brisk walk, the long one a hike to a hike's distance", () => {
  const program = programOf(
    targetPlan(
      answers({
        aim: { sport: "hike", distance_m: 20_000 },
        level: 12_000,
        days: [2, 4, 7],
      }),
    ),
  );
  expect(program.sessions.map((one) => one.outing)).toEqual([
    undefined,
    { sport: "walk", kind: "easy", distance_m: 6000 },
    { sport: "walk", kind: "brisk", duration_s: 2700 },
    { sport: "hike", kind: "long", distance_m: 12_000 },
  ]);
});

test("toward 1000 m of climb from 452 m: the brisk walk uphill and the climb, 12 weeks", () => {
  const program = programOf(
    targetPlan(
      answers({
        aim: { sport: "hike", climb_m: 1000 },
        level: 452,
        days: [4, 6],
        others: [{ ...GYM, day: 2 }],
      }),
    ),
  );
  expect(program.weeks).toBe(12);
  expect(program.sessions.map((one) => one.outing)).toEqual([
    undefined,
    { sport: "walk", kind: "brisk", duration_s: 2700, climb_m: 150 },
    { sport: "hike", kind: "climb", climb_m: 450, distance_m: 9000 },
  ]);
  // «Comincio da zero»: «Si parte da 200 m, su sentieri facili».
  const zero = programOf(
    targetPlan(
      answers({ aim: { sport: "hike", climb_m: 1000 }, level: null, days: [6] }),
    ),
  );
  expect(zero.sessions[1].outing).toEqual({
    sport: "hike",
    kind: "climb",
    climb_m: 200,
    distance_m: 4000,
  });
});

test("«Solo tenermi in forma»: a cycle of 4 weeks with no target", () => {
  const program = programOf(
    targetPlan(answers({ aim: { sport: "bike", keepFit: true }, level: 20_000 })),
  );
  expect(program.weeks).toBe(4);
  expect(program.target).toBeUndefined();
  expect(program.sessions[2].outing).toEqual({
    sport: "bike",
    kind: "long",
    distance_m: 20_000,
  });
});

test("the days: 1 to 5 of the target's sport, each once", () => {
  expect(() => targetPlan(answers({ days: [] }))).toThrow("1 to 5");
  expect(() => targetPlan(answers({ days: [2, 3, 4, 5, 6, 7] }))).toThrow("1 to 5");
  expect(() => targetPlan(answers({ days: [1, 6] }))).toThrow("once");
});

test("the weeks to a date count the start's week and the date's", () => {
  expect(weeksUntil(MONDAY, "2026-11-22")).toBe(1);
  expect(weeksUntil(MONDAY, "2026-11-23")).toBe(2);
  expect(weeksUntil(new Date(2026, 10, 18), "2026-11-16")).toBe(1);
  expect(weeksUntil(MONDAY, "2026-11-15")).toBe(0);
});

// TASK-600 (ADR-0466): «A shape every run» keeps the table's name, only
// toward a run of 5 km, 10 km or the half; the days stay the same.
test("with shapes toward 10 km the plan keeps its table, its days the same", () => {
  const plain = programOf(targetPlan(answers({})));
  const shaped = programOf(targetPlan(answers({ shapes: "v1" })));
  expect(shaped).toEqual({ ...plain, shapes: "v1" });
  const half = programOf(
    targetPlan(answers({ aim: { sport: "run", distance_m: 21_097 }, shapes: "v1" })),
  );
  expect(half.shapes).toBe("v1");
});

test("toward another target the plan goes on without shapes", () => {
  for (const aim of [
    { sport: "run" as const, distance_m: 15_000 },
    { sport: "run" as const, distance_m: 42_195 },
  ]) {
    const plan = targetPlan(answers({ aim, shapes: "v1" }));
    if (plan.kind === "plan") {
      expect(plan.program.shapes).toBeUndefined();
    }
  }
  const bike = programOf(
    targetPlan(
      answers({
        aim: { sport: "bike", distance_m: 10_000 },
        level: 8000,
        shapes: "v1",
      }),
    ),
  );
  expect(bike.shapes).toBeUndefined();
});

// TASK-704: a plan toward a date, started on another day than the one it was
// made for. The race is on Sunday 24 January 2027, the 10th week.
const RACE = "2027-01-24";
const TODAY = "2026-11-10";

/** `program` from another first day, as the guide saves it; null when it is
 * not offered. Without the week of the race: raceWeek.test.ts. */
function startingOn(program: GymProgram, startsOn: string, today: string) {
  const opened = openedPlan(program, false);
  if (!canStartOn(opened.program, startsOn, opened, today)) {
    return null;
  }
  const draft = draftOf(opened.program, startsOn);
  return withoutRaceWeek(settled(draft, opened, today).program);
}

/** `program` as the guide saves it, when it was `opened` before. */
function recounted(program: GymProgram, today: string, was: GymProgram = program) {
  const opened = openedPlan(was, false);
  const draft = { ...draftOf(opened.program, was.starts_on), program };
  const now = settled(draft, opened, today);
  return { program: withoutRaceWeek(now.program), short: now.short };
}

function toRace(): GymProgram {
  return programOf(
    targetPlan(
      answers({ aim: { sport: "run", distance_m: 10_000, on: RACE }, days: [3, 7] }),
    ),
  );
}

/** The long runs of a program, week by week. */
function longsOf(program: GymProgram): (number | undefined)[] {
  return Array.from({ length: program.weeks }, (_, i) =>
    sessionsOfWeek(program, i + 1).find((one) => one.run?.kind === "long"),
  ).map((one) => one?.run?.distance_m);
}

test.each([10, 11, 12, 13, 14, 15])(
  "started on the %i, the week before: a week more, and the race is on its day",
  (day) => {
    const program = toRace();
    expect(program.weeks).toBe(10);
    const today = startingOn(program, isoDate(new Date(2026, 10, day)), TODAY);
    expect(today).toMatchObject({ starts_on: `2026-11-${day}`, weeks: 11 });
    const race = sessionOn(today as GymProgram, new Date(2027, 0, 24, 9));
    expect(race).toMatchObject({ week: 11, cycle: 0 });
    expect(race?.session.run?.distance_m).toBe(10_000);
    // And back to Monday: the plan as it was made.
    expect(startingOn(today as GymProgram, "2026-11-16", TODAY)).toEqual(program);
  },
);

test("without a date only the first day moves", () => {
  const program = programOf(targetPlan(answers({})));
  expect(startingOn(program, "2026-11-12", TODAY)).toEqual({
    ...program,
    starts_on: "2026-11-12",
  });
});

test("no start the race cannot be reached from: too late, after it, too early", () => {
  const program = toRace();
  // 8 weeks are needed from 6.2 km: until Sunday 6 December they are there.
  expect(startingOn(program, "2026-12-06", TODAY)?.weeks).toBe(8);
  expect(startingOn(program, "2026-12-07", TODAY)).toBeNull();
  // Less than a week before the race, on its day, the day after, long after.
  for (const late of ["2027-01-19", RACE, "2027-01-25", "2027-03-01"]) {
    expect(startingOn(program, late, TODAY)).toBeNull();
  }
  // The race earlier in the same week.
  const wednesday = { ...program, target: { ...program.target!, on: "2027-01-20" } };
  expect(startingOn(wednesday, "2027-01-22", TODAY)).toBeNull();
  // 24 weeks at most.
  expect(startingOn(program, "2026-08-10", TODAY)?.weeks).toBe(24);
  expect(startingOn(program, "2026-08-09", TODAY)).toBeNull();
});

test("on the day it starts already a plan is as it was kept", () => {
  // One cut to 4 weeks before this fix too.
  const program = toRace();
  expect(startingOn(program, program.starts_on, TODAY)).toEqual(program);
  const cut = { ...program, weeks: 4 };
  expect(startingOn(cut, cut.starts_on, TODAY)).toEqual(cut);
  // On another day its weeks are those up to the race again.
  const again = startingOn(cut, "2026-11-23", TODAY);
  expect(again?.weeks).toBe(9);
  expect(
    Math.max(
      ...longsOf(again as GymProgram)
        .slice(0, 8)
        .map(Number),
    ),
  ).toBeLessThan(10_000);
});

test("the weeks written by hand stay on their days", () => {
  const program = toRace();
  const written = {
    ...program,
    custom: [2, 5].map((week) => ({ week, sessions: [GYM] })),
  };
  const earlier = startingOn(written, "2026-11-12", TODAY);
  expect(earlier?.custom.map((one) => one.week)).toEqual([3, 6]);
  // A week later the second is the first: the plan's own.
  expect(
    startingOn(written, "2026-11-23", TODAY)?.custom.map((one) => one.week),
  ).toEqual([4]);
});

test("a race gone by is no date any more: the plan starts again, as long as it was", () => {
  const program = toRace();
  expect(startingOn(program, "2027-01-25", "2027-01-25")).toEqual({
    ...program,
    starts_on: "2027-01-25",
  });
  // On the race's day it is not gone by yet.
  expect(startingOn(program, "2027-01-25", RACE)).toBeNull();
});

test("one sport is enough for a target (TASK-506 B, TASK-704)", () => {
  const program = programOf(targetPlan(answers({ others: [] })));
  expect(program.sessions.map((one) => [one.day, one.run?.kind])).toEqual([
    [3, "easy"],
    [6, "long"],
  ]);
  expect(program).toMatchObject({ weeks: 8, target: { distance_m: 10_000 } });
});

/** `program` with its long run of `metres`. */
function withLong(program: GymProgram, metres: number): GymProgram {
  return {
    ...program,
    sessions: program.sessions.map((one) =>
      one.run?.kind === "long"
        ? { ...one, run: { ...one.run, distance_m: metres } }
        : one,
    ),
  };
}

test("another long run: the weeks it needs, or that they are not there (TASK-704)", () => {
  const ready = programOf(targetPlan(answers({})));
  expect(recounted(ready, TODAY)).toEqual({ program: ready, short: null });
  const shorter = recounted(withLong(ready, 4000), TODAY, ready);
  expect(shorter.short).toBeNull();
  expect(shorter.program.weeks).toBeGreaterThan(8);
  // Toward a date the weeks are those up to it.
  const race = recounted(withLong(toRace(), 4000), TODAY, toRace());
  expect(race.program.weeks).toBe(10);
  expect(race.short).toMatchObject({ needed: shorter.program.weeks, have: 10 });
  // Nearer, as it proposes, they are enough; later too.
  const nearer = towardMetres(race.program, race.short?.reachable ?? 0);
  expect(recounted(nearer, TODAY, toRace()).short).toBeNull();
  const on = laterDate(RACE, shorter.program.weeks - 10);
  const later = { ...race.program, target: { ...race.program.target!, on } };
  expect(recounted(later, TODAY, toRace())).toMatchObject({
    program: { weeks: shorter.program.weeks },
    short: null,
  });
  // Once the race is gone by its date counts no more.
  expect(recounted(withLong(toRace(), 4000), "2027-01-25", toRace()).short).toBeNull();
});

test("a nearer target keeps the shapes only toward a distance that has them", () => {
  const program = { ...programOf(targetPlan(answers({}))), shapes: "v1" as const };
  expect(towardMetres(program, 5000)).toMatchObject({
    target: { sport: "run", distance_m: 5000 },
    shapes: "v1",
  });
  expect(towardMetres(program, 8000).shapes).toBeUndefined();
});

test("the weeks by hand stay as far from the race as they were, longer or shorter", () => {
  const ready = programOf(targetPlan(answers({})));
  const byHand = {
    ...ready,
    custom: [3, 7, 8].map((week) => ({
      week,
      sessions: [{ ...GYM, name: `${week}` }],
    })),
  };
  const weeksOf = (metres: number) => {
    const { program } = recounted(withLong(byHand, metres), TODAY, byHand);
    return {
      weeks: program.weeks,
      custom: program.custom.map((one) => [one.week, one.sessions[0].name]),
    };
  };
  const longer = weeksOf(4000);
  expect(longer.weeks).toBeGreaterThan(8);
  expect(longer.custom).toEqual([
    [longer.weeks - 5, "3"],
    [longer.weeks - 1, "7"],
    [longer.weeks, "8"],
  ]);
  const shorter = weeksOf(8000);
  // One's own with weeks enough keeps them (the review of 2026-12-27).
  expect(shorter.weeks).toBe(8);
  expect(shorter.custom).toEqual([
    [3, "3"],
    [7, "7"],
    [8, "8"],
  ]);
});
