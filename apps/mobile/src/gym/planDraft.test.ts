import type { GymPlanSession, GymProgram } from "@shaperoute/shared-types";

import {
  canStartOn,
  draftOf,
  type OpenedPlan,
  openedPlan,
  type PlanDraft,
  settled,
  withLaterDate,
  withNearerTarget,
  withoutWeek,
  withWeek,
} from "./planDraft";
import { planFromPosted, postedPlan } from "./planCopy";
import { keptOnDays } from "./planWizardDays";
import { programDays, sessionsOfWeek } from "./program";
import { withCycle } from "./proposal";
import { type PlanSport } from "./SportsDoor";

// TASK-704: each defect the reviews found, by its steps. All of them came
// from steps taken one after the other; planDraft.sequences.test.ts tries
// the others.

const TODAY = "2026-12-25";
const RACE = "2027-04-04"; // a Sunday, 14 weeks from Monday 28 December

const gym = (day: number, name = "Push"): GymPlanSession => ({
  day,
  name,
  items: [{ exercise: "bench_press", kind: "load", sets: 4, reps: 10, load_kg: 40 }],
});
const run = (day: number, kind: "easy" | "long", km: number): GymPlanSession => ({
  day,
  name: kind,
  items: [],
  run: { kind, distance_m: km * 1000 },
});

function half(over: Partial<GymProgram> = {}): GymProgram {
  return {
    goal: "muscle",
    starts_on: "2026-12-28",
    weeks: 14,
    mode: "load",
    step_kg: 2.5,
    sessions: [gym(1), run(2, "easy", 4), run(6, "long", 8)],
    custom: [],
    target: { sport: "run", distance_m: 21_097, on: RACE },
    ...over,
  };
}
const ready = { sport: "run", distance_m: 21_097 } as const;

/** As the guide saves a new plan, then opened: from its draft. */
function open(program: GymProgram, copied = false, today = TODAY) {
  const saved = copied
    ? program
    : settled(draftOf(program, program.starts_on), null, today).program;
  const opened = openedPlan(saved, copied);
  return { opened, draft: draftOf(opened.program, opened.program.starts_on) };
}

const withLong = (draft: PlanDraft, km: number): PlanDraft => ({
  ...draft,
  program: {
    ...draft.program,
    sessions: draft.program.sessions.map((one) =>
      one.run?.kind === "long"
        ? { ...one, run: { ...one.run, distance_m: km * 1000 } }
        : one,
    ),
  },
});

const onDays = (
  draft: PlanDraft,
  opened: OpenedPlan,
  days: Partial<Record<PlanSport, number[]>>,
) => ({
  ...draft,
  program: keptOnDays(
    draft.program,
    opened.program,
    (sport) => days[sport] ?? [],
    { t: (text) => text, language: "en" },
    () => "Day",
    draft.bodyDays,
  ),
  bodyDays: days.body ?? [],
});

const come = (draft: PlanDraft, opened: OpenedPlan, today = TODAY) =>
  settled(draft, opened, today);

/** The last week, by day: «7:21000», «1:gym». */
const lastWeek = (program: GymProgram) =>
  sessionsOfWeek(program, program.weeks).map(
    (one) => `${one.day}:${one.run?.distance_m ?? "gym"}`,
  );
const longs = (program: GymProgram) =>
  Array.from({ length: program.weeks }, (_, i) =>
    sessionsOfWeek(program, i + 1).find((one) => one.run?.kind === "long"),
  ).map((one) => (one?.run?.distance_m ?? 0) / 1000);

/** The gym of the last week changed by hand. */
function raceByHand(draft: PlanDraft, opened: OpenedPlan): PlanDraft {
  const now = come(draft, opened);
  const week = now.program.weeks;
  const sessions = sessionsOfWeek(now.program, week).map((one) =>
    one.items.length === 0 ? one : { ...one, items: [{ ...one.items[0], reps: 5 }] },
  );
  return withWeek(draft, now, week, sessions);
}

