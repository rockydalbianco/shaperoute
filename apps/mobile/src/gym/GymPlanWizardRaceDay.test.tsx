/**
 * The race on its day (TASK-704, the user's choice of 2026-12-25) in the
 * guide and on the plan's card: written when the plan is made or its weeks
 * change, never called «By hand», and one changed by hand wins.
 */
import type { GymPlan, GymProgram } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { GymPlanWizard, type WizardDraft } from "./GymPlanWizard";
import { sessionsOfWeek } from "./program";
import { withRaceWeek } from "./raceWeek";
import { planTable } from "./tableOfPlan";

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

beforeEach(() => {
  // Friday 25 December 2026.
  jest.useFakeTimers({ now: new Date(2026, 11, 25, 9) });
});

afterEach(() => {
  jest.useRealTimers();
});

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));

async function times(count: number, testID: string) {
  for (let i = 0; i < count; i += 1) {
    await press(testID);
  }
}

/** As an app of before kept it: a half on Sunday 4 April 2027, the long run
 * on Saturday. */
const BEFORE: GymProgram = {
  goal: "muscle",
  starts_on: "2026-12-28",
  weeks: 14,
  mode: "load",
  step_kg: 2.5,
  runner: { pace_10k_s: 330, long_m: 8000 },
  sessions: [
    {
      day: 1,
      name: "Full body A",
      items: [{ exercise: "bench_press", kind: "load", sets: 4, reps: 10 }],
    },
    { day: 2, name: "Easy run", items: [], run: { kind: "easy", distance_m: 4000 } },
    { day: 6, name: "Long run", items: [], run: { kind: "long", distance_m: 8000 } },
  ],
  custom: [],
  target: { sport: "run", distance_m: 21_097, on: "2027-04-04" },
};

function planOf(program: GymProgram): GymPlan {
  return {
    key: "a1",
    name: "The half",
    days: [1, 2, 6],
    items: [],
    position: 0,
    updated_at: "2026-12-24T09:00:00Z",
    program,
  };
}

async function opened(program: GymProgram, startAt: "plan" | "weeks" = "plan") {
  const onSave = jest.fn();
  const { unmount } = await render(
    <GymPlanWizard
      plan={planOf(program)}
      startAt={startAt}
      onSave={onSave}
      onClose={() => {}}
    />,
  );
  return {
    unmount,
    saved: () => (onSave.mock.calls[0][0] as WizardDraft).program,
    draft: () => onSave.mock.calls[0][0] as WizardDraft,
  };
}

const runDays = (program: GymProgram, week: number) =>
  sessionsOfWeek(program, week).flatMap((one) =>
    one.run === undefined ? [] : [[one.day, one.run.distance_m]],
  );

test("a plan kept before and not touched stays as it is", async () => {
  const { saved } = await opened(BEFORE);
  await times(3, "wizard-next");
  expect(saved()).toEqual(BEFORE);
});

test("started «Today» it gets the race on its day, once, and stays so", async () => {
  const first = await opened(BEFORE);
  await times(2, "wizard-next");
  await press("wizard-start-2026-12-25");
  await press("wizard-next");
  const program = first.saved();
  expect(program.weeks).toBe(15);
  expect(program.custom.map((one) => one.week)).toEqual([15]);
  expect(runDays(program, 14)).toEqual([
    [2, expect.any(Number)],
    [6, 19_000],
  ]);
  expect(runDays(program, 15)).toEqual([
    [2, expect.any(Number)],
    [7, 21_000],
  ]);
  // The API's `days`: every day some week has.
  expect(first.draft().days).toEqual([1, 2, 6, 7]);
  await first.unmount();

  const again = await opened(program);
  await times(3, "wizard-next");
  expect(again.saved()).toEqual(program);
});

