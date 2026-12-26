/**
 * Going back in the guide (TASK-704): a day of the week never gets two
 * workouts, which the API refuses; what was changed by hand stays; «Continue»
 * is not left grey; and in «Weeks» a day out never offers exercises.
 */
import type {
  GymPlan,
  GymPlanItem,
  GymPlanSession,
  GymProgram,
} from "@shaperoute/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

import { GymPlanWizard, type WizardDraft } from "./GymPlanWizard";
import { sessionOn, sessionsOfWeek } from "./program";

jest.mock("expo-file-system", () => {
  class File {
    exists = false;
    create(): void {}
    write(): void {}
    textSync(): string {
      return "";
    }
    delete(): void {}
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));

async function times(count: number, testID: string) {
  for (let i = 0; i < count; i += 1) {
    await press(testID);
  }
}

const GYM: GymPlanSession = {
  day: 1,
  name: "Full body A",
  items: [{ exercise: "bench_press", kind: "load", sets: 4, reps: 10 }],
};
const RIDE: GymPlanSession = {
  day: 4,
  name: "Long ride · 30 km",
  items: [],
  outing: { sport: "bike", kind: "long", distance_m: 30_000 },
};

function kept(sessions: GymPlanSession[], more: Partial<GymProgram> = {}): GymPlan {
  return {
    key: "a1",
    name: "Gym and bike",
    days: [1, 4],
    items: [],
    position: 0,
    updated_at: "2026-12-24T09:00:00Z",
    program: {
      goal: "muscle",
      starts_on: "2026-12-21",
      weeks: 4,
      mode: "load",
      step_kg: 2.5,
      sessions,
      custom: [],
      ...more,
    },
  };
}

async function opened(plan: GymPlan | null, startAt?: "plan" | "weeks") {
  const onSave = jest.fn();
  await render(
    <GymPlanWizard plan={plan} startAt={startAt} onSave={onSave} onClose={() => {}} />,
  );
  return (): GymProgram => (onSave.mock.calls[0][0] as WizardDraft).program;
}

const daysOf = (program: GymProgram) =>
  program.sessions.map((one) => [
    one.day,
    one.outing?.distance_m ?? one.run?.distance_m ?? one.name,
  ]);

test("a plan kept, back to its days and on: each day once, as it was", async () => {
  const plan = kept([GYM, RIDE]);
  const saved = await opened(plan, "plan");
  await press("wizard-back");
  await times(4, "wizard-next");
  expect(saved().sessions).toEqual([GYM, RIDE]);
});

test("the ride moved to Friday takes its values and its weeks with it", async () => {
  const byHand = { ...RIDE, outing: { ...RIDE.outing!, distance_m: 45_000 } };
  const plan = kept([GYM, RIDE], { custom: [{ week: 3, sessions: [GYM, byHand] }] });
  const saved = await opened(plan, "plan");
  await press("wizard-back");
  // Thursday to rest, Friday round to the bike: gym, run, bike.
  await press("wizard-day-4");
  await times(3, "wizard-day-5");
  await times(4, "wizard-next");
  expect(daysOf(saved())).toEqual([
    [1, "Full body A"],
    [5, 30_000],
  ]);
  expect(
    saved().custom[0].sessions.map((one) => [one.day, one.outing?.distance_m]),
  ).toEqual([
    [1, undefined],
    [5, 45_000],
  ]);
});

test("one day of bike more: an easy ride, the long one stays the long one", async () => {
  const target = { sport: "bike", distance_m: 60_000 } as const;
  const saved = await opened(kept([GYM, RIDE], { weeks: 11, target }), "plan");
  await press("wizard-back");
  await times(3, "wizard-day-6");
  await times(4, "wizard-next");
  expect(saved().sessions.map((one) => [one.day, one.outing?.kind])).toEqual([
    [1, undefined],
    [4, "long"],
    [6, "easy"],
  ]);
  expect(saved()).toMatchObject({ weeks: 11, target });
});

test("another goal for the gym keeps the ride and the target", async () => {
  const target = { sport: "bike", distance_m: 60_000 } as const;
  const saved = await opened(kept([GYM, RIDE], { weeks: 14, target }), "plan");
  await times(2, "wizard-back");
  await press("wizard-goal-strength");
  await times(5, "wizard-next");
  expect(saved()).toMatchObject({ goal: "strength", weeks: 14, target });
  expect(saved().sessions.at(-1)).toEqual(RIDE);
  expect(saved().sessions[0].items[0]).toMatchObject({ sets: 5, reps: 5 });
});

test("a plan kept with two workouts on Thursday is mended when it is saved", async () => {
  const again = { ...RIDE, outing: { ...RIDE.outing!, distance_m: 10_000 } };
  const saved = await opened(kept([GYM, RIDE, again]), "plan");
  await times(3, "wizard-next");
  expect(saved().sessions).toEqual([GYM, RIDE]);
});

/** A new plan up to «How many days for each sport?». */
async function toTheDays(door: string, aim: string, level = 0) {
  await press(door);
  await press("wizard-next");
  await press(aim);
  await press("wizard-next");
  await times(level, "target-level-more");
  while (screen.queryByTestId("wizard-day-1") === null) {
    await press("wizard-next");
  }
}

test("a new plan toward 60 km by bike: back, on, and it goes on; the change stays", async () => {
  const saved = await opened(null);
  await toTheDays("door-bike", "target-chip-60000", 20);
  await press("wizard-next");
  await press("wizard-back");
  await press("wizard-next");
  expect(screen.getByTestId("target-when-ready")).toBeChecked();
  expect(screen.getByTestId("wizard-next")).toBeEnabled();
  await press("wizard-next");

  // The easy ride a step longer by hand, then back to «By when?» and to the
  // days: it stays.
  const ride = screen
    .getAllByTestId(/^wizard-tab-/)
    .findIndex((one) => within(one).queryByText(/Tue/) !== null);
  await press(`wizard-tab-${ride}`);
  expect(screen.getByTestId("outing-value")).toHaveTextContent("15 km");
  await press("outing-more");
  await times(2, "wizard-back");
  await times(2, "wizard-next");
  await press(`wizard-tab-${ride}`);
  expect(screen.getByTestId("outing-value")).toHaveTextContent("16 km");
  await times(2, "wizard-next");
  const program = saved();
  const days = program.sessions.map((one) => one.day);
  expect(new Set(days).size).toBe(days.length);
  expect(program).toMatchObject({ weeks: 11, target: { distance_m: 60_000 } });
  expect(program.sessions.find((one) => one.day === 2)?.outing?.distance_m).toBe(
    16_000,
  );
});

test("from a target to keeping fit: no target left, no day twice", async () => {
  const saved = await opened(null);
  await toTheDays("door-bike", "target-chip-60000", 20);
  await press("wizard-next");
  while (screen.queryByTestId("target-keep-fit") === null) {
    await press("wizard-back");
  }
  await press("target-keep-fit");
  while (screen.queryByTestId("plan-name") === null) {
    await press("wizard-next");
  }
  await press("wizard-next");
  const program = saved();
  expect(program.target).toBeUndefined();
  expect(program.weeks).toBe(4);
  const days = program.sessions.map((one) => one.day);
  expect(new Set(days).size).toBe(days.length);
});

test("running alone toward 10 km: «By when?» goes on (TASK-506 B)", async () => {
  const saved = await opened(null);
  await press("door-gym");
  await toTheDays("door-run", "target-chip-10000");
  await press("wizard-next");
  expect(screen.getByTestId("wizard-next")).toBeEnabled();
  await times(3, "wizard-next");
  expect(saved().sessions.every((one) => one.run !== undefined)).toBe(true);
});

test("«Weeks»: a day of bike changes its ride, with no exercises", async () => {
  const saved = await opened(kept([GYM, RIDE]), "weeks");
  await press("wizard-week-2");
  await press("wizard-tab-1");
  expect(screen.getByTestId("outing-value")).toHaveTextContent("30 km");
  await press("outing-more");
  await times(3, "wizard-next");
  const [week] = saved().custom;
  expect(week.week).toBe(2);
  expect(week.sessions[1]).toMatchObject({
    day: 4,
    items: [],
    outing: { distance_m: 31_000 },
  });
});

/** Gym and a half on Sunday 16 May 2027, 20 weeks from Monday 28 December. */
const TO_HALF = kept(
  [
    GYM,
    { day: 7, name: "Long run", items: [], run: { kind: "long", distance_m: 8000 } },
  ],
  {
    starts_on: "2026-12-28",
    weeks: 20,
    runner: { pace_10k_s: 3600, long_m: 8000 },
    target: { sport: "run", distance_m: 21_097, on: "2027-05-16" },
  },
);

describe("on Friday 8 January 2027", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2027, 0, 8, 9) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test("another first day, then another goal: the race stays on the last week", async () => {
    const saved = await opened(TO_HALF, "plan");
    await times(2, "wizard-next");
    await press("wizard-start-2027-01-11");
    while (screen.queryByTestId("wizard-goal-strength") === null) {
      await press("wizard-back");
    }
    await press("wizard-goal-strength");
    while (screen.queryByTestId("plan-name") === null) {
      await press("wizard-next");
    }
    await press("wizard-next");
    expect(saved()).toMatchObject({
      goal: "strength",
      starts_on: "2027-01-11",
      weeks: 18,
      target: TO_HALF.program?.target,
    });
    const race = sessionOn(saved(), new Date(2027, 4, 16, 9));
    expect(race).toMatchObject({ week: 18, cycle: 0 });
    expect(race?.session.run?.distance_m).toBe(21_000);
  });

  test("back from the last page, «Weeks» has the weeks that will be saved", async () => {
    const saved = await opened(TO_HALF, "weeks");
    expect(screen.getAllByTestId(/^wizard-week-\d+$/)).toHaveLength(20);
    await press("wizard-next");
    await press("wizard-start-2027-01-11");
    await press("wizard-back");
    expect(screen.getAllByTestId(/^wizard-week-\d+$/)).toHaveLength(18);
    // A week written there is the one saved.
    await press("wizard-week-2");
    await press("wizard-tab-1");
    await press("run-more");
    await times(3, "wizard-next");
    expect(saved()).toMatchObject({ starts_on: "2027-01-11", weeks: 18 });
    expect(saved().custom.map((one) => one.week)).toEqual([2]);
  });
});

