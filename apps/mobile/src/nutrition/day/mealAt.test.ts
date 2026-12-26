import { type DayMeals, NO_MEALS } from "../plan";
import { plate } from "./day.testing";
import { mealAt, mealToAdd } from "./mealAt";

// «Add food» opens on the meal of the hour; on a day before, on the first
// empty meal (TASK-694, rule 7, the user's «Sì, approvo» of 2026-12-25).

const TODAY = "2026-12-18";
const at = (hour: number, minute = 0) => new Date(2026, 11, 18, hour, minute);

const SOMETHING = [plate("Soup", 200)];

test.each([
  [at(0), "breakfast"],
  [at(10, 59), "breakfast"],
  [at(11), "lunch"],
  [at(14, 59), "lunch"],
  [at(15), "snacks"],
  [at(17, 59), "snacks"],
  [at(18), "dinner"],
  [at(23, 59), "dinner"],
])("at %s the meal is %s", (now, meal) => {
  expect(mealAt(now)).toBe(meal);
});

test("today the hour decides, whatever is written already", () => {
  const meals: DayMeals = { ...NO_MEALS, lunch: SOMETHING };
  expect(mealToAdd(TODAY, TODAY, at(12), meals)).toBe("lunch");
});

test("on a day before it is the first empty meal, whatever the hour", () => {
  const before = "2026-12-17";
  expect(mealToAdd(before, TODAY, at(20), NO_MEALS)).toBe("breakfast");
  const written: DayMeals = { ...NO_MEALS, breakfast: SOMETHING, lunch: SOMETHING };
  expect(mealToAdd(before, TODAY, at(9), written)).toBe("dinner");
});

test("on a day before with all four written it is one more of the snacks", () => {
  const full: DayMeals = {
    breakfast: SOMETHING,
    lunch: SOMETHING,
    dinner: SOMETHING,
    snacks: SOMETHING,
  };
  expect(mealToAdd("2026-12-17", TODAY, at(12), full)).toBe("snacks");
});
