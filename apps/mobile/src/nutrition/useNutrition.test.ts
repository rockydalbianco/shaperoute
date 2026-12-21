import { act, renderHook } from "@testing-library/react-native";

import type { Food } from "./foods";
import {
  diaryFile,
  loadDiaryMonth,
  loadOwnFoods,
  loadOwnRecipes,
  loadPlan,
  loadSettings,
  savePlan,
} from "./nutritionStore";
import { muwVersion, NO_OWN_RECIPES } from "./ownRecipes";
import { NO_MEALS, NO_PLAN, planWithDay, withPortion } from "./plan";
import { oneServing } from "./recipeMath";
import { recipeOf } from "./recipes";
import {
  addFood,
  addRecipeToDay,
  addRecipeToPlan,
  canWriteMealAsDayBefore,
  changeFood,
  copyPlanDay,
  forgetNutrition,
  mealsOn,
  recentFor,
  removeFood,
  resetRecipe,
  seeNotice,
  useNutrition,
  writeActivityKcal,
  writeDay,
  writeDayAsPlanned,
  writeMealAsDayBefore,
  writePlanDay,
  writeRecipe,
  writeRest,
  writeTarget,
} from "./useNutrition";

// The phone's documents folder, in memory, as in nutritionStore.test.ts.

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const state = { reads: 0 };
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      state.reads += 1;
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files, state };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  state: { reads: number };
}>("expo-file-system");

afterEach(() => {
  disk.files.clear();
  disk.state.reads = 0;
  forgetNutrition();
});

const OATS: Food = {
  key: "usda-173904",
  name: "Rolled oats",
  kcalPer100g: 379,
  proteinPer100g: 13.2,
  carbsPer100g: 67.7,
  fatPer100g: 6.5,
  source: "table",
};
const BREAKFAST = withPortion(NO_MEALS, "breakfast", { food: OATS, grams: 60 });

test("a day with nothing written has no portion in any meal", () => {
  expect(mealsOn("2026-11-23")).toBe(NO_MEALS);
});

test("a day written is kept on the phone, a month to a file", () => {
  expect(writeDay("2026-11-23", BREAKFAST)).toBe(true);
  expect(mealsOn("2026-11-23")).toEqual(BREAKFAST);
  expect(loadDiaryMonth("2026-11")).toEqual({ "2026-11-23": BREAKFAST });
  expect(disk.files.has(`file:///documents/${diaryFile("2026-11")}`)).toBe(true);
});

test("a day written is read back when the app opens again", () => {
  writeDay("2026-11-23", BREAKFAST);
  forgetNutrition();
  expect(mealsOn("2026-11-23")).toEqual(BREAKFAST);
  expect(mealsOn("2026-11-22")).toBe(NO_MEALS);
});

test("a day emptied goes out of the diary", () => {
  writeDay("2026-11-23", BREAKFAST);
  writeDay("2026-11-23", NO_MEALS);
  expect(mealsOn("2026-11-23")).toBe(NO_MEALS);
  expect(disk.files.size).toBe(0);
});

test("a month is read from the phone once", () => {
  writeDay("2026-11-23", BREAKFAST);
  forgetNutrition();
  disk.state.reads = 0;
  mealsOn("2026-11-23");
  mealsOn("2026-11-24");
  mealsOn("2026-11-01");
  expect(disk.state.reads).toBe(1);
});

test("the notice read is kept", () => {
  expect(seeNotice()).toBe(true);
  expect(loadSettings().noticeSeen).toBe(true);
});

test("the target is the user's number, or none", () => {
  expect(writeTarget(2000)).toBe(true);
  expect(loadSettings().target).toBe(2000);
  // Not a target: nothing changes.
  expect(writeTarget(0)).toBe(false);
  expect(writeTarget(Number.NaN)).toBe(false);
  expect(loadSettings().target).toBe(2000);
  expect(writeTarget(null)).toBe(true);
  expect(loadSettings().target).toBeNull();
});

test("the target remembers whether it is MuW's estimate as taken", () => {
  expect(writeTarget(1900, true)).toBe(true);
  expect(loadSettings()).toMatchObject({ target: 1900, targetFromEstimate: true });
  // A number the user wrote is theirs again.
  writeTarget(2000);
  expect(loadSettings().targetFromEstimate).toBe(false);
  writeTarget(1900, true);
  writeTarget(null, true);
  expect(loadSettings()).toMatchObject({ target: null, targetFromEstimate: false });
});