// The review of the first version of this change: days matched by their
// order lost the workout that leads to the race.
describe("each workout stays on its day", () => {
  const target = { sport: "bike", distance_m: 60_000, on: "2027-03-14" } as const;
  const ride = (day: number, kind: "easy" | "long", km: number): GymPlanSession => ({
    day,
    name: `${kind} ${km}`,
    items: [],
    outing: { sport: "bike", kind, distance_m: km * 1000 },
  });
  const run = (day: number, kind: "easy" | "long", km: number): GymPlanSession => ({
    day,
    name: `${kind} ${km}`,
    items: [],
    run: { kind, distance_m: km * 1000 },
  });
  const toRace = (sessions: GymPlanSession[]) =>
    kept([GYM, ...sessions], { starts_on: "2026-12-28", weeks: 11, target });

  /** From the plan back to its days, the presses, and on to the end. */
  async function through(plan: GymPlan, presses: [number, string][]) {
    const saved = await opened(plan, "plan");
    while (screen.queryByTestId("wizard-day-1") === null) {
      await press("wizard-back");
    }
    for (const [count, testID] of presses) {
      await times(count, testID);
    }
    await toTheEnd();
    return saved();
  }

  async function toTheEnd() {
    while (screen.queryByTestId("plan-name") === null) {
      await press("wizard-next");
    }
    await press("wizard-next");
  }

  const outs = (sessions: GymPlanSession[]) =>
    sessions.flatMap((one) =>
      one.outing === undefined
        ? []
        : [[one.day, one.outing.kind, one.outing.distance_m]],
    );
  const runs = (program: GymProgram) =>
    program.sessions.flatMap((one) =>
      one.run === undefined ? [] : [[one.day, one.run.kind, one.run.distance_m]],
    );

  test("the easy ride's day off: the long one stays, and the race with it", async () => {
    const program = await through(toRace([ride(3, "easy", 15), ride(7, "long", 30)]), [
      [1, "wizard-day-3"],
    ]);
    expect(outs(program.sessions)).toEqual([[7, "long", 30_000]]);
    expect(program).toMatchObject({ weeks: 11, target });
    expect(outs(sessionsOfWeek(program, 11))).toEqual([[7, "long", 60_000]]);
  });

  test("a day before the long ride: the long one does not move", async () => {
    const program = await through(toRace([ride(3, "easy", 15), ride(7, "long", 30)]), [
      [3, "wizard-day-2"],
    ]);
    expect(outs(program.sessions).map(([day, kind]) => [day, kind])).toEqual([
      [2, "easy"],
      [3, "easy"],
      [7, "long"],
    ]);
    expect(outs(sessionsOfWeek(program, 11)).at(-1)).toEqual([7, "long", 60_000]);
  });

  test("only the easy ride's day left: the long one takes it", async () => {
    const program = await through(toRace([ride(3, "easy", 15), ride(7, "long", 30)]), [
      [1, "wizard-day-7"],
    ]);
    expect(outs(program.sessions)).toEqual([[3, "long", 30_000]]);
  });

  test("the same for the runs, in a race plan without paces", async () => {
    const race = { sport: "run", distance_m: 21_097, on: "2027-04-04" } as const;
    const plan = kept([GYM, run(3, "easy", 4), run(7, "long", 8)], {
      starts_on: "2026-12-28",
      weeks: 14,
      target: race,
    });
    const program = await through(plan, [[2, "wizard-day-3"]]);
    // Its own long run too, never the 12 km the question proposes.
    expect(runs(program)).toEqual([[7, "long", 8000]]);
    expect(program).toMatchObject({ weeks: 14, target: race });
  });

  test("a race plan without paces, gone back and on: its runs are the same", async () => {
    const plan = kept([GYM, run(3, "easy", 1), run(7, "long", 2)], {
      weeks: 23,
      target: { sport: "run", distance_m: 10_000 },
    });
    const program = await through(plan, []);
    expect(program.sessions).toEqual(plan.program?.sessions);
    expect(program.weeks).toBe(23);
  });

  test("one run day more keeps the long run changed by hand", async () => {
    const plan = kept([GYM, run(3, "easy", 6), run(7, "long", 15)], {
      runner: { pace_10k_s: 330, long_m: 12_000 },
    });
    const program = await through(plan, [[2, "wizard-day-5"]]);
    expect(runs(program).map(([day, , metres]) => [day, metres])).toEqual([
      [3, 6000],
      [5, undefined],
      [7, 15_000],
    ]);
  });

  test("the ride taken off and put back is the ride it was, with its race", async () => {
    const plan = toRace([ride(7, "long", 30)]);
    const saved = await opened(plan, "plan");
    await times(1, "wizard-back");
    await press("wizard-day-7");
    await press("wizard-next");
    await press("wizard-back");
    await times(3, "wizard-day-7");
    await toTheEnd();
    expect(saved()).toEqual(plan.program);
  });

  test("the ride taken off for good: no race left without it", async () => {
    const program = await through(
      kept([GYM, RIDE], { weeks: 14, target: { sport: "bike", distance_m: 60_000 } }),
      [[1, "wizard-day-4"]],
    );
    expect(program.sessions).toEqual([GYM]);
    expect(program.target).toBeUndefined();
    expect(program.weeks).toBe(8);
  });

  test("a plan of one ride, sent to the run and back, does not break", async () => {
    const plan = kept([ride(3, "long", 30)]);
    const saved = await opened(plan, "plan");
    await press("wizard-back");
    while (!/Run$/.test(screen.getByTestId("wizard-day-3").props.accessibilityLabel)) {
      await press("wizard-day-3");
    }
    while (screen.queryByTestId("wizard-tab-0") === null) {
      await press("wizard-next");
    }
    while (screen.queryByTestId("wizard-day-1") === null) {
      await press("wizard-back");
    }
    while (
      !/Cycling$/.test(screen.getByTestId("wizard-day-3").props.accessibilityLabel)
    ) {
      await press("wizard-day-3");
    }
    await toTheEnd();
    expect(saved().sessions).toEqual(plan.program?.sessions);
  });

  test("«A / B» and a week by hand keep their rides, back to the days and on", async () => {
    for (const byHand of [false, true]) {
      const saved = await opened(null);
      await toTheDays("door-bike", "target-keep-fit");
      while (screen.queryByTestId("wizard-mode-alternate") === null) {
        await press("wizard-next");
      }
      if (byHand) {
        await press("wizard-week-2");
        // Tuesday's ride: the gym is on Monday.
        await press("wizard-tab-1");
        await press("outing-more");
        await press("wizard-next");
      } else {
        await press("wizard-mode-alternate");
      }
      while (screen.queryByTestId("wizard-day-1") === null) {
        await press("wizard-back");
      }
      await toTheEnd();
      const program = saved();
      expect(outs(program.sessions).length).toBeGreaterThan(0);
      expect(outs(sessionsOfWeek(program, 2)).map(([day]) => day)).toEqual(
        outs(program.sessions).map(([day]) => day),
      );
      await screen.unmount();
    }
  });

  test("another goal in «A / B»: week B has the rides too", async () => {
    const plan = kept([GYM, RIDE], {
      mode: "alternate",
      weeks: 2,
      custom: [{ week: 2, sessions: [{ ...GYM, name: "Full body B" }, RIDE] }],
    });
    const saved = await opened(plan, "plan");
    await times(2, "wizard-back");
    await press("wizard-goal-strength");
    await toTheEnd();
    expect(saved().custom.map((one) => outs(one.sessions))).toEqual([
      [[4, "long", 30_000]],
    ]);
  });
});

