import { HEALTH_ENERGY_ON } from "../health/energyModules";
import { diaryWithDay, NO_DIARY } from "./diary";
import { NO_EDITS, withActivityKcal, withRest } from "./energyEdits";
import type { Food } from "./foods";
import {
  diaryFile,
  loadDiaryMonth,
  loadOwnFoods,
  loadOwnRecipes,
  loadPlan,
  loadSettings,
  NO_SETTINGS,
  OWN_FOODS_FILE,
  PLAN_FILE,
  RECIPES_FILE,
  saveDiaryMonth,
  saveOwnFoods,
  saveOwnRecipes,
  savePlan,
  saveSettings,
  SETTINGS_FILE,
  settingsFrom,
} from "./nutritionStore";
import { addOwnFood, NO_OWN_FOODS, removeOwnFood } from "./ownFoods";
import { muwVersion, NO_OWN_RECIPES, withOwnRecipe } from "./ownRecipes";
import { NO_MEALS, NO_PLAN, planWithDay, withPortion } from "./plan";
import { recipeOf } from "./recipes";

// The phone's documents folder, in memory, as in body/bodyProfile.test.ts.

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const state = { failing: false };
  // A write that fails after the file was emptied: the app closed by iOS
  // in between, or the phone full (TASK-566).
  const failingWrites = new Set<string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      if (state.failing) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, "");
    }
    write(text: string): void {
      if (failingWrites.has(this.uri)) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return {
    File,
    Paths: { document: { uri: "file:///documents/" } },
    files,
    state,
    failingWrites,
  };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  state: { failing: boolean };
  failingWrites: Set<string>;
}>("expo-file-system");

function uri(name: string): string {
  return `file:///documents/${name}`;
}

afterEach(() => {
  disk.files.clear();
  disk.state.failing = false;
  disk.failingWrites.clear();
});

const OATS: Food = {
  key: "usda-1",
  name: "Oats",
  kcalPer100g: 379,
  proteinPer100g: 13.2,
  carbsPer100g: 67.7,
  fatPer100g: 6.5,
  source: "table",
};
const BREAKFAST = withPortion(NO_MEALS, "breakfast", { food: OATS, grams: 60 });

test("reading from Apple Health waits for the native build", () => {
  expect(HEALTH_ENERGY_ON).toBe(false);
});

test("with nothing kept, everything is as new", () => {
  expect(loadOwnFoods()).toEqual(NO_OWN_FOODS);
  expect(loadPlan()).toEqual(NO_PLAN);
  expect(loadSettings()).toEqual(NO_SETTINGS);
  expect(loadDiaryMonth("2026-11")).toEqual(NO_DIARY);
});

test("the user's foods are read back at the next opening", () => {
  const added = addOwnFood(NO_OWN_FOODS, { name: "Granola", kcalPer100g: 450 });
  expect(saveOwnFoods(added!.own)).toBe(true);
  expect(loadOwnFoods()).toEqual(added!.own);
});

test("the counter of the keys is kept with no food left", () => {
  const added = addOwnFood(NO_OWN_FOODS, { name: "Granola", kcalPer100g: 450 });
  saveOwnFoods(removeOwnFood(added!.own, "own-1"));
  expect(disk.files.has(uri(OWN_FOODS_FILE))).toBe(true);
  expect(loadOwnFoods()).toEqual({ next: 2, foods: [] });
});

test("the plan is read back, and an empty plan removes its file", () => {
  const plan = planWithDay(NO_PLAN, "mon", BREAKFAST);
  expect(savePlan(plan)).toBe(true);
  expect(loadPlan()).toEqual(plan);
  savePlan(NO_PLAN);
  expect(disk.files.has(uri(PLAN_FILE))).toBe(false);
  expect(loadPlan()).toEqual(NO_PLAN);
});

test("the notice read, the target and the corrections are read back", () => {
  const settings = {
    noticeSeen: true,
    target: 1850,
    targetFromEstimate: true,
    trainingTarget: 2300,
    dayKinds: { "2026-12-21": "training" as const, "2026-12-22": "rest" as const },
    edits: withActivityKcal(withRest(NO_EDITS, 1540), "run-1", 520),
    invite: { seen: 2, off: true },
    purpose: "lose" as const,
  };
  expect(saveSettings(settings)).toBe(true);
  expect(disk.files.has(uri(SETTINGS_FILE))).toBe(true);
  expect(loadSettings()).toEqual(settings);
});

