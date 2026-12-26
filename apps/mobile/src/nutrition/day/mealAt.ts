import type { LocalDay } from "../localDay";
import { type DayMeals, type Meal, MEALS } from "../plan";

/** Until which hour of the day each meal is the one being eaten; after the
 * last, dinner. The user's choice of 2026-12-25. */
const UNTIL: readonly (readonly [Meal, number])[] = [
  ["breakfast", 11],
  ["lunch", 15],
  ["snacks", 18],
];

/** The meal of the hour at `now`, on the phone's clock. */
export function mealAt(now: Date): Meal {
  const hour = now.getHours();
  return UNTIL.find(([, end]) => hour < end)?.[0] ?? "dinner";
}

/**
 * The meal the yellow «Add food» opens on (TASK-694, rule 7): today the
 * meal of the hour; on a day before, the first meal with nothing written,
 * and «Snacks» once all four have something: what is remembered later is
 * seldom a second lunch.
 */
export function mealToAdd(
  day: LocalDay,
  today: LocalDay,
  now: Date,
  meals: DayMeals,
): Meal {
  if (day === today) {
    return mealAt(now);
  }
  return MEALS.find((meal) => meals[meal].length === 0) ?? "snacks";
}