// What a workout is, the gym's or bodyweight, is said by the day it was made
// for; its exercises can be changed for others (the review of TASK-704).
describe("gym and bodyweight days, their exercises changed for others", () => {
  const PUSH: GymPlanItem = {
    exercise: "push_up",
    kind: "bodyweight",
    sets: 3,
    reps: 12,
  };
  const BENCH = GYM.items[0];
  const gym = { ...GYM, name: "Gym", items: [BENCH] };
  const body = { ...GYM, day: 3, name: "Body", items: [PUSH] };
  const what = (program: GymProgram) =>
    program.sessions.map((one) => [one.day, one.name, one.items[0]?.exercise]);

  /** Changes the exercise of the workout shown for the other kind's. */
  async function remade(tab: number, item: GymPlanItem) {
    await press(`wizard-tab-${tab}`);
    await press("session-item-0");
    await press("session-swap-0");
    await press("group-chest");
    await press(`exercise-${item.exercise}`);
  }

  async function toTheDaysOf() {
    while (screen.queryByTestId("wizard-day-1") === null) {
      await press("wizard-back");
    }
  }

  async function save() {
    while (screen.queryByTestId("plan-name") === null) {
      await press("wizard-next");
    }
    await press("wizard-next");
  }

  const dayIs = (day: number) =>
    String(screen.getByTestId(`wizard-day-${day}`).props.accessibilityLabel);

  /** Touches `day` until it is `label`. */
  async function make(day: number, label: string) {
    for (let i = 0; !dayIs(day).endsWith(`: ${label}`); i += 1) {
      expect(i).toBeLessThan(8);
      await press(`wizard-day-${day}`);
    }
  }

  test("both remade, one moved: each keeps its exercises, on and back and on", async () => {
    const saved = await opened(kept([gym, body]), "plan");
    await remade(0, PUSH);
    await remade(1, BENCH);
    await toTheDaysOf();
    await make(3, "Rest");
    await make(4, "Bodyweight");
    await press("wizard-next");
    await toTheDaysOf();
    await save();
    expect(what(saved())).toEqual([
      [1, "Gym", "push_up"],
      [4, "Body", "bench_press"],
    ]);
  });

  test("the bodyweight day taken off and put back is the one it was", async () => {
    const saved = await opened(kept([gym, body]), "plan");
    await toTheDaysOf();
    await make(3, "Rest");
    await press("wizard-next");
    await toTheDaysOf();
    await make(3, "Bodyweight");
    await save();
    expect(saved().sessions).toEqual([gym, body]);
  });

  test("the two days changed for one another, twice", async () => {
    const saved = await opened(kept([gym, body]), "plan");
    await remade(0, PUSH);
    await toTheDaysOf();
    await make(1, "Bodyweight");
    await make(3, "Gym");
    await press("wizard-next");
    await toTheDaysOf();
    await make(1, "Gym");
    await make(3, "Bodyweight");
    await save();
    expect(what(saved())).toEqual([
      [1, "Gym", "push_up"],
      [3, "Body", "push_up"],
    ]);
  });

  test("saved so and opened again, nothing goes at the first change", async () => {
    // Its exercises say both are bodyweight now, and so does the page.
    const saved = await opened(kept([{ ...gym, items: [PUSH] }, body]), "plan");
    await toTheDaysOf();
    expect([dayIs(1), dayIs(3)]).toEqual(["Mon: Bodyweight", "Wed: Bodyweight"]);
    await make(3, "Rest");
    await make(5, "Bodyweight");
    await save();
    expect(what(saved())).toEqual([
      [1, "Gym", "push_up"],
      [5, "Body", "push_up"],
    ]);
  });
});

