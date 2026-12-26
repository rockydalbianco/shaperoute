import { addDays, type LocalDay } from "../localDay";
import { type DayMeals, type Meal, MEALS, type Portion } from "../plan";
import { RECENT_DAYS } from "../recentPortions";
import { rowKey } from "./addedNow";

/**
 * The last portion of every food of the diary, by its row (`rowKey`): what
 * «+» writes in the new «Add food» (TASK-694, rule 11, the user's yes of
 * 2026-12-25). It looks as far back as «Recent» and in the same order
 * (`recentPortions.ts`), the last time at `meal` before the last at any
 * other, so a food has the same grams in every list; but it has them all,
 * not only the first ten.
 *
 * A food that is not here has no «+»: its grams are typed. MuW proposes no
 * portion (ADR-0397).
 */
export function lastPortions(
  mealsOn: (day: LocalDay) => DayMeals,
  day: LocalDay,
  meal: Meal,
): ReadonlyMap<string, Portion> {
  const days = Array.from({ length: RECENT_DAYS }, (_, back) =>
    mealsOn(addDays(day, -back)),
  );
  // Later in the day is more recent: snacks before dinner before lunch.
  const others = MEALS.filter((other) => other !== meal).reverse();
  const last = new Map<string, Portion>();

  function take(portions: readonly Portion[]): void {
    // The last added in a meal is the most recent.
    for (const portion of [...portions].reverse()) {
      const key = rowKey(portion.food);
      if (!last.has(key)) {
        last.set(key, portion);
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
  return last;
}
