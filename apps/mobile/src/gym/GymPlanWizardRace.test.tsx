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

test("the race gone by: only the first day it has", async () => {
  onDay(2027, 4, 9);
  const { offered, program } = await savedAgain(KEPT);
  expect(offered).toEqual(["2026-12-28"]);
  expect(program).toEqual(KEPT.program);
});