test("a food of the user's is added, rewritten and removed", () => {
  const granola = addFood({ name: "Granola", kcalPer100g: 450 });
  expect(granola).toMatchObject({ key: "own-1", source: "own" });
  expect(addFood({ name: "", kcalPer100g: 450 })).toBeNull();
  expect(loadOwnFoods().foods).toEqual([granola]);

  expect(changeFood("own-1", { name: "Granola", kcalPer100g: 470 })).toMatchObject({
    key: "own-1",
    kcalPer100g: 470,
  });
  expect(changeFood("own-9", { name: "Granola", kcalPer100g: 470 })).toBeNull();
  expect(loadOwnFoods().foods[0].kcalPer100g).toBe(470);

  removeFood("own-1");
  expect(loadOwnFoods().foods).toEqual([]);
});

test("a food rewritten changes the plan, not the days already written", () => {
  const granola = addFood({ name: "Granola", kcalPer100g: 450 })!;
  const meals = withPortion(NO_MEALS, "breakfast", { food: granola, grams: 50 });
  savePlan(planWithDay(NO_PLAN, "mon", meals));
  forgetNutrition();
  writeDay("2026-11-23", meals);

  changeFood(granola.key, { name: "Granola", kcalPer100g: 470 });

  expect(loadPlan().mon.breakfast[0].food.kcalPer100g).toBe(470);
  expect(mealsOn("2026-11-23").breakfast[0].food.kcalPer100g).toBe(450);
});

test("the page is drawn again when something changes", async () => {
  const { result } = await renderHook(() => useNutrition());
  expect(result.current.settings.noticeSeen).toBe(false);
  expect(result.current.mealsOn("2026-11-23")).toBe(NO_MEALS);

  await act(async () => {
    seeNotice();
    writeDay("2026-11-23", BREAKFAST);
    addFood({ name: "Granola", kcalPer100g: 450 });
  });

  expect(result.current.settings.noticeSeen).toBe(true);
  expect(result.current.mealsOn("2026-11-23")).toEqual(BREAKFAST);
  expect(result.current.ownFoods.foods).toHaveLength(1);
});

test("two pages open at once show the same day", async () => {
  const first = await renderHook(() => useNutrition());
  const second = await renderHook(() => useNutrition());
  await act(async () => {
    writeTarget(1850);
  });
  expect(first.result.current.settings.target).toBe(1850);
  expect(second.result.current.settings.target).toBe(1850);
});

test("a day of the plan is written, and copied over another", () => {
  expect(writePlanDay("mon", BREAKFAST)).toBe(true);
  expect(loadPlan().mon).toEqual(BREAKFAST);
  expect(copyPlanDay("mon", "thu")).toBe(true);
  expect(loadPlan().thu).toEqual(BREAKFAST);
  expect(loadPlan().tue).toEqual(NO_MEALS);
});

test("«Eaten as planned» writes the day from the plan as it is now", () => {
  writePlanDay("mon", BREAKFAST);
  // 2026-11-23 is a Monday.
  expect(writeDayAsPlanned("2026-11-23")).toBe(true);
  expect(mealsOn("2026-11-23")).toEqual(BREAKFAST);
  expect(loadDiaryMonth("2026-11")).toEqual({ "2026-11-23": BREAKFAST });

  // The plan changed afterwards: the day written stays.
  writePlanDay("mon", NO_MEALS);
  expect(mealsOn("2026-11-23")).toEqual(BREAKFAST);
});

test("with nothing planned for that day of the week the diary stays as it is", () => {
  writePlanDay("mon", BREAKFAST);
  writeDayAsPlanned("2026-11-24");
  expect(mealsOn("2026-11-24")).toBe(NO_MEALS);
  expect(loadDiaryMonth("2026-11")).toEqual({});
});

test("the rest written by the user is kept, and taken away with null", () => {
  expect(writeRest(1720)).toBe(true);
  expect(loadSettings().edits.restKcalPerDay).toBe(1720);
  // Not a number the field takes: nothing changes.
  expect(writeRest(0)).toBe(false);
  expect(writeRest(Number.NaN)).toBe(false);
  expect(writeRest(20001)).toBe(false);
  expect(loadSettings().edits.restKcalPerDay).toBe(1720);
  expect(writeRest(null)).toBe(true);
  expect(loadSettings().edits.restKcalPerDay).toBeNull();
});