test("in a single week a ride and a run say nothing of the others", async () => {
  const run: GymPlanSession = {
    day: 6,
    name: "Easy run",
    items: [],
    run: { kind: "easy", distance_m: 5000 },
  };
  await opened(kept([GYM, RIDE, run]), "weeks");
  await press("wizard-week-3");
  for (const tab of [1, 2]) {
    await press(`wizard-tab-${tab}`);
    expect(screen.queryByText("The same every week.")).toBeNull();
  }
});

describe("what the API refuses is mended when the plan is opened and saved", () => {
  const save = async (plan: GymPlan) => {
    const saved = await opened(plan, "plan");
    await times(3, "wizard-next");
    return saved();
  };

  test("exercises inside a ride", async () => {
    const odd = { ...RIDE, items: GYM.items };
    const program = await save(
      kept([GYM, odd], { custom: [{ week: 2, sessions: [GYM, odd] }] }),
    );
    expect(program.sessions).toEqual([GYM, RIDE]);
    expect(program.custom[0].sessions).toEqual([GYM, RIDE]);
  });

  test("14 weeks that lead to no race", async () => {
    const week = (number: number) => ({ week: number, sessions: [GYM] });
    const program = await save(kept([GYM], { weeks: 14, custom: [week(3), week(11)] }));
    expect(program.weeks).toBe(8);
    expect(program.custom.map((one) => one.week)).toEqual([3]);
  });

  test("a workout without a name in a week by hand", async () => {
    const program = await save(
      kept([GYM, RIDE], {
        custom: [{ week: 2, sessions: [{ ...GYM, name: " " }, RIDE] }],
      }),
    );
    expect(program.custom[0].sessions.map((one) => one.name)).toEqual([
      "Workout A",
      RIDE.name,
    ]);
  });
});