test("the date moved, then the long run as it was: the weeks end on the race", () => {
  const { opened, draft } = open(half());
  const short = withLong(draft, 5.5);
  expect(come(short, opened).short).toMatchObject({ needed: 19, have: 14 });
  const later = withLaterDate(short, come(short, opened))!;
  const back = withLong(later, 8);
  expect(come(back, opened)).toMatchObject({
    short: null,
    program: { weeks: 19, target: { on: "2027-05-09" } },
  });
  expect(lastWeek(come(back, opened).program)).toContain("7:21000");
});

test("a plan without a date under way starts again from today when counted again", () => {
  const marathon = half({
    starts_on: "2026-10-19",
    weeks: 18,
    sessions: [run(6, "long", 12)],
    target: { sport: "run", distance_m: 42_195 },
  });
  const { opened, draft } = open(marathon, false, "2026-10-19");
  const now = come(withLong(draft, 10), opened);
  expect(now.program.starts_on).toBe(TODAY);
  expect(longs(now.program)[0]).toBe(10);
  // The first day chosen wins; and one not changed goes on as it was.
  expect(
    come({ ...withLong(draft, 10), startsOn: "2026-12-28" }, opened).program,
  ).toMatchObject({ starts_on: "2026-12-28" });
  expect(come(draft, opened).program).toEqual(opened.asKept);
  // With weeks enough it goes on, whatever its long run: week 10 stays 10.
  expect(come(withLong(draft, 21.5), opened).program).toMatchObject({
    starts_on: "2026-10-19",
    weeks: 18,
  });
});

test("someone else's race plan, a nearer target: no old race at the end", () => {
  const { opened } = open(
    half({
      weeks: 24,
      sessions: [gym(1), run(6, "long", 12)],
      target: { sport: "run", distance_m: 42_195, on: "2027-06-13" },
    }),
  );
  const posted = postedPlan({
    name: "Marathon",
    days: programDays(opened.asKept),
    items: [],
    program: opened.asKept,
  });
  // The week of its owner's race is not in the post, nor is its day.
  expect(posted.program?.custom).toEqual([]);
  expect(posted.days).toEqual([1, 6]);
  const copy = open(planFromPosted(posted, new Date(2026, 11, 25)).program!, true);
  const mine = withLong(copy.draft, 5);
  const { short } = come(mine, copy.opened);
  expect(short).toMatchObject({ needed: null, have: 24 });
  const nearer = come(withNearerTarget(mine, short!.reachable), copy.opened);
  expect(nearer.short).toBeNull();
  expect(longs(nearer.program).at(-1)).toBe(short!.reachable / 1000);
});

test("a nearer target is in the last week by hand too, and back", () => {
  const { opened, draft } = open(half());
  const byHand = withLong(raceByHand(draft, opened), 5.5);
  const { short } = come(byHand, opened);
  const nearer = withNearerTarget(byHand, short!.reachable);
  expect(lastWeek(come(nearer, opened).program)).toContain(`7:${short!.reachable}`);
  const back = withLong(withNearerTarget(nearer, 21_097), 8);
  expect(lastWeek(come(back, opened).program)).toContain("7:21000");
});

test("a race's week by hand written for a longer race goes with a shorter one, and says so", () => {
  const { opened, draft } = open(half());
  // Its easy run is 7.5 km: too much beside a race of 6.
  const nearer = withNearerTarget(raceByHand(draft, opened), 6000);
  const now = come(nearer, opened);
  expect(now).toMatchObject({ byHand: [], lost: 1 });
  expect(lastWeek(now.program).at(-1)).toBe("7:6000");
});

test("the race's week by hand, then the days and on: the race is there", () => {
  const { opened, draft } = open(half());
  const byHand = raceByHand(draft, opened);
  for (const days of [
    { gym: [1], run: [2, 6] },
    { gym: [1], run: [2, 4] },
    { gym: [1, 7], run: [2, 6] },
  ]) {
    const { program } = come(onDays(byHand, opened, days), opened);
    expect(lastWeek(program)).toEqual(["1:gym", "2:7500", "7:21000"]);
  }
});

