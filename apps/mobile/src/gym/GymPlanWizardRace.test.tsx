/**
 * The guide of a plan toward a race (TASK-704): the first day chosen on the
 * last step moves its weeks with it, so the race stays on the last one; only
 * the days it can be reached from are offered; a plan kept before opens and
 * is saved as it was.
 */
import type { GymPlan, GymProgram } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { isGymPlan } from "../api/gymPlans";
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

/** The phone's day, at nine in the morning. */
function onDay(year: number, month: number, day: number): void {
  jest.useFakeTimers({ now: new Date(year, month - 1, day, 9) });
}

afterEach(() => {
  jest.useRealTimers();
});

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));

/** The guide up to its last step: the gym and a race of 10 km from zero, on
 * the date it proposes. */
async function guideToTheRace(onSave: (draft: WizardDraft) => void) {
  await render(<GymPlanWizard plan={null} onSave={onSave} onClose={() => {}} />);
  await press("door-run");
  await press("wizard-next");
  await press("target-chip-10000");
  await press("wizard-next");
  await press("wizard-next");
  await press("wizard-next");
  await press("wizard-next");
  await press("target-when-date");
  await press("wizard-next");
  await press("wizard-next");
}

/** The run of a day of the plan, and the week it is in. */
function runOn(program: GymProgram, iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  // The long run is on Saturday, the day before the date proposed.
  const found = sessionOn(program, new Date(year, month - 1, day - 1, 9));
  return { week: found?.week, metres: found?.session.run?.distance_m };
}

test.each([
  ["Tuesday", 17],
  ["Friday", 20],
  ["Sunday", 22],
])("a new plan started «Today», a %s: the race is on the last week", async (_, day) => {
  onDay(2026, 11, day);
  const onSave = jest.fn();
  await guideToTheRace(onSave);
  await press("wizard-next");
  const monday: GymProgram = onSave.mock.calls[0][0].program;
  expect(monday.starts_on).toBe("2026-11-23");
  const on = monday.target?.on as string;
  expect(runOn(monday, on)).toEqual({ week: monday.weeks, metres: 10_000 });

  await press(`wizard-start-2026-11-${day}`);
  await press("wizard-next");
  const today: GymProgram = onSave.mock.calls[1][0].program;
  expect(today).toMatchObject({
    starts_on: `2026-11-${day}`,
    weeks: monday.weeks + 1,
    target: monday.target,
  });
  expect(runOn(today, on)).toEqual({ week: today.weeks, metres: 10_000 });
});

/** A plan as an app of before this fix kept it: a half on Sunday 4 April
 * 2027, 14 weeks from Monday 28 December. */
const KEPT: GymPlan = JSON.parse(`{
  "key": "2026-12-24-half", "name": "Toward 21 km", "days": [1, 2, 7],
  "items": [], "position": 0, "updated_at": "2026-12-24T09:00:00Z",
  "program": {
    "goal": "muscle", "starts_on": "2026-12-28", "weeks": 14, "mode": "load",
    "step_kg": 2.5, "rest_s": 90, "custom": [],
    "runner": {"pace_10k_s": 3600, "long_m": 8000},
    "sessions": [
      {"day": 1, "name": "Full body A", "items": [
        {"exercise": "bench_press", "kind": "load", "sets": 4, "reps": 10}]},
      {"day": 2, "name": "Easy run", "items": [],
       "run": {"kind": "easy", "distance_m": 4000}},
      {"day": 7, "name": "Long run", "items": [],
       "run": {"kind": "long", "distance_m": 8000}}],
    "target": {"sport": "run", "distance_m": 21097, "on": "2027-04-04"}
  }
}`);

/** A plan kept, opened with «Edit» and saved on the first day `start`. */
async function savedAgain(plan: GymPlan, start?: string) {
  const onSave = jest.fn();
  await render(
    <GymPlanWizard plan={plan} startAt="plan" onSave={onSave} onClose={() => {}} />,
  );
  await press("wizard-next");
  await press("wizard-next");
  const offered = screen
    .getAllByTestId(/^wizard-start-/)
    .map((one) => one.props.testID.replace("wizard-start-", ""));
  if (start !== undefined) {
    await press(`wizard-start-${start}`);
  }
  await press("wizard-next");
  return { offered, program: onSave.mock.calls[0][0].program as GymProgram };
}

test("a plan kept before the fix opens and is saved as it was", async () => {
  onDay(2026, 12, 25);
  expect(isGymPlan(KEPT)).toBe(true);
  expect((await savedAgain(KEPT)).program).toEqual(KEPT.program);
});

test("one cut to 4 weeks before the fix does not change by itself", async () => {
  onDay(2026, 12, 25);
  const cut = { ...KEPT, program: { ...(KEPT.program as GymProgram), weeks: 4 } };
  expect((await savedAgain(cut)).program).toEqual(cut.program);
});