test("settings that do not read are as new: the notice is shown again", () => {
  expect(settingsFrom({ noticeSeen: "yes", target: -1, edits: 3 })).toEqual(
    NO_SETTINGS,
  );
  disk.files.set(uri(SETTINGS_FILE), "{not json");
  expect(loadSettings()).toEqual(NO_SETTINGS);
});

test("the diary is kept a month to a file", () => {
  const diary = diaryWithDay(
    diaryWithDay(NO_DIARY, "2026-11-30", BREAKFAST),
    "2026-12-01",
    BREAKFAST,
  );
  expect(saveDiaryMonth("2026-11", diary)).toBe(true);
  expect(saveDiaryMonth("2026-12", diary)).toBe(true);
  // Each beside the copy it is written through (TASK-566).
  expect([...disk.files.keys()].sort()).toEqual([
    uri(diaryFile("2026-11")),
    `${uri(diaryFile("2026-11"))}.copy`,
    uri(diaryFile("2026-12")),
    `${uri(diaryFile("2026-12"))}.copy`,
  ]);
  expect(loadDiaryMonth("2026-11")).toEqual({ "2026-11-30": BREAKFAST });
  expect(loadDiaryMonth("2026-12")).toEqual({ "2026-12-01": BREAKFAST });
});

test("a month with no day written removes its file", () => {
  saveDiaryMonth("2026-11", diaryWithDay(NO_DIARY, "2026-11-23", BREAKFAST));
  saveDiaryMonth("2026-11", NO_DIARY);
  expect(disk.files.size).toBe(0);
});

test("a month that is not a month is neither read nor written", () => {
  expect(saveDiaryMonth("2026-13", NO_DIARY)).toBe(false);
  expect(saveDiaryMonth("../body", NO_DIARY)).toBe(false);
  expect(loadDiaryMonth("november")).toEqual(NO_DIARY);
  expect(disk.files.size).toBe(0);
});

test("a phone that refuses to keep a file says so", () => {
  disk.state.failing = true;
  expect(savePlan(planWithDay(NO_PLAN, "mon", BREAKFAST))).toBe(false);
  expect(saveSettings({ ...NO_SETTINGS, noticeSeen: true })).toBe(false);
  expect(loadPlan()).toEqual(NO_PLAN);
});

test("nothing of «Nutrition» is kept outside its own files", () => {
  saveOwnFoods(addOwnFood(NO_OWN_FOODS, { name: "Granola", kcalPer100g: 450 })!.own);
  savePlan(planWithDay(NO_PLAN, "mon", BREAKFAST));
  saveSettings({ ...NO_SETTINGS, noticeSeen: true });
  saveDiaryMonth("2026-11", diaryWithDay(NO_DIARY, "2026-11-23", BREAKFAST));
  for (const name of disk.files.keys()) {
    expect(name).toMatch(/^file:\/\/\/documents\/nutrition-/);
  }
  // Four files, each with its copy (TASK-566).
  expect(disk.files.size).toBe(8);
});

test("an invitation's count that does not read is as new", () => {
  expect(settingsFrom({ invite: { seen: -3, off: "yes" } }).invite).toEqual({
    seen: 0,
    off: false,
  });
  expect(settingsFrom({ invite: { seen: 1.5 } }).invite.seen).toBe(0);
  expect(settingsFrom({ invite: 7 }).invite).toEqual({ seen: 0, off: false });
  // Settings kept before the invitation existed.
  expect(settingsFrom({ noticeSeen: true }).invite).toEqual({ seen: 0, off: false });
});

test("a target from before K1 reads as the user's own number", () => {
  expect(settingsFrom({ noticeSeen: true, target: 1850 }).targetFromEstimate).toBe(
    false,
  );
  expect(
    settingsFrom({ target: 1850, targetFromEstimate: "yes" }).targetFromEstimate,
  ).toBe(false);
  // No target, nothing taken from the estimate.
  expect(settingsFrom({ targetFromEstimate: true }).targetFromEstimate).toBe(false);
});

test("a file from before TASK-647 has no number for training days and no day marked", () => {
  const settings = settingsFrom({ noticeSeen: true, target: 1850 });
  expect(settings.trainingTarget).toBeNull();
  expect(settings.dayKinds).toEqual({});
});

