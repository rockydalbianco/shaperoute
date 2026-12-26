/**
 * The second review of the race plans (TASK-704), each case by its steps on
 * the page: the race of the last week beside another long run, a plan under
 * way, one of «Weeks A / B» made by an app of before, and what the last page
 * says of the weeks by hand.
 */
import type { GymPlan, GymPlanSession, GymProgram } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { GymPlanWizard, type WizardDraft } from "./GymPlanWizard";
import { sessionsOfWeek } from "./program";
import { withCycle } from "./proposal";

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

function onDay(year: number, month: number, day: number) {
  jest.useFakeTimers({ now: new Date(year, month - 1, day, 9) });
}

beforeEach(() => {
  onDay(2026, 12, 30); // a Wednesday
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

const gym = (day: number, name = "Gym"): GymPlanSession => ({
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

/** A half on Sunday 4 April 2027, 14 weeks from Monday 28 December. */
function half(over: Partial<GymProgram> = {}): GymProgram {
  return {
    goal: "muscle",
    starts_on: "2026-12-28",
    weeks: 14,
    mode: "load",
    step_kg: 2.5,
    runner: { pace_10k_s: 330, long_m: 8000 },
    sessions: [gym(1), run(2, "easy", 4), run(6, "long", 8)],
    custom: [],
    target: { sport: "run", distance_m: 21_097, on: "2027-04-04" },
    ...over,
  };
}

async function opened(program: GymProgram | null, startAt?: "plan" | "weeks") {
  const onSave = jest.fn();
  const plan: GymPlan | null =
    program === null
      ? null
      : {
          key: "a1",
          name: "The race",
          days: [1, 2, 6],
          items: [],
          position: 0,
          updated_at: "2026-12-24T09:00:00Z",
          program,
        };
  const { unmount } = await render(
    // An exercise with a weight opens the plates of the bar, a sheet.
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <GymPlanWizard plan={plan} startAt={startAt} onSave={onSave} onClose={() => {}} />
    </SafeAreaProvider>,
  );
  return {
    unmount,
    saved: () => (onSave.mock.calls[0][0] as WizardDraft).program,
  };
}

async function onTo(testID: string) {
  for (let i = 0; screen.queryByTestId(testID) === null; i += 1) {
    expect(i).toBeLessThan(12);
    await press("wizard-next");
  }
}

async function backTo(testID: string) {
  for (let i = 0; screen.queryByTestId(testID) === null; i += 1) {
    expect(i).toBeLessThan(12);
    await press("wizard-back");
  }
}

async function save() {
  await onTo("plan-name");
  await press("wizard-next");
}

const lastWeek = (program: GymProgram) =>
  sessionsOfWeek(program, program.weeks).map((one) => [
    one.day,
    one.run?.distance_m ?? one.name,
  ]);

test("another long run in the week of the race, then the days: the race is there", async () => {
  const first = await opened(half(), "weeks");
  // The race's week: on its day once a first day is chosen again.
  await onTo("plan-name");
  await press("wizard-start-2026-12-30");
  await backTo("wizard-week-14");
  await press("wizard-week-14");
  await press("wizard-tab-1");
  await press("run-kind-long");
  await save();
  const program = first.saved();
  expect(lastWeek(program)).toEqual([
    [1, "Gym"],
    [2, 7500],
    [7, 21_000],
  ]);
  await first.unmount();

  const again = await opened(program, "plan");
  await backTo("wizard-day-1");
  await save();
  expect(lastWeek(again.saved())).toEqual(lastWeek(program));
});

test("a plan without a date under way goes on when its long run is raised", async () => {
  onDay(2027, 2, 24);
  const undated = half({ target: { sport: "run", distance_m: 21_097 } });
  const { saved } = await opened(undated, "plan");
  await press("wizard-tab-2");
  await times(2, "run-more");
  await save();
  expect(saved()).toMatchObject({ starts_on: "2026-12-28", weeks: 14 });
  // Week 9, this one, is not the first again.
  expect(sessionsOfWeek(saved(), 9)[2].run?.distance_m).toBeGreaterThan(12_000);
});

test("lowered under what it needs, it does start again from today", async () => {
  onDay(2027, 2, 24);
  const undated = half({ target: { sport: "run", distance_m: 21_097 } });
  const { saved } = await opened(undated, "plan");
  await press("wizard-tab-2");
  await times(3, "run-less");
  await save();
  expect(saved().starts_on).toBe("2027-02-24");
  expect(saved().weeks).toBeGreaterThan(14);
});

/** As an app of before kept it, «Weeks A / B» chosen on a race plan. */
const TURNS = half({
  mode: "alternate",
  weeks: 2,
  custom: [{ week: 2, sessions: half().sessions }],
});

test("a race plan in «Weeks A / B», started again: the race is the race", async () => {
  const { saved } = await opened(TURNS, "plan");
  await onTo("plan-name");
  await press("wizard-start-2027-01-04");
  await press("wizard-next");
  expect(saved()).toMatchObject({ mode: "load", weeks: 13 });
  expect(lastWeek(saved()).at(-1)).toEqual([7, 21_000]);
});

test("a race plan in «Weeks A / B» not touched stays as it was", async () => {
  const { saved } = await opened(TURNS, "plan");
  await save();
  expect(saved()).toEqual(TURNS);
});

test("«Weeks A / B» started again, then a week by hand: both hold", async () => {
  onDay(2027, 1, 30);
  const { saved } = await opened(TURNS, "plan");
  await onTo("plan-name");
  await press("wizard-start-2027-02-01");
  await backTo("wizard-week-5");
  await press("wizard-week-5");
  await press("session-item-0");
  await press("session-sets-more-0");
  await onTo("plan-name");
  expect(screen.getByTestId("wizard-start-2027-02-01")).toBeChecked();
  await press("wizard-next");
  expect(saved()).toMatchObject({ starts_on: "2027-02-01", weeks: 9, mode: "load" });
  expect(sessionsOfWeek(saved(), 5)[0].items[0].sets).toBe(5);
  expect(lastWeek(saved()).at(-1)).toEqual([7, 21_000]);
});

test("one's own week B gone with the turns is still said after another week by hand", async () => {
  const own = { ...TURNS, custom: [{ week: 2, sessions: [gym(1, "Mine")] }] };
  const { saved } = await opened(own, "plan");
  const lost = () => screen.queryByTestId("plan-weeks-lost");
  await press("wizard-tab-2");
  await press("run-more");
  await onTo("plan-name");
  expect(lost()).toHaveTextContent(/^1 week you wrote by hand/);
  await backTo("wizard-week-5");
  await press("wizard-week-5");
  await press("session-item-0");
  await press("session-sets-more-0");
  await onTo("plan-name");
  expect(lost()).toHaveTextContent(/^1 week you wrote by hand/);
  await press("wizard-next");
  expect(saved().custom.map((one) => one.week)).toContain(5);
});

test("the guide's week B, a gym day added: nobody wrote it by hand", async () => {
  const naming = { t: (text: string) => text, language: "en" as const };
  const { target, ...plain } = half({ sessions: [gym(1), run(6, "long", 8)] });
  const turns = { ...withCycle(plain, "alternate", 4, naming), target };
  const first = await opened(turns, "plan");
  await backTo("wizard-day-1");
  await press("wizard-count-gym-2");
  await save();
  const program = first.saved();
  expect(program.mode).toBe("alternate");
  await first.unmount();
  await opened(program, "plan");
  await press(
    `wizard-tab-${program.sessions.findIndex((one) => one.run !== undefined)}`,
  );
  await press("run-more");
  await onTo("plan-name");
  expect(screen.queryByTestId("plan-weeks-lost")).toBeNull();
});

describe("«no longer fits» only of what is not saved", () => {
  const byHand = (weeks: number[]): GymProgram => {
    const { target: _target, runner: _runner, ...plain } = half();
    return {
      ...plain,
      weeks: 6,
      sessions: [gym(1)],
      custom: weeks.map((week) => ({ week, sessions: [gym(1, "Mine")] })),
    };
  };
  const lost = () => screen.queryByTestId("plan-weeks-lost");

  test("«Weeks A / B» tried and left: the week is there, and nothing said", async () => {
    const { saved } = await opened(byHand([2]), "weeks");
    await press("wizard-mode-alternate");
    await press("wizard-mode-load");
    await onTo("plan-name");
    expect(lost()).toBeNull();
    await press("wizard-next");
    expect(saved().custom).toEqual(byHand([2]).custom);
  });

  test("«Weeks A / B», then «Always the same»: said of the week by hand", async () => {
    const { saved } = await opened(byHand([2]), "weeks");
    await press("wizard-mode-alternate");
    await press("wizard-mode-same");
    await onTo("plan-name");
    expect(lost()).toHaveTextContent(/^1 week you wrote by hand/);
    await press("wizard-next");
    expect(saved().custom).toEqual([]);
  });

  test("the same with none by hand: nothing to say", async () => {
    await opened(byHand([]), "weeks");
    await press("wizard-mode-alternate");
    await press("wizard-mode-load");
    await press("wizard-mode-same");
    await onTo("plan-name");
    expect(lost()).toBeNull();
  });

  test("fewer weeks, then as many again: said, until it is written again", async () => {
    const { saved } = await opened(byHand([5]), "weeks");
    await press("wizard-weeks-4");
    await press("wizard-weeks-6");
    await onTo("plan-name");
    expect(lost()).toHaveTextContent(/^1 week you wrote by hand/);
    await press("wizard-back");
    await press("wizard-week-5");
    await press("session-item-0");
    await press("session-sets-more-0");
    await onTo("plan-name");
    expect(lost()).toBeNull();
    await press("wizard-next");
    expect(saved().custom.map((one) => one.week)).toEqual([5]);
  });

  test("the first week changed is the plan itself, not one by hand", async () => {
    await opened(byHand([]), "weeks");
    await press("wizard-week-1");
    await press("session-item-0");
    await press("session-sets-more-0");
    await press("wizard-next");
    await press("wizard-weeks-4");
    await onTo("plan-name");
    expect(lost()).toBeNull();
  });

  test("another goal takes them out, and says so", async () => {
    const { saved } = await opened(byHand([5]), "plan");
    await backTo("wizard-goal-strength");
    await press("wizard-goal-strength");
    await onTo("plan-name");
    expect(lost()).toHaveTextContent(/^1 week you wrote by hand/);
    await press("wizard-next");
    expect(saved().custom).toEqual([]);
  });
});

test("«Mountains» in a new plan: a week by hand keeps its hike", async () => {
  const { saved } = await opened(null);
  await press("door-run");
  await press("door-mountain");
  await onTo("wizard-week-3");
  await press("wizard-week-3");
  await press("wizard-tab-0");
  await press("session-item-0");
  await press("session-sets-more-0");
  await press("wizard-next");
  await backTo("wizard-day-1");
  await save();
  const program = saved();
  const outs = (sessions: GymPlanSession[]) =>
    sessions.filter((one) => one.outing !== undefined).map((one) => one.day);
  expect(outs(program.sessions).length).toBeGreaterThan(0);
  expect(program.custom.map((one) => one.week)).toEqual([3]);
  expect(outs(program.custom[0].sessions)).toEqual(outs(program.sessions));
});

test("a plan that adapts: a week changed keeps its other kg", async () => {
  const { target: _target, runner: _runner, ...plain } = half();
  const program: GymProgram = {
    ...plain,
    weeks: 6,
    sessions: [gym(1), run(2, "easy", 5)],
    adapt: { off: false, days: [{ day: 1, steps: 6, hard: 0, last: "easy" }] },
  };
  const kg = (one: GymProgram, week: number) =>
    sessionsOfWeek(one, week)[0].items[0].load_kg;
  for (const week of [1, 5]) {
    const { saved, unmount } = await opened(program, "weeks");
    await press(`wizard-week-${week}`);
    await press("wizard-tab-1");
    await press("run-more");
    await save();
    expect([1, 2, 5, 6].map((one) => kg(saved(), one))).toEqual(
      [1, 2, 5, 6].map((one) => kg(program, one)),
    );
    await unmount();
  }
});

test("the runs taken off a race plan: no choice that would not hold, and they come back", async () => {
  const { saved } = await opened(half(), "plan");
  await backTo("wizard-day-1");
  await times(1, "wizard-runs-0");
  await onTo("wizard-week-1");
  expect(screen.queryByTestId("wizard-mode-same")).toBeNull();
  expect(screen.queryByTestId("wizard-weeks-4")).toBeNull();
  await save();
  expect(saved().target).toBeUndefined();
  expect(saved().weeks).toBe(8);
});

test("the long run in minutes: no first day that cannot be chosen", async () => {
  onDay(2027, 1, 8);
  const { saved } = await opened(half(), "plan");
  await press("wizard-tab-2");
  await press("run-unit-min");
  // 55 minutes, about 8 km at this pace: 14 weeks are needed.
  await press("run-more");
  await onTo("plan-name");
  // From Monday 11 January there are 12.
  expect(screen.queryByTestId("wizard-start-2027-01-11")).toBeNull();
  await press("wizard-next");
  expect(lastWeek(saved()).at(-1)?.[1]).toBe(21_000);
});