test("saved with its race's week by hand, then automatic again: on its day", () => {
  const { opened, draft } = open(half());
  const kept = open(come(raceByHand(draft, opened), opened).program);
  expect(come(kept.draft, kept.opened).byHand).toEqual([14]);
  const reset = withoutWeek(kept.draft, come(kept.draft, kept.opened), 14);
  const now = come(reset, kept.opened);
  expect(now.byHand).toEqual([]);
  expect(lastWeek(now.program)).toEqual(["1:gym", "2:7500", "7:21000"]);
});

test("the race on the long run's own day, then the long run on another", () => {
  const { opened, draft } = open(
    half({ sessions: [gym(1), run(2, "easy", 4), run(7, "long", 8)] }),
  );
  expect(opened.asKept.custom).toEqual([]);
  const saturday = come(onDays(draft, opened, { gym: [1], run: [2, 6] }), opened);
  expect(lastWeek(saturday.program)).toEqual(["1:gym", "2:7500", "7:21000"]);
  const more = come(onDays(draft, opened, { gym: [1, 6], run: [2, 7] }), opened);
  expect(lastWeek(more.program)).toEqual(["1:gym", "2:7500", "7:21000"]);
  expect(more.skipped.map((one) => one.day)).toEqual([6]);
});

test("the date moved and another first day: the week by hand is still the last", () => {
  const { opened, draft } = open(half());
  const short = withLong(raceByHand(draft, opened), 6);
  const later = withLaterDate(short, come(short, opened))!;
  const now = come({ ...later, startsOn: "2027-01-04" }, opened);
  const race = longs(now.program).filter((one) => one >= 21);
  expect(race).toEqual([21]);
  expect(now.program.custom.map((one) => one.week)).toEqual([now.program.weeks]);
});

test("a name with a space, or none: the race's week is still the guide's", () => {
  for (const name of ["Push ", " "]) {
    const { opened } = open(half({ sessions: [gym(1, name), run(6, "long", 8)] }));
    expect(opened.asKept.sessions[0].name).toBe(name === " " ? "Workout A" : "Push");
    expect(opened.asKept.custom[0].sessions[0].name).toBe(
      opened.asKept.sessions[0].name,
    );
    expect(opened.program.custom).toEqual([]);
  }
});

test("a week by hand stays as far from the race, or goes when it is a jump", () => {
  const { opened, draft } = open(half({ target: ready }));
  const now = come(draft, opened);
  const week = withWeek(draft, now, 13, [run(6, "long", 18.5)]);
  const longer = come(withLong(week, 5.5), opened);
  expect(longer.program.weeks).toBe(19);
  expect(longer.byHand).toEqual([18]);
  // From 18 km to the 21 is more than the guide's step.
  const low = withWeek(draft, now, 13, [run(6, "long", 18)]);
  expect(come(withLong(low, 5.5), opened)).toMatchObject({ byHand: [], lost: 1 });
  expect(come(low, opened).byHand).toEqual([13]);
  // Toward 10 km it would be over the race.
  const nearer = come(withNearerTarget(week, 10_000), opened);
  expect(nearer).toMatchObject({ byHand: [], lost: 1 });
  // Nothing is lost by trying: with the race as it was it is back.
  expect(
    come(withNearerTarget(withNearerTarget(week, 10_000), 21_097), opened).byHand,
  ).toEqual([13]);
});

test("the long run in minutes leads to the race too", () => {
  const { opened, draft } = open(half());
  const minutes: PlanDraft = {
    ...draft,
    program: {
      ...draft.program,
      sessions: [
        gym(1),
        { day: 6, name: "long", items: [], run: { kind: "long", duration_s: 4860 } },
      ],
    },
  };
  const { program } = come(minutes, opened);
  // 81 minutes at 6:45/km.
  expect(program.sessions[1].run).toEqual({ kind: "long", distance_m: 12_000 });
  expect(lastWeek(program)).toEqual(["1:gym", "7:21000"]);
});

