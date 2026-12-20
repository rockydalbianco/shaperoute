import {
  isFoodIngredient,
  type RecipePosted,
  type RecipePostedIngredient,
} from "@shaperoute/shared-types";

import type { Portion } from "../plan";
import { perServing, type ServingNumbers, tableFood } from "../recipeMath";

/**
 * A recipe a member published, as this phone reads it (TASK-564 part C1,
 * ADR-0442). The post carries no number of calories: an ingredient of the
 * app's table is a key and its grams, and every phone counts a serving
 * from its own table (recipeMath.ts), as it does for MuW's recipes. A line
 * typed by hand, and a key this phone's table does not have, are shown and
 * never counted.
 */

/** The ingredients of `recipe` that this phone counts, as portions of the
 * table's foods, for all its servings. */
export function postedPortions(recipe: RecipePosted): readonly Portion[] {
  const portions: Portion[] = [];
  for (const ingredient of recipe.ingredients) {
    if (!isFoodIngredient(ingredient)) {
      continue;
    }
    const food = tableFood(ingredient.key);
    if (food !== null) {
      portions.push({ food, grams: ingredient.grams });
    }
  }
  return portions;
}

/** What a serving of `recipe` holds, counted now from the table (an
 * estimate, like every number of «Nutrition»); null when nothing of it is
 * counted. */
export function postedNumbers(recipe: RecipePosted): ServingNumbers | null {
  return perServing(postedPortions(recipe), recipe.servings);
}

/** Whether `recipe` has an ingredient its numbers do not count: then the
 * page says the calories are of the list's ingredients only. */
export function postedHasUncounted(recipe: RecipePosted): boolean {
  return postedPortions(recipe).length < recipe.ingredients.length;
}

/** An ingredient as the page shows it: a food of the table with its grams
 * for the servings asked, or a line as it was written. */
export type ShownIngredient =
  | { readonly kind: "food"; readonly portion: Portion }
  | { readonly kind: "text"; readonly text: string };

function gramsFor(grams: number, from: number, to: number): number {
  return from === to || from < 1 ? grams : Math.max(1, Math.round((grams * to) / from));
}

/** The ingredients of `recipe` in its own order, read for `servings`. A
 * food this phone's table does not have is left out: there is no name to
 * show for it. */
export function shownIngredients(
  recipe: RecipePosted,
  servings: number,
): readonly ShownIngredient[] {
  const shown: ShownIngredient[] = [];
  for (const ingredient of recipe.ingredients as readonly RecipePostedIngredient[]) {
    if (!isFoodIngredient(ingredient)) {
      shown.push({ kind: "text", text: ingredient.text });
      continue;
    }
    const food = tableFood(ingredient.key);
    if (food !== null) {
      shown.push({
        kind: "food",
        portion: {
          food,
          grams: gramsFor(ingredient.grams, recipe.servings, servings),
        },
      });
    }
  }
  return shown;
}
