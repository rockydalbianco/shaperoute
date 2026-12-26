import { food, PASTA, plate, TODAY, YESTERDAY } from "../day/day.testing";
import { addDays, type LocalDay } from "../localDay";
import { type DayMeals, MEALS, NO_MEALS } from "../plan";
import { RECENT_DAYS, recentPortions } from "../recentPortions";
import { rowKey } from "./addedNow";
import { lastPortions } from "./lastPortions";

// The grams «+» writes in the new «Add food» (TASK-694 part A2, rule 11).

const APPLE = "usda-171688";
const BREAD = "usda-172688";
const RICE = "usda-168878";

function diary(days: { [day: LocalDay]: Partial<DayMeals> }) {
  return (day: LocalDay): DayMeals => ({ ...NO_MEALS, ...days[day] });
}

test("a food never written is not there", () => {
  expect(lastPortions(diary({}), TODAY, "lunch").size).toBe(0);
});

test("the grams are those of the last time at the meal, before any other", () => {
  const mealsOn = diary({
    [TODAY]: { breakfast: [food(APPLE, 90)] },
    [YESTERDAY]: {
      lunch: [food(PASTA, 180), food(APPLE, 150)],
      snacks: [food(APPLE, 200)],
    },
    "2026-12-15": { lunch: [food(PASTA, 100)] },
  });
  const lunch = lastPortions(mealsOn, TODAY, "lunch");
  expect(lunch.get(PASTA)?.grams).toBe(180);
  expect(lunch.get(APPLE)?.grams).toBe(150);
  // Never at dinner: the latest of the other meals.
  expect(lastPortions(mealsOn, TODAY, "dinner").get(APPLE)?.grams).toBe(90);
});

test("the last of two in the same meal", () => {
  const mealsOn = diary({ [TODAY]: { lunch: [food(PASTA, 180), food(PASTA, 40)] } });
  expect(lastPortions(mealsOn, TODAY, "lunch").get(PASTA)?.grams).toBe(40);
});

test("it looks as far back as «Recent», and at no day after the open one", () => {
  const first = addDays(TODAY, -(RECENT_DAYS - 1));
  const mealsOn = diary({
    [addDays(first, -1)]: { lunch: [food(PASTA, 180)] },
    [first]: { lunch: [food(APPLE, 150)] },
    [TODAY]: { lunch: [food(BREAD, 60)] },
  });
  const today = lastPortions(mealsOn, TODAY, "lunch");
  expect([...today.keys()].sort()).toEqual([APPLE, BREAD].sort());
  expect(lastPortions(mealsOn, YESTERDAY, "lunch").has(BREAD)).toBe(false);
});

test("it has the plates with no name, each with its numbers", () => {
  const mealsOn = diary({ [TODAY]: { lunch: [plate("", 300), plate("", 450)] } });
  const last = lastPortions(mealsOn, TODAY, "lunch");
  expect(last.size).toBe(2);
  expect(last.get(rowKey(plate("", 450).food))?.food.kcalPer100g).toBe(450);
});

test("the grams of a food are the same as in «Recent», in every meal", () => {
  const mealsOn = diary({
    [TODAY]: { breakfast: [food(APPLE, 90)], snacks: [food(BREAD, 30)] },
    [YESTERDAY]: {
      breakfast: [food(BREAD, 60)],
      lunch: [food(PASTA, 180), food(APPLE, 150)],
      dinner: [food(RICE, 120), plate("Pizza out", 900)],
    },
    "2026-12-15": { dinner: [food(PASTA, 100)], snacks: [food(APPLE, 200)] },
  });
  for (const meal of MEALS) {
    const recent = recentPortions(mealsOn, TODAY, meal, []);
    const last = lastPortions(mealsOn, TODAY, meal);
    // The same foods in the same order, with the same grams.
    expect([...last.values()]).toEqual(recent);
  }
});
