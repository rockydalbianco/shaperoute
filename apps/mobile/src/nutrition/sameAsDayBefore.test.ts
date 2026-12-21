import type { Food } from "./foods";
import { NO_MEALS, withPortion } from "./plan";
import { canCopyDayBefore, withMealOfDayBefore } from "./sameAsDayBefore";

function food(key: string, kcalPer100g: number): Food {
  return {
    key,
    name: key,
    kcalPer100g,
    proteinPer100g: null,
    carbsPer100g: null,
    fatPer100g: null,
    source: "table",
  };
}

const OATS = food("usda-1", 379);
const BANANA = food("usda-2", 89);

const BEFORE = withPortion(
  withPortion(NO_MEALS, "breakfast", { food: OATS, grams: 60 }),
  "breakfast",
  { food: BANANA, grams: 120 },
);

test("an empty meal takes the same meal of the day before, in its order", () => {
  expect(canCopyDayBefore(NO_MEALS, BEFORE, "breakfast")).toBe(true);
  const meals = withMealOfDayBefore(NO_MEALS, BEFORE, "breakfast");
  expect(meals.breakfast).toEqual([
    { food: OATS, grams: 60 },
    { food: BANANA, grams: 120 },
  ]);
  expect(meals.lunch).toEqual([]);
});

test("a meal with something in it is never written over", () => {
  const today = withPortion(NO_MEALS, "breakfast", { food: BANANA, grams: 80 });
  expect(canCopyDayBefore(today, BEFORE, "breakfast")).toBe(false);
  expect(withMealOfDayBefore(today, BEFORE, "breakfast")).toBe(today);
});

test("a second touch adds nothing twice", () => {
  const once = withMealOfDayBefore(NO_MEALS, BEFORE, "breakfast");
  expect(withMealOfDayBefore(once, BEFORE, "breakfast")).toBe(once);
});

test("nothing to copy when the meal of the day before is empty", () => {
  expect(canCopyDayBefore(NO_MEALS, BEFORE, "lunch")).toBe(false);
  expect(withMealOfDayBefore(NO_MEALS, BEFORE, "lunch")).toBe(NO_MEALS);
});

test("only that meal is copied", () => {
  const before = withPortion(BEFORE, "dinner", { food: OATS, grams: 40 });
  const meals = withMealOfDayBefore(NO_MEALS, before, "breakfast");
  expect(meals.dinner).toEqual([]);
});
