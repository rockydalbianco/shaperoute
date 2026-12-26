import type { DayEnergy } from "../activityEnergy";
import type { NutritionSettings } from "../nutritionStore";
import { targetOn } from "./dayTarget";

// The target a day counts (TASK-647, kept by TASK-694): one number for every
// day, or the one «On training days» on a training day.

const mockSwitch = { on: true };
jest.mock("../trainingTargetOn", () => ({
  get TRAINING_TARGET_ON() {
    return mockSwitch.on;
  },
}));

afterEach(() => {
  mockSwitch.on = true;
});

const DAY = "2026-12-18";

function settings(fields: Partial<NutritionSettings>): NutritionSettings {
  return {
    target: null,
    trainingTarget: null,
    dayKinds: {},
    ...fields,
  } as NutritionSettings;
}

/** A day with these sports in it. */
function energy(...sports: string[]): DayEnergy {
  return {
    activities: sports.map((activity) => ({ activity: { activity } })),
    others: [],
  } as unknown as DayEnergy;
}

test("without a target there is none, and no kind of day to say", () => {
  expect(targetOn(DAY, energy("running"), settings({}))).toEqual({
    kcal: null,
    kind: null,
    byRule: "training",
  });
});

test("one number counts for every day", () => {
  const one = settings({ target: 2100 });
  expect(targetOn(DAY, energy("running"), one)).toMatchObject({
    kcal: 2100,
    kind: null,
  });
  expect(targetOn(DAY, energy(), one)).toMatchObject({ kcal: 2100, kind: null });
});

test("with a second number the day's kind decides, and the user's tap wins", () => {
  const two = settings({ target: 2100, trainingTarget: 2500 });
  expect(targetOn(DAY, energy("running"), two)).toEqual({
    kcal: 2500,
    kind: "training",
    byRule: "training",
  });
  expect(targetOn(DAY, energy("walking"), two)).toEqual({
    kcal: 2100,
    kind: "rest",
    byRule: "rest",
  });
  const marked = { ...two, dayKinds: { [DAY]: "rest" as const } };
  expect(targetOn(DAY, energy("running"), marked)).toEqual({
    kcal: 2100,
    kind: "rest",
    byRule: "training",
  });
});

test("with the second number switched off, the first counts every day", () => {
  mockSwitch.on = false;
  const two = settings({ target: 2100, trainingTarget: 2500 });
  expect(targetOn(DAY, energy("running"), two)).toMatchObject({
    kcal: 2100,
    kind: null,
  });
});