test("«Weeks» and «Table» do not call it by hand; changed there it is, and wins", async () => {
  const raced = withRaceWeek(BEFORE);
  expect(planTable(raced, new Date(), "en").byHand).not.toContain(true);
  const { saved } = await opened(raced, "weeks");
  expect(screen.queryByText("By hand")).toBeNull();
  await press("wizard-week-14");
  expect(screen.queryByText("Written by hand.")).toBeNull();
  expect(screen.queryByTestId("wizard-week-reset")).toBeNull();
  // Gym, the easy run, the race on Sunday.
  expect(screen.getByTestId("wizard-tab-2")).toHaveTextContent("Run · Sun");

  await press("wizard-tab-1");
  await press("run-more");
  expect(screen.getByText("Written by hand.")).toBeOnTheScreen();
  await press("wizard-week-reset");
  expect(screen.queryByText("Written by hand.")).toBeNull();
  expect(screen.getByTestId("wizard-tab-2")).toHaveTextContent("Run · Sun");
  await press("run-more");
  await times(3, "wizard-next");
  const byHand = saved();
  expect(byHand.custom).toHaveLength(1);
  expect(byHand.custom).not.toEqual(raced.custom);
  expect(planTable(byHand, new Date(), "en").byHand[13]).toBe(true);
});

test("one changed by hand stays when the plan is saved again", async () => {
  const raced = withRaceWeek(BEFORE);
  const [week] = raced.custom;
  const byHand = {
    ...raced,
    custom: [{ ...week, sessions: week.sessions.slice(1) }],
  };
  const { saved } = await opened(byHand);
  await times(2, "wizard-next");
  await press("wizard-start-2026-12-25");
  await press("wizard-next");
  expect(saved().custom).toEqual([{ week: 15, sessions: week.sessions.slice(1) }]);
});

test("an exercise changed in the plan is changed in the week of the race too", async () => {
  const { saved } = await opened(withRaceWeek(BEFORE));
  await press("wizard-tab-1");
  await press("run-less");
  await times(3, "wizard-next");
  expect(saved().custom.map((one) => one.week)).toEqual([14]);
  expect(saved()).toEqual(withRaceWeek({ ...saved(), custom: [] }));
});

test("the date moved for a shorter long run: the old week of the race is gone", async () => {
  const { saved } = await opened(withRaceWeek(BEFORE));
  await press("wizard-tab-2");
  await times(5, "run-less");
  await press("target-move-date");
  await times(3, "wizard-next");
  const program = saved();
  expect(program.weeks).toBe(19);
  expect(program.custom.map((one) => one.week)).toEqual([19]);
  expect(runDays(program, 14).at(-1)?.[0]).toBe(6);
  expect(runDays(program, 19).at(-1)).toEqual([7, 21_000]);
});

/** The gym on Saturday and Sunday too, the long run on Thursday. */
const CROWDED: GymProgram = {
  ...BEFORE,
  sessions: [
    { ...BEFORE.sessions[1] },
    { ...BEFORE.sessions[2], day: 4 },
    { ...BEFORE.sessions[0], day: 6 },
    { ...BEFORE.sessions[0], day: 7, name: "Full body B" },
  ],
};

test("the workouts with no room in the week of the race are said before saving", async () => {
  const first = await opened(CROWDED);
  await times(2, "wizard-next");
  // Kept before and not touched: nothing is skipped, and nothing said.
  expect(screen.queryByTestId("plan-race-skips")).toBeNull();
  await press("wizard-start-2026-12-25");
  const said =
    "In the week of the race you skip: Full body A · Sat, Full body B · Sun. The day before the race is a rest day.";
  expect(screen.getByTestId("plan-race-skips")).toHaveTextContent(said);
  await press("wizard-next");
  const program = first.saved();
  expect(sessionsOfWeek(program, 15).map((one) => one.day)).toEqual([2, 7]);
  expect(sessionsOfWeek(program, 14).map((one) => one.day)).toEqual([2, 4, 6, 7]);
  await first.unmount();

  // Opened again it is said again: the week is still so.
  await opened(program);
  await times(2, "wizard-next");
  expect(screen.getByTestId("plan-race-skips")).toHaveTextContent(said);
});

test("nothing is said when the week of the race has room for all", async () => {
  await opened(BEFORE);
  await times(2, "wizard-next");
  await press("wizard-start-2026-12-25");
  expect(screen.queryByTestId("plan-race-skips")).toBeNull();
});