test("the race lost by an app of before is back when the plan is opened", () => {
  const { opened } = open(half());
  const [week] = opened.asKept.custom;
  const damaged = {
    ...opened.asKept,
    custom: [{ ...week, sessions: week.sessions.filter((one) => one.day !== 7) }],
  };
  expect(lastWeek(openedPlan(damaged, false).asKept)).toContain("7:21000");
});

test("a plan of before with its race on Saturday keeps it until something of it changes", () => {
  const opened = openedPlan(half(), false);
  const draft = draftOf(opened.program, opened.program.starts_on);
  expect(come(draft, opened).program).toEqual(half());
  const lighter = {
    ...draft,
    program: {
      ...draft.program,
      sessions: [gym(1, "Mine"), ...draft.program.sessions.slice(1)],
    },
  };
  expect(lastWeek(come(lighter, opened).program)).toContain("6:21000");
  expect(lastWeek(come({ ...lighter, startsOn: TODAY }, opened).program)).toContain(
    "7:21000",
  );
});

test("no first day with too few weeks, also after the date was moved", () => {
  const { opened, draft } = open(half());
  expect(canStartOn(draft.program, "2027-01-04", opened, TODAY)).toBe(false);
  const short = withLong(draft, 5.5);
  const later = withLaterDate(short, come(short, opened))!;
  expect(canStartOn(later.program, "2027-01-04", opened, TODAY)).toBe(false);
  expect(canStartOn(later.program, TODAY, opened, TODAY)).toBe(true);
});