test("the race in three days: only the first day it has", async () => {
  onDay(2027, 4, 1);
  const { offered, program } = await savedAgain(KEPT);
  expect(offered).toEqual(["2026-12-28"]);
  expect(program).toEqual(KEPT.program);
});

test.each([
  ["three weeks before the race", [2027, 3, 15]],
  ["a week too late", [2027, 1, 4]],
] as const)("on a Monday, %s: no «Today» either", async (_, [year, month, day]) => {
  onDay(year, month, day);
  const { offered, program } = await savedAgain(KEPT);
  expect(offered).toEqual(["2026-12-28"]);
  expect(program).toEqual(KEPT.program);
});

test.each([
  ["the Monday after", [2027, 4, 5], ["2026-12-28", "2027-04-05"]],
  ["a Friday", [2027, 4, 9], ["2026-12-28", "2027-04-09", "2027-04-12"]],
] as const)("the race gone by, %s: it can start again", async (_, [y, m, d], days) => {
  onDay(y, m, d);
  const { offered, program } = await savedAgain(KEPT, days[1]);
  expect(offered).toEqual(days);
  expect(program).toEqual({ ...KEPT.program, starts_on: days[1] });
});

test("a first day that is no longer enough: the day shown is the day saved", async () => {
  // 20 weeks to Sunday 16 May; from Monday 11 January 18 are left, enough
  // from 8 km but not from 5.5.
  onDay(2027, 1, 8);
  const program = KEPT.program as GymProgram;
  const plan = {
    ...KEPT,
    program: {
      ...program,
      weeks: 20,
      target: { ...program.target!, on: "2027-05-16" },
    },
  };
  const onSave = jest.fn();
  await render(
    <GymPlanWizard plan={plan} startAt="plan" onSave={onSave} onClose={() => {}} />,
  );
  await press("wizard-next");
  await press("wizard-next");
  await press("wizard-start-2027-01-11");
  expect(screen.getByTestId("wizard-start-2027-01-11")).toBeChecked();
  await press("wizard-back");
  await press("wizard-back");
  await press("wizard-tab-2");
  for (let i = 0; i < 5; i += 1) {
    await press("run-less");
  }
  await press("wizard-next");
  await press("wizard-next");
  expect(screen.queryByTestId("wizard-start-2027-01-11")).toBeNull();
  expect(screen.getByTestId("wizard-start-2026-12-28")).toBeChecked();
  await press("wizard-next");
  expect(onSave.mock.calls[0][0].program).toMatchObject({
    starts_on: "2026-12-28",
    weeks: 20,
  });
});

test("«Weeks» of a race: neither the mode nor how many; a week by hand still", async () => {
  onDay(2026, 12, 25);
  const onSave = jest.fn();
  await render(
    <GymPlanWizard plan={KEPT} startAt="weeks" onSave={onSave} onClose={() => {}} />,
  );
  expect(screen.getByText(/^Toward 21[.,]1 km$/)).toBeOnTheScreen();
  expect(
    screen.getByText(/^14 weeks\. .* the last day is the race\.$/),
  ).toBeOnTheScreen();
  expect(screen.queryByText("How do the weeks change?")).toBeNull();
  expect(screen.queryAllByTestId(/^wizard-mode-/)).toHaveLength(0);
  expect(screen.queryAllByTestId(/^wizard-weeks-/)).toHaveLength(0);

  // The third week's long run, a step more by hand.
  await press("wizard-week-3");
  await press("wizard-tab-2");
  await press("run-more");
  await press("wizard-next");
  await press("wizard-next");
  await press("wizard-next");
  const { program } = onSave.mock.calls[0][0] as WizardDraft;
  expect(program).toMatchObject({ weeks: 14, target: KEPT.program?.target });
  expect(program.custom.map((one) => one.week)).toEqual([3]);
  expect(program.sessions).toEqual(KEPT.program?.sessions);
});

test("«Weeks» of a plan without a target: the mode and how many, as before", async () => {
  onDay(2026, 12, 25);
  const { target: _target, ...cycle } = KEPT.program as GymProgram;
  const plan = { ...KEPT, program: { ...cycle, weeks: 8 } };
  await render(
    <GymPlanWizard plan={plan} startAt="weeks" onSave={() => {}} onClose={() => {}} />,
  );
  expect(screen.getByText("How do the weeks change?")).toBeOnTheScreen();
  expect(screen.getAllByTestId(/^wizard-mode-/)).toHaveLength(4);
  await press("wizard-weeks-4");
  expect(screen.getByTestId("wizard-weeks-4")).toBeChecked();
});
