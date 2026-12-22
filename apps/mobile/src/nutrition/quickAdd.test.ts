import { foodFrom, QUICK_GRAMS, QUICK_KCAL } from "./foods";
import { macrosOf, intakeOf } from "./intake";
import { NO_MEALS, withPortion } from "./plan";
import {
  isNamelessQuick,
  isQuick,
  QUICK_PORTION_GRAMS,
  quickFieldsOf,
  quickKey,
  quickPortion,
  withPortionAt,
} from "./quickAdd";
import { QUICK_ADD_ON } from "./quickAddOn";

const EMPTY = { name: "", kcal: null, proteinG: null, carbsG: null, fatG: null };

test("«Quick add» is on in the app", () => {
  expect(QUICK_ADD_ON).toBe(true);
});

test("a «Quick add» is its calories, a portion of 100 g that holds them", () => {
  const portion = quickPortion({ ...EMPTY, name: "  Pizza   out ", kcal: 850 });
  expect(portion).toEqual({
    food: {
      key: "quick:pizza out",
      name: "Pizza out",
      kcalPer100g: 850,
      proteinPer100g: null,
      carbsPer100g: null,
      fatPer100g: null,
      source: "quick",
    },
    grams: QUICK_PORTION_GRAMS,
  });
  expect(intakeOf(withPortion(NO_MEALS, "dinner", portion!))?.kcal).toBe(850);
});

test("without the calories, or with a number it does not hold, there is none", () => {
  expect(quickPortion(EMPTY)).toBeNull();
  expect(quickPortion({ ...EMPTY, kcal: 0 })).toBeNull();
  expect(quickPortion({ ...EMPTY, kcal: QUICK_KCAL.max + 1 })).toBeNull();
  expect(
    quickPortion({ ...EMPTY, kcal: 500, proteinG: QUICK_GRAMS.max + 1 }),
  ).toBeNull();
  expect(quickPortion({ ...EMPTY, kcal: 500, name: "x".repeat(61) })).toBeNull();
  expect(quickPortion({ ...EMPTY, kcal: QUICK_KCAL.max })).not.toBeNull();
});

test("numbers are kept whole", () => {
  const portion = quickPortion({
    ...EMPTY,
    kcal: 849.6,
    proteinG: 30.4,
    carbsG: 0,
    fatG: 9.5,
  });
  expect(portion?.food).toMatchObject({
    kcalPer100g: 850,
    proteinPer100g: 30,
    carbsPer100g: 0,
    fatPer100g: 10,
  });
});

test("with no name it is a «Quick add» with no name, and one key for all of them", () => {
  const portion = quickPortion({ ...EMPTY, kcal: 300 });
  expect(portion?.food.name).toBe("");
  expect(portion?.food.key).toBe("quick:");
  expect(isNamelessQuick(portion!.food)).toBe(true);
  expect(quickKey("Pizza Out")).toBe(quickKey("pizza out"));
});

test("protein, carbs and fat count only when all three are written", () => {
  const some = quickPortion({ ...EMPTY, kcal: 600, proteinG: 30 })!;
  expect(macrosOf(withPortion(NO_MEALS, "lunch", some))).toBeNull();
  const all = quickPortion({
    ...EMPTY,
    kcal: 600,
    proteinG: 30,
    carbsG: 70,
    fatG: 20,
  })!;
  expect(macrosOf(withPortion(NO_MEALS, "lunch", all))).toEqual({
    proteinG: 30,
    carbsG: 70,
    fatG: 20,
    complete: true,
  });
});

test("a «Quick add» kept on the phone reads back as it was", () => {
  const written = quickPortion({
    ...EMPTY,
    kcal: 600,
    proteinG: 30,
    carbsG: 70,
    fatG: 20,
  })!;
  expect(foodFrom(JSON.parse(JSON.stringify(written.food)))).toEqual(written.food);
  const nameless = quickPortion({ ...EMPTY, kcal: 300 })!;
  expect(foodFrom(JSON.parse(JSON.stringify(nameless.food)))).toEqual(nameless.food);
  expect(isQuick(written.food)).toBe(true);
  expect(quickFieldsOf(written.food)).toEqual({
    name: "",
    kcal: 600,
    proteinG: 30,
    carbsG: 70,
    fatG: 20,
  });
});

test("a «Quick add» changed takes the place of the one touched", () => {
  const first = quickPortion({ ...EMPTY, kcal: 300 })!;
  const changed = quickPortion({ ...EMPTY, name: "Pizza", kcal: 900 })!;
  const meals = withPortion(withPortion(NO_MEALS, "lunch", first), "lunch", first);
  expect(withPortionAt(meals, "lunch", 1, changed).lunch).toEqual([first, changed]);
  // No portion there: nothing changes.
  expect(withPortionAt(meals, "lunch", 5, changed)).toBe(meals);
});
