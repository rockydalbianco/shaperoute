import type { Food } from "./foods";
import type { LocalDay } from "./localDay";
import { type DayMeals, NO_MEALS, type Portion, withPortion } from "./plan";
import { RECENT_DAYS, RECENT_LIMIT, recentPortions } from "./recentPortions";

function food(
  key: string,
  kcalPer100g: number,
  source: Food["source"] = "table",
): Food {
  return {
    key,
    name: key,
    kcalPer100g,
    proteinPer100g: null,
    carbsPer100g: null,
    fatPer100g: null,
    source,
  };
}

const OATS = food("usda-1", 379);
const BANANA = food("usda-2", 89);
const PASTA = food("usda-3", 371);
const YOGURT = food("usda-4", 61);

const TODAY = "2026-12-16";
const YESTERDAY = "2026-12-15";

function diary(days: { [day: LocalDay]: DayMeals }): (day: LocalDay) => DayMeals {
  return (day) => days[day] ?? NO_MEALS;
}

function keysOf(portions: readonly Portion[]): string[] {
  return portions.map((portion) => portion.food.key);
}

test("an empty diary has no recent food", () => {
  expect(recentPortions(diary({}), TODAY, "breakfast", [])).toEqual([]);
});

test("the foods of the same meal come first, then the others", () => {
  const yesterday = withPortion(
    withPortion(NO_MEALS, "breakfast", { food: OATS, grams: 60 }),
    "dinner",
    { food: PASTA, grams: 90 },
  );
  const twoDaysAgo = withPortion(NO_MEALS, "breakfast", { food: YOGURT, grams: 125 });
  const recent = recentPortions(
    diary({ [YESTERDAY]: yesterday, "2026-12-14": twoDaysAgo }),
    TODAY,
    "breakfast",
    [],
  );
  expect(keysOf(recent)).toEqual(["usda-1", "usda-4", "usda-3"]);
});

test("each food comes once, with the grams of the last time in that meal", () => {
  const yesterday = withPortion(NO_MEALS, "breakfast", { food: BANANA, grams: 120 });
  const before = withPortion(NO_MEALS, "breakfast", { food: BANANA, grams: 200 });
  const recent = recentPortions(
    diary({ [YESTERDAY]: yesterday, "2026-12-10": before }),
    TODAY,
    "breakfast",
    [],
  );
  expect(recent).toEqual([{ food: BANANA, grams: 120 }]);
});

test("in a meal, the last food added is the most recent", () => {
  const meals = withPortion(
    withPortion(NO_MEALS, "lunch", { food: PASTA, grams: 90 }),
    "lunch",
    { food: BANANA, grams: 100 },
  );
  const recent = recentPortions(diary({ [YESTERDAY]: meals }), TODAY, "lunch", []);
  expect(keysOf(recent)).toEqual(["usda-2", "usda-3"]);
});

test("among the other meals, later in the day is more recent", () => {
  const meals = withPortion(
    withPortion(NO_MEALS, "lunch", { food: PASTA, grams: 90 }),
    "snacks",
    { food: BANANA, grams: 100 },
  );
  const recent = recentPortions(diary({ [YESTERDAY]: meals }), TODAY, "breakfast", []);
  expect(keysOf(recent)).toEqual(["usda-2", "usda-3"]);
});

test("the open day counts, and so do the days before it up to 30", () => {
  const last = "2026-11-17"; // the 30th day counted back from today
  expect(RECENT_DAYS).toBe(30);
  const recent = recentPortions(
    diary({
      [TODAY]: withPortion(NO_MEALS, "breakfast", { food: OATS, grams: 60 }),
      [last]: withPortion(NO_MEALS, "breakfast", { food: BANANA, grams: 100 }),
      "2026-11-16": withPortion(NO_MEALS, "breakfast", { food: PASTA, grams: 90 }),
    }),
    TODAY,
    "breakfast",
    [],
  );
  expect(keysOf(recent)).toEqual(["usda-1", "usda-2"]);
});

test("a day after the open one is not read", () => {
  const recent = recentPortions(
    diary({ [TODAY]: withPortion(NO_MEALS, "breakfast", { food: OATS, grams: 60 }) }),
    YESTERDAY,
    "breakfast",
    [],
  );
  expect(recent).toEqual([]);
});

test("no more than the limit", () => {
  let meals = NO_MEALS;
  for (let index = 0; index < RECENT_LIMIT + 5; index += 1) {
    meals = withPortion(meals, "snacks", {
      food: food(`usda-${100 + index}`, 50),
      grams: 10,
    });
  }
  const recent = recentPortions(diary({ [YESTERDAY]: meals }), TODAY, "snacks", []);
  expect(recent).toHaveLength(RECENT_LIMIT);
  expect(recent[0].food.key).toBe("usda-114");
});

test("an own food comes with its numbers of now, and not at all once removed", () => {
  const before = food("own-1", 100, "own");
  const now = { ...before, kcalPer100g: 120 };
  const gone = food("own-2", 300, "own");
  const meals = withPortion(
    withPortion(NO_MEALS, "breakfast", { food: before, grams: 50 }),
    "breakfast",
    { food: gone, grams: 30 },
  );
  const recent = recentPortions(diary({ [YESTERDAY]: meals }), TODAY, "breakfast", [
    now,
  ]);
  expect(recent).toEqual([{ food: now, grams: 50 }]);
});

test("a «Quick add» is recent only with a name, the last one of that name (TASK-629)", () => {
  const quick = (name: string, kcal: number): Portion => ({
    food: { ...food(`quick:${name.toLowerCase()}`, kcal, "quick"), name },
    grams: 100,
  });
  const days = diary({
    [YESTERDAY]: withPortion(
      withPortion(NO_MEALS, "lunch", quick("Pizza", 800)),
      "lunch",
      quick("", 300),
    ),
    [TODAY]: withPortion(NO_MEALS, "lunch", quick("pizza", 900)),
  });
  expect(recentPortions(days, TODAY, "lunch", [])).toEqual([quick("pizza", 900)]);
});