test("the number for training days reads as a target, and only with a target", () => {
  expect(settingsFrom({ target: 2000, trainingTarget: 2400.4 }).trainingTarget).toBe(
    2400,
  );
  expect(settingsFrom({ target: 2000, trainingTarget: 0 }).trainingTarget).toBeNull();
  expect(
    settingsFrom({ target: 2000, trainingTarget: "2400" }).trainingTarget,
  ).toBeNull();
  expect(settingsFrom({ trainingTarget: 2400 }).trainingTarget).toBeNull();
});

test("a day marked that does not read is left out", () => {
  expect(
    settingsFrom({ dayKinds: { "2026-12-22": "training", "2026-12-21": "gym" } })
      .dayKinds,
  ).toEqual({ "2026-12-22": "training" });
  expect(settingsFrom({ dayKinds: "training" }).dayKinds).toEqual({});
});

test("a purpose that does not read is none", () => {
  expect(settingsFrom({ purpose: "gain" }).purpose).toBe("gain");
  expect(settingsFrom({ purpose: "win" }).purpose).toBeNull();
  expect(settingsFrom({}).purpose).toBeNull();
});

test("a recipe the user changed is read back, and none changed removes the file", () => {
  expect(loadOwnRecipes()).toEqual(NO_OWN_RECIPES);
  const pasta = recipeOf("pasta-tomato")!;
  const muw = muwVersion(pasta);
  const own = withOwnRecipe(NO_OWN_RECIPES, pasta.id, { ...muw, servings: 3 });
  expect(saveOwnRecipes(own)).toBe(true);
  expect(disk.files.has(uri(RECIPES_FILE))).toBe(true);
  expect(RECIPES_FILE).toMatch(/^nutrition-/);
  expect(loadOwnRecipes()).toEqual(own);
  saveOwnRecipes(NO_OWN_RECIPES);
  expect(disk.files.has(uri(RECIPES_FILE))).toBe(false);
});

test("recipes that do not read are none", () => {
  disk.files.set(uri(RECIPES_FILE), "{not json");
  expect(loadOwnRecipes()).toEqual(NO_OWN_RECIPES);
});

// TASK-566: each file is written through a copy beside it.

test("a diary save cut short after the month's file was emptied loses no meal", () => {
  const first = diaryWithDay(NO_DIARY, "2026-11-23", BREAKFAST);
  expect(saveDiaryMonth("2026-11", first)).toBe(true);
  disk.failingWrites.add(uri(diaryFile("2026-11")));
  const both = diaryWithDay(first, "2026-11-24", BREAKFAST);
  expect(saveDiaryMonth("2026-11", both)).toBe(false);
  expect(disk.files.get(uri(diaryFile("2026-11")))).toBe("");
  expect(loadDiaryMonth("2026-11")).toEqual(both);
});

test("the user's foods survive a save cut short, the counter of the keys too", () => {
  const added = addOwnFood(NO_OWN_FOODS, { name: "Granola", kcalPer100g: 450 })!.own;
  expect(saveOwnFoods(added)).toBe(true);
  disk.failingWrites.add(uri(OWN_FOODS_FILE));
  const more = addOwnFood(added, { name: "Hummus", kcalPer100g: 170 })!.own;
  expect(saveOwnFoods(more)).toBe(false);
  expect(loadOwnFoods()).toEqual(more);
});

test("a copy that could not be written leaves the plan of before", () => {
  const plan = planWithDay(NO_PLAN, "mon", BREAKFAST);
  expect(savePlan(plan)).toBe(true);
  disk.failingWrites.add(`${uri(PLAN_FILE)}.copy`);
  expect(savePlan(planWithDay(plan, "tue", BREAKFAST))).toBe(false);
  expect(loadPlan()).toEqual(plan);
});

test("a month with no day written removes its file and its copy", () => {
  saveDiaryMonth("2026-11", diaryWithDay(NO_DIARY, "2026-11-23", BREAKFAST));
  expect(disk.files.has(`${uri(diaryFile("2026-11"))}.copy`)).toBe(true);
  expect(saveDiaryMonth("2026-11", NO_DIARY)).toBe(true);
  expect(disk.files.size).toBe(0);
});

test("files kept before the copy existed are read as they are", () => {
  const diary = diaryWithDay(NO_DIARY, "2026-11-23", BREAKFAST);
  const settings = { ...NO_SETTINGS, noticeSeen: true, target: 2100 };
  disk.files.set(uri(diaryFile("2026-11")), JSON.stringify(diary));
  disk.files.set(uri(SETTINGS_FILE), JSON.stringify(settings));
  expect(loadDiaryMonth("2026-11")).toEqual(diary);
  expect(loadSettings()).toEqual(settings);
});
