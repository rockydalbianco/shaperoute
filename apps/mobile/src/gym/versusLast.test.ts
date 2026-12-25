import type { GymSession, GymSet } from "@shaperoute/shared-types";

import { pastOf, versusLast } from "./versusLast";
import type { Workout } from "./workout";

// TASK-664: the workout just ended against the last one of the same plan.

const START = Date.parse("2026-12-20T17:00:00Z");
const DAY = 86_400_000;
const MIN = 60_000;

function set(exercise: string, load_kg: number, more: Partial<GymSet> = {}): GymSet {
  return { exercise, kind: "load", reps: 10, load_kg, at_s: 60, live: true, ...more };
}

const PUSH = [set("bench_press", 60), set("overhead_press", 40)];

/** A workout of the plan «Push», an hour long unless told. */
function workout(sets: GymSet[], minutes = 60, plan = true): Workout {
  return {
    key: "now",
    startedMs: START,
    pauses: [],
    current: null,
    sets: sets.map((one, n) => ({ ...one, n: n + 1 })),
    rest: null,
    rests: 0,
    restS: 0,
    restChoices: {},
    lastActiveMs: START,
    endedMs: START + minutes * MIN,
    nextN: 9,
    plan: plan ? { key: "p", name: "Push", items: [] } : null,
  };
}

function session(
  daysAgo: number,
  sets: GymSet[],
  more: Partial<GymSession> = {},
): GymSession {
  return {
    id: `d${daysAgo}`,
    started_at: new Date(START - daysAgo * DAY).toISOString(),
    duration_s: 3600,
    rests: 0,
    rest_s: 0,
    show_exercises: true,
    sets,
    plan: "p",
    ...more,
  };
}

test("the weight lifted and the minutes, against the latest of the plan", () => {
  const more = [set("bench_press", 70), set("overhead_press", 42)];
  const past = [session(9, more), session(2, PUSH), session(1, PUSH, { plan: "q" })];
  expect(versusLast(workout(more, 56), past, "km")).toBe(
    "vs last Push: +120 kg · 4 min faster",
  );
  expect(versusLast(workout(PUSH, 65), [session(9, more)], "km")).toBe(
    "vs last Push: −120 kg · 5 min slower",
  );
  expect(versusLast(workout(more), past, "mi")).toBe("vs last Push: +264.6 lb");
});

test("what did not change is not said", () => {
  expect(versusLast(workout(PUSH, 58), [session(2, PUSH)], "km")).toBe(
    "vs last Push: 2 min faster",
  );
  expect(versusLast(workout(PUSH), [session(2, PUSH)], "km")).toBeNull();
  const body = [set("pull_up", 0, { kind: "bodyweight", load_kg: undefined })];
  expect(versusLast(workout(body, 61), [session(2, body)], "km")).toBe(
    "vs last Push: 1 min slower",
  );
});

test("the warm-ups are out on both sides, and the pauses of the time", () => {
  const warm = set("bench_press", 20, { warmup: true });
  expect(
    versusLast(workout([warm, ...PUSH]), [session(2, [warm, warm, ...PUSH])], "km"),
  ).toBeNull();
  const paused: Workout = {
    ...workout(PUSH, 70),
    pauses: [{ fromMs: START + 5 * MIN, toMs: START + 15 * MIN }],
  };
  expect(versusLast(paused, [session(2, PUSH)], "km")).toBeNull();
});

test("another day of the same program is not the last time", () => {
  const legs = [set("back_squat", 90), set("leg_press", 120)];
  expect(versusLast(workout(PUSH, 50), [session(1, legs)], "km")).toBeNull();
  expect(
    versusLast(workout(PUSH, 50), [session(1, legs), session(4, PUSH)], "km"),
  ).toBe("vs last Push: 10 min faster");
});

test("nor is one with just half of the exercises, as two days can have", () => {
  // As the two days of the guided plan for strength without equipment.
  const body = (exercise: string) =>
    set(exercise, 0, { kind: "bodyweight", load_kg: undefined });
  const both = [body("push_up"), body("bodyweight_squat"), body("plank")];
  const dayA = [...both, body("pull_up")];
  const dayB = [...both, body("lunge"), body("dips")];
  expect(versusLast(workout(dayB, 50), [session(2, dayA)], "km")).toBeNull();
  expect(
    versusLast(workout(dayB, 50), [session(2, dayA), session(5, dayB)], "km"),
  ).toBe("vs last Push: 10 min faster");
});

test("the help of a machine is not weight lifted", () => {
  const helped = (kg: number) => [...PUSH, set("assisted_dip", kg)];
  expect(versusLast(workout(helped(45), 58), [session(2, helped(35))], "km")).toBe(
    "vs last Push: 2 min faster",
  );
});

test("the minutes are those between the two times, rounded once", () => {
  const seconds = (now: number, before: number) =>
    versusLast(
      workout(PUSH, now / 60),
      [session(2, PUSH, { duration_s: before })],
      "km",
    );
  // 45:31 before and 45:29 now; then 3:58 less, and 29 seconds more.
  expect(seconds(2729, 2731)).toBeNull();
  expect(seconds(3391, 3629)).toBe("vs last Push: 4 min faster");
  expect(seconds(3571, 3542)).toBeNull();
});

test("one still on the phone counts as the API will give it", () => {
  const started = START - 2 * DAY;
  const past = pastOf({
    key: "w",
    request: {
      started_at: new Date(started).toISOString(),
      ended_at: new Date(started + 75 * MIN).toISOString(),
      pauses: [
        { from_s: 600, to_s: 900 },
        { from_s: 1200, to_s: 1500.5 },
      ],
      sets: PUSH,
      plan: "p",
    },
  });
  expect(past).toEqual({
    id: "w",
    started_at: new Date(started).toISOString(),
    duration_s: 75 * 60 - 600.5,
    sets: PUSH,
    plan: "p",
  });
  const older = session(9, [set("bench_press", 90), set("overhead_press", 40)]);
  expect(versusLast(workout(PUSH, 60), [older, past], "km")).toBe(
    "vs last Push: 5 min faster",
  );
});

test("a free workout, no last time, or only this very one: nothing", () => {
  expect(versusLast(workout(PUSH, 50, false), [session(2, PUSH)], "km")).toBeNull();
  expect(versusLast(workout(PUSH, 50), [], "km")).toBeNull();
  expect(
    versusLast(workout(PUSH, 50), [session(2, PUSH, { id: "now" })], "km"),
  ).toBeNull();
  // A workout written later than this one began.
  expect(versusLast(workout(PUSH, 50), [session(-1, PUSH)], "km")).toBeNull();
  expect(versusLast(workout([], 50), [session(2, PUSH)], "km")).toBeNull();
});
