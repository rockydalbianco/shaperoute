import type { Food } from "./foods";
import { addDays, type LocalDay } from "./localDay";
import { type DayMeals, type Meal, MEALS, type Portion } from "./plan";
import { isNamelessQuick } from "./quickAdd";

/** How far back «Recent» looks: the open day and the 29 before it. */
export const RECENT_DAYS = 30;

/** How many foods «Recent» shows at most. */
export const RECENT_LIMIT = 10;

/**
 * «Recent» in «Add food» (TASK-614): the foods the user already wrote in
 * the diary, each with the grams of the last time, read from the diary
 * itself and kept nowhere else. First the foods of `meal`, then those of
 * the other meals; the latest first in each. A food is there once.
 *
 * MuW proposes nothing here: no portion, no order but «the last time».
 * One of the user's own foods comes with its numbers as they are now, and
 * not at all once the user removed it. A «Quick add» (TASK-629) is there
 * with its numbers of the last time, but only with a name: without one
 * they would all look the same.
 */
export function recentPortions(
  mealsOn: (day: LocalDay) => DayMeals,
  day: LocalDay,
  meal: Meal,
  ownFoods: readonly Food[],
): Portion[] {
  const days: DayMeals[] = [];
  for (let back = 0; back < RECENT_DAYS; back += 1) {
    days.push(mealsOn(addDays(day, -back)));
  }
  // Later in the day is more recent: snacks before dinner before lunch.
  const others = MEALS.filter((other) => other !== meal).reverse();
  const own = new Map(ownFoods.map((food) => [food.key, food]));
  const seen = new Set<string>();
  const found: Portion[] = [];

  function take(portions: readonly Portion[]): void {
    // The last added in a meal is the most recent.
    for (let index = portions.length - 1; index >= 0; index -= 1) {
      if (found.length >= RECENT_LIMIT) {
        return;
      }
      const portion = portions[index];
      if (isNamelessQuick(portion.food)) {
        continue;
      }
      const key = portion.food.key;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      if (portion.food.source === "own") {
        const now = own.get(key);
        if (now !== undefined) {
          found.push({ food: now, grams: portion.grams });
        }
      } else {
        found.push(portion);
      }
    }
  }

  for (const meals of days) {
    take(meals[meal]);
  }
  for (const meals of days) {
    for (const other of others) {
      take(meals[other]);
    }
  }
  return found;
}
