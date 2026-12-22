import { type Food, foodName, QUICK_GRAMS, QUICK_KCAL, QUICK_KEY } from "./foods";
import type { DayMeals, Meal, Portion } from "./plan";

/**
 * «Quick add» (TASK-629, ADR-0397 precisazione 13): a plate written as its
 * calories alone, without a food or grams, for a meal out or a dish that
 * is not weighed. The number is the user's: MuW neither estimates nor
 * corrects it. Protein, carbohydrates and fat are optional and count only
 * when all three are written, as for any food (`macrosOf`).
 *
 * It is a portion of the diary like the others, so the day's balance, the
 * rings, the meal's total and «Same as yesterday» count it as they are: its
 * food holds the numbers written, in the «100 g» fields, and the portion is
 * 100 g.
 */

/** The grams of every «Quick add»: its food's «100 g» are the plate. */
export const QUICK_PORTION_GRAMS = 100;

/** What the user writes; the numbers as typed, null when left empty. */
export type QuickFields = {
  name: string;
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
};

/** Whether `food` is a «Quick add». */
export function isQuick(food: Food): boolean {
  return food.source === "quick";
}

/** Whether `food` is a «Quick add» written with no name: shown as «Quick
 * add», and never among «Recent» (they would all look the same). */
export function isNamelessQuick(food: Food): boolean {
  return food.source === "quick" && food.name === "";
}

/** «quick:pizza out»: two of the same name are the same recent, and the
 * last one counts; «quick:» for one with no name. */
export function quickKey(name: string): string {
  return `${QUICK_KEY}${name.toLowerCase()}`;
}

function wholeIn(
  value: number | null,
  range: { min: number; max: number },
): number | null | undefined {
  if (value === null) {
    return null;
  }
  const whole = Math.round(value);
  // undefined: written, but not a number a «Quick add» holds.
  return Number.isFinite(whole) && whole >= range.min && whole <= range.max
    ? whole
    : undefined;
}

/** The portion `fields` make; null while the calories are missing or a
 * number is outside what a «Quick add» holds. Numbers are kept whole. */
export function quickPortion(fields: QuickFields): Portion | null {
  const trimmed = fields.name.trim();
  const name = trimmed === "" ? "" : foodName(trimmed);
  const kcal = wholeIn(fields.kcal, QUICK_KCAL);
  const protein = wholeIn(fields.proteinG, QUICK_GRAMS);
  const carbs = wholeIn(fields.carbsG, QUICK_GRAMS);
  const fat = wholeIn(fields.fatG, QUICK_GRAMS);
  if (
    name === null ||
    kcal === null ||
    kcal === undefined ||
    protein === undefined ||
    carbs === undefined ||
    fat === undefined
  ) {
    return null;
  }
  return {
    food: {
      key: quickKey(name),
      name,
      kcalPer100g: kcal,
      proteinPer100g: protein,
      carbsPer100g: carbs,
      fatPer100g: fat,
      source: "quick",
    },
    grams: QUICK_PORTION_GRAMS,
  };
}

/** The fields of a «Quick add» already written, to change them. */
export function quickFieldsOf(food: Food): QuickFields {
  return {
    name: food.name,
    kcal: food.kcalPer100g,
    proteinG: food.proteinPer100g,
    carbsG: food.carbsPer100g,
    fatG: food.fatPer100g,
  };
}

/** `meals` with the portion at `index` of `meal` replaced by `portion`:
 * a «Quick add» changed. `meals` itself when there is no such portion. */
export function withPortionAt(
  meals: DayMeals,
  meal: Meal,
  index: number,
  portion: Portion,
): DayMeals {
  if (meals[meal][index] === undefined) {
    return meals;
  }
  return {
    ...meals,
    [meal]: meals[meal].map((old, at) => (at === index ? portion : old)),
  };
}