test("the calories written for an activity are kept by its key", () => {
  expect(writeActivityKcal("run-1", 350)).toBe(true);
  expect(writeActivityKcal("gym-1", 0)).toBe(true);
  expect(loadSettings().edits.activities).toEqual({ "run-1": 350, "gym-1": 0 });
  expect(writeActivityKcal("run-1", -5)).toBe(false);
  expect(loadSettings().edits.activities["run-1"]).toBe(350);
  expect(writeActivityKcal("run-1", null)).toBe(true);
  expect(loadSettings().edits.activities).toEqual({ "gym-1": 0 });
  // The notice and the target are not touched by a correction.
  seeNotice();
  writeTarget(2200);
  writeRest(1800);
  expect(loadSettings()).toMatchObject({ noticeSeen: true, target: 2200 });
});

const PASTA = recipeOf("pasta-tomato")!;

/** MuW's pasta with 40 g less of its first ingredient. */
function lessPasta() {
  const muw = muwVersion(PASTA);
  return {
    ...muw,
    ingredients: muw.ingredients.map((portion, at) =>
      at === 0 ? { ...portion, grams: portion.grams - 40 } : portion,
    ),
  };
}

test("a changed recipe stays on the phone, and «Back to MuW's recipe» forgets it", async () => {
  const { result } = await renderHook(() => useNutrition());
  expect(result.current.ownRecipes).toEqual(NO_OWN_RECIPES);
  await act(async () => {
    expect(writeRecipe(PASTA.id, lessPasta())).toBe(true);
  });
  expect(result.current.ownRecipes[PASTA.id]).toEqual(lessPasta());
  expect(loadOwnRecipes()[PASTA.id]).toEqual(lessPasta());
  await act(async () => {
    forgetNutrition();
  });
  expect(result.current.ownRecipes[PASTA.id]).toEqual(lessPasta());
  await act(async () => {
    expect(resetRecipe(PASTA.id)).toBe(true);
  });
  expect(result.current.ownRecipes).toEqual(NO_OWN_RECIPES);
  expect(loadOwnRecipes()).toEqual(NO_OWN_RECIPES);
});

test("«Add to diary» writes one serving's ingredients after what the meal has", () => {
  writeDay("2026-11-27", BREAKFAST);
  const version = lessPasta();
  expect(addRecipeToDay("2026-11-27", "breakfast", version)).toBe(true);
  const one = oneServing(version.ingredients, version.servings);
  expect(mealsOn("2026-11-27").breakfast).toEqual([...BREAKFAST.breakfast, ...one]);
  expect(loadDiaryMonth("2026-11")["2026-11-27"].breakfast).toHaveLength(
    1 + one.length,
  );
  expect(mealsOn("2026-11-27").lunch).toEqual([]);
});

test("«Add to my plan» writes one serving's ingredients into the day's meal", () => {
  const version = muwVersion(PASTA);
  expect(addRecipeToPlan("wed", "dinner", version)).toBe(true);
  const one = oneServing(version.ingredients, version.servings);
  expect(loadPlan().wed.dinner).toEqual(one);
  expect(loadPlan().tue).toEqual(NO_MEALS);
});

test("«Recent» reads the diary of the month before too, and keeps no file of its own", () => {
  writeDay("2026-11-30", BREAKFAST);
  const files = [...disk.files.keys()];
  forgetNutrition();
  expect(recentFor("2026-12-02", "breakfast")).toEqual([{ food: OATS, grams: 60 }]);
  expect([...disk.files.keys()]).toEqual(files);
});

test("«Same as yesterday» copies the meal once, and is gone after", () => {
  writeDay("2026-12-15", BREAKFAST);
  expect(canWriteMealAsDayBefore("2026-12-16", "breakfast")).toBe(true);
  expect(canWriteMealAsDayBefore("2026-12-16", "lunch")).toBe(false);
  expect(writeMealAsDayBefore("2026-12-16", "breakfast")).toBe(true);
  expect(writeMealAsDayBefore("2026-12-16", "breakfast")).toBe(true);
  expect(mealsOn("2026-12-16")).toEqual(BREAKFAST);
  expect(canWriteMealAsDayBefore("2026-12-16", "breakfast")).toBe(false);
  expect(loadDiaryMonth("2026-12")["2026-12-16"]).toEqual(BREAKFAST);
});

test("«Same as yesterday» over the first day of a month reads the month before", () => {
  writeDay("2026-11-30", BREAKFAST);
  forgetNutrition();
  expect(writeMealAsDayBefore("2026-12-01", "breakfast")).toBe(true);
  expect(mealsOn("2026-12-01")).toEqual(BREAKFAST);
});
