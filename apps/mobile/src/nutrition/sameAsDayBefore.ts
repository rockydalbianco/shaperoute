import type { DayMeals, Meal } from "./plan";

/**
 * «Same as yesterday» (TASK-614): an empty meal of a day takes the
 * portions the same meal had the day before, as they were then, like
 * «Eaten as planned» takes the plan. Only the meal's foods: water and the
 * photos of the food are not part of it.
 *
 * Never over what the user wrote: a meal with something in it stays as it
 * is, so a second touch adds nothing twice.
 */
export function canCopyDayBefore(
  meals: DayMeals,
  before: DayMeals,
  meal: Meal,
): boolean {
  return meals[meal].length === 0 && before[meal].length > 0;
}

/** `meals` with `meal` as it was in `before`; unchanged when it cannot be
 * copied (canCopyDayBefore). */
export function withMealOfDayBefore(
  meals: DayMeals,
  before: DayMeals,
  meal: Meal,
): DayMeals {
  return canCopyDayBefore(meals, before, meal)
    ? { ...meals, [meal]: before[meal] }
    : meals;
}
