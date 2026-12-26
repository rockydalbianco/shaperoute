import type { Food } from "../foods";
import type { DayMeals, Meal, Portion } from "../plan";
import { isNamelessQuick } from "../quickAdd";

/**
 * What the rows of the new «Add food» know of a meal while the page is open
 * (TASK-694, rules 11 to 14). Whether a food is «Added» is read from the
 * diary itself and kept nowhere else: what was already in the meal says so
 * too, and touching its sign takes it away. Only what the diary does not
 * keep is remembered here, that some foods came together from a recipe.
 */

/** What tells the row of a food from the others: its key; for a «Quick add»
 * with no name, whose key is the same for all of them, its numbers too. */
export function rowKey(food: Food): string {
  if (!isNamelessQuick(food)) {
    return food.key;
  }
  const { kcalPer100g, proteinPer100g, carbsPer100g, fatPer100g } = food;
  return [food.key, kcalPer100g, proteinPer100g, carbsPer100g, fatPer100g].join("/");
}

/** Where `food` is in `portions`, the last time if it is there twice; −1
 * when it is not. As `findLastIndex`, which not every phone has. */
export function lastIndexOf(portions: readonly Portion[], food: Food): number {
  const key = rowKey(food);
  for (let index = portions.length - 1; index >= 0; index -= 1) {
    if (rowKey(portions[index].food) === key) {
      return index;
    }
  }
  return -1;
}

/** What the page knows of a food: it is in the meal, with its portion; it
 * was written before, with the portion «+» writes; or it never was. */
export type FoodState =
  { at: "added"; portion: Portion } | { at: "again"; portion: Portion } | { at: "new" };

/**
 * The state of `food` in a meal that holds `inMeal`. Its grams of the last
 * time are the ones of its row, which this visit may have changed, or else
 * of `last` (`lastPortions.ts`); the food is `food` as it is now.
 */
export function foodState(
  food: Food,
  inMeal: readonly Portion[],
  rows: readonly Portion[],
  last: ReadonlyMap<string, Portion>,
): FoodState {
  const there = lastIndexOf(inMeal, food);
  if (there >= 0) {
    return { at: "added", portion: inMeal[there] };
  }
  const row = lastIndexOf(rows, food);
  const before = row >= 0 ? rows[row] : last.get(rowKey(food));
  return before === undefined
    ? { at: "new" }
    : { at: "again", portion: { food, grams: before.grams } };
}

/** `rows` with `portion` as it was just written: in the row of `instead`,
 * the food it took the place of, or else in its own; on top when it had
 * none. No row moves, so that a second touch meets the same food. */
export function withRow(
  rows: readonly Portion[],
  portion: Portion,
  instead: Food = portion.food,
): Portion[] {
  const at = lastIndexOf(rows, instead);
  const another = (row: Portion) => rowKey(row.food) !== rowKey(portion.food);
  if (at < 0) {
    return [portion, ...rows.filter(another)];
  }
  return rows.flatMap((row, index) =>
    index === at ? [portion] : another(row) ? [row] : [],
  );
}

/** `rows` with, on top, the `portions` whose food has no row yet, each food
 * once and in their order. The rows already there keep their grams. */
export function withMissing(
  rows: readonly Portion[],
  portions: readonly Portion[],
): Portion[] {
  const known = new Set(rows.map((row) => rowKey(row.food)));
  const missing = portions.filter(({ food }) => {
    const key = rowKey(food);
    const first = !known.has(key);
    known.add(key);
    return first;
  });
  return [...missing, ...rows];
}

/** The rows of «Recent» as the page opens on a meal: the foods written in
 * it that `recent` leaves out (a plate with no name, one food too many),
 * the latest first, then `recent`. */
export function firstRows(
  recent: readonly Portion[],
  inMeal: readonly Portion[],
): Portion[] {
  return withMissing(recent, [...inMeal].reverse());
}

/** What a recipe wrote in a meal while the page is open: the portions of
 * its serving, the very ones that are in the diary. */
export type AddedRecipe = {
  id: string;
  meal: Meal;
  portions: readonly Portion[];
};

/** The portions the recipe `id` wrote in `meal`, taken away since or not. */
export function recipePortionsIn(
  added: readonly AddedRecipe[],
  id: string,
  meal: Meal,
): Portion[] {
  return added.flatMap((recipe) =>
    recipe.id === id && recipe.meal === meal ? recipe.portions : [],
  );
}

/**
 * `portions` without the ones `gone`, each taken out once, the last time it
 * is there. By the portion itself, never by its food: the oil of a recipe
 * goes, the same oil written on a salad stays.
 */
export function without(
  portions: readonly Portion[],
  gone: readonly Portion[],
): Portion[] {
  const left = [...portions];
  for (const portion of gone) {
    const at = left.lastIndexOf(portion);
    if (at >= 0) {
      left.splice(at, 1);
    }
  }
  return left;
}

/** `meals` with `portions` as the whole of `meal`. */
export function withMeal(
  meals: DayMeals,
  meal: Meal,
  portions: readonly Portion[],
): DayMeals {
  return { ...meals, [meal]: portions };
}
