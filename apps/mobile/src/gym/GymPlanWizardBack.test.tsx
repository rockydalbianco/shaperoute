/**
 * Going back in the guide (TASK-704): a day of the week never gets two
 * workouts, which the API refuses; what was changed by hand stays; «Continue»
 * is not left grey; and in «Weeks» a day out never offers exercises.
 */
import type { GymPlan, GymPlanSession, GymProgram } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { GymPlanWizard, type WizardDraft } from "./GymPlanWizard";
import { sessionOn } from "./program";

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
    .findIndex((one) => /Tue/.test(String(one.props.children.props.children)));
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