// The review of 2026-12-27: a second race, or the wrong one.
describe("one race in the last week, whoever kept the plan", () => {
  const races = (program: GymProgram) =>
    sessionsOfWeek(program, program.weeks)
      .filter((one) => one.run?.distance_m === 21_000)
      .map((one) => one.day);

  test("its week by hand, one more run, then someone's copy: still one", () => {
    const { opened, draft } = open(half());
    const byHand = raceByHand(draft, opened);
    const more = onDays(byHand, opened, { gym: [1], run: [2, 4, 6] });
    const kept = come(more, opened).program;
    expect(races(kept)).toEqual([7]);
    const posted = postedPlan({
      name: "Half",
      days: programDays(kept),
      items: [],
      program: kept,
    });
    const copy = open(planFromPosted(posted, new Date(2026, 11, 25)).program!, true);
    expect(races(come(copy.draft, copy.opened).program)).toHaveLength(1);
    // One copied before this change, opened and saved.
    expect(races(openedPlan(copy.opened.asKept, false).asKept)).toHaveLength(1);
  });

  test.each([
    ["half a kilometre less", { kind: "long", distance_m: 20_500 }],
    ["in minutes", { kind: "long", duration_s: 7500 }],
  ] as const)("the race changed by hand, %s, then a copy: still one", (_, race) => {
    const program = half({
      sessions: [gym(1), run(4, "long", 8), run(6, "easy", 4)],
    });
    const { opened, draft } = open(program);
    const now = come(draft, opened);
    const sessions = sessionsOfWeek(now.program, 14).map((one) =>
      one.day === 7 ? { ...one, run: { ...race } } : one,
    );
    const kept = come(withWeek(draft, now, 14, sessions), opened).program;
    const posted = postedPlan({
      name: "Half",
      days: programDays(kept),
      items: [],
      program: kept,
    });
    const copy = open(planFromPosted(posted, new Date(2026, 11, 25)).program!, true);
    const last = sessionsOfWeek(come(copy.draft, copy.opened).program, 14);
    expect(last.filter((one) => one.run !== undefined)).toEqual([
      expect.objectContaining({ day: 7, run: race }),
    ]);
  });

  test("«Weeks A / B» opened and saved gets no race of its own", () => {
    const sessions = [gym(1), run(2, "easy", 4), run(6, "long", 8)];
    const turns = half({
      mode: "alternate",
      weeks: 2,
      sessions,
      custom: [{ week: 2, sessions }],
    });
    const { opened, draft } = {
      ...open(turns, false),
      opened: openedPlan(turns, false),
    };
    const first = draftOf(opened.program, opened.program.starts_on);
    expect(draft).toBeDefined();
    const sunday = onDays(first, opened, { gym: [1], run: [2, 4, 7] });
    const kept = come(sunday, opened).program;
    // B's long run moves with the plan's.
    expect(lastWeek(kept)).toEqual(["1:gym", "2:4000", "7:8000"]);
    expect(openedPlan(kept, false).asKept).toEqual(kept);
  });

  test("a race kept on Saturday, «Long» on Sunday: the race is the one of 21 km", () => {
    const plan = half({
      sessions: [gym(1), run(2, "easy", 4), run(6, "long", 8), run(7, "easy", 4)],
    });
    const opened = openedPlan(plan, false);
    const draft = draftOf(opened.program, opened.program.starts_on);
    const now = come(draft, opened);
    const next = withWeek(
      draft,
      now,
      14,
      sessionsOfWeek(now.program, 14).map((one) =>
        one.day === 7 ? { ...one, run: { ...one.run!, kind: "long" } } : one,
      ),
    );
    const changed = come(next, opened);
    expect(races(changed.program)).toHaveLength(1);
    expect(changed.skipped.some((one) => one.run?.distance_m === 21_000)).toBe(false);
    // Also with another start, and toward a nearer race.
    expect(races(come({ ...next, startsOn: TODAY }, opened).program)).toEqual([7]);
    expect(lastWeek(come(withNearerTarget(next, 16_000), opened).program)).toContain(
      "7:16000",
    );
  });

  test("the guide's own week B goes without a word of weeks by hand", () => {
    const sessions = [gym(1), run(6, "long", 8)];
    const naming = { t: (text: string) => text, language: "en" as const };
    const { target, ...plain } = half({ sessions, weeks: 4 });
    const turns = { ...withCycle(plain, "alternate", 4, naming), target };
    const opened = openedPlan(turns, false);
    const draft = withLong(draftOf(opened.program, opened.program.starts_on), 8.5);
    expect(come(draft, opened)).toMatchObject({ lost: 0, program: { mode: "load" } });
  });

  test("out of «Weeks A / B», the race's week changed by hand holds", () => {
    const sessions = [gym(1), run(6, "long", 8)];
    const turns = half({
      mode: "alternate",
      weeks: 2,
      sessions,
      custom: [{ week: 2, sessions }],
    });
    const opened = openedPlan(turns, false);
    const raised = withLong(draftOf(opened.program, opened.program.starts_on), 8.5);
    const byHand = raceByHand(raised, opened);
    const now = come(byHand, opened);
    expect(now.byHand).toEqual([14]);
    expect(sessionsOfWeek(now.program, 14)[0].items[0].reps).toBe(5);
    expect(races(now.program)).toEqual([7]);
    // Also with the long run as it was.
    expect(races(come(withLong(byHand, 8), opened).program)).toEqual([7]);
  });

  test("two weeks to the race in «Weeks A / B»: the last is the race's", () => {
    const sessions = [gym(1), run(6, "long", 16)];
    const turns = half({
      mode: "alternate",
      weeks: 2,
      sessions,
      custom: [{ week: 2, sessions }],
    });
    const opened = openedPlan(turns, false);
    const draft = { ...draftOf(opened.program, "2027-03-22") };
    const now = come(draft, opened, "2027-03-22");
    expect(now.program).toMatchObject({ mode: "load", weeks: 2 });
    expect(races(now.program)).toEqual([7]);
    // Week B was not the guide's: it is one by hand, and it is said.
    expect(now.lost).toBe(1);
  });
});
