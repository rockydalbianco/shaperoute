import type { ActivitiesDoor } from "../../activities/activitiesDoor";
import { FOOD_TABLE } from "../foodTable";
import type { Portion } from "../plan";
import { quickPortion } from "../quickAdd";

/** What the tests of the new «Nutrition» page start from (TASK-694). */

/** A Friday, the day of the board the user approved. */
export const TODAY = "2026-12-18";
export const YESTERDAY = "2026-12-17";

/** 18:00 of TODAY on the phone: three quarters of the day gone. */
export const EVENING = new Date(2026, 11, 18, 18, 0);

/** A day at rest with no body data: one MET for 70 kg; and up to EVENING. */
export const REST = 1764;
export const REST_SO_FAR = 1323;

/** «Pasta, cooked» in USDA's table: 158 kcal in 100 g. */
export const PASTA = "usda-169737";

/** `grams` of a food of the base table. */
export function food(key: string, grams: number): Portion {
  const found = FOOD_TABLE.find((each) => each.key === key);
  if (found === undefined) {
    throw new Error(`No ${key} in the table`);
  }
  return { food: found, grams };
}

/** A plate written as its calories, and as its grams of protein,
 * carbohydrates and fat when given. */
export function plate(
  name: string,
  kcal: number,
  macros?: readonly [protein: number, carbs: number, fat: number],
): Portion {
  const portion = quickPortion({
    name,
    kcal,
    proteinG: macros?.[0] ?? null,
    carbsG: macros?.[1] ?? null,
    fatG: macros?.[2] ?? null,
  });
  if (portion === null) {
    throw new Error(`${name} is not a plate`);
  }
  return portion;
}

/** The private list of activities as «Profile» hands it to the app. */
export function door(fields: Partial<ActivitiesDoor> = {}): ActivitiesDoor {
  return {
    status: "ready",
    list: [],
    more: false,
    loadingMore: false,
    problem: null,
    loadMore: () => {},
    ...fields,
  } as unknown as ActivitiesDoor;
}
