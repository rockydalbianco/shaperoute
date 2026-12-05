import { File, Paths } from "expo-file-system";

import { ownedKept } from "../../storage/ownedKept";
import {
  type MyRecipe,
  myRecipeFrom,
  myRecipeNumber,
  recipeOfPhoto,
} from "./myRecipes";

/**
 * Where the user's own recipes are kept (TASK-564 part B, ADR-0442): only
 * on this phone, in a file of the app's documents beside the rest of
 * «Nutrition» (nutritionStore.ts), with their photos as files next to it.
 * Nothing here goes to a server: publishing a recipe is another step
 * (part C1), and a recipe only written stays here.
 *
 * A file of its own, not the one of the recipes of MuW the user changed
 * (ownRecipes.ts), which keeps only ids of MuW's catalogue.
 *
 * Each account has its own file (part C1b, as ADR-0446 does for the body,
 * the ski days and the yoga courses): the recipes exist nowhere else, and
 * another account signing in on this phone must not find them as its own.
 * The one file of before goes to the first account that reads it; with
 * nobody signed in the recipes are the phone's, until somebody signs in.
 */

export const MY_RECIPES_FILE = "nutrition-my-recipes.json";

export type MyRecipes = {
  /** The number of the next recipe: an id is never given twice, so the
   * photos of a recipe deleted are never taken for a later one's. */
  readonly next: number;
  /** In the order they were started. */
  readonly recipes: readonly MyRecipe[];
};

export const NO_MY_RECIPES: MyRecipes = { next: 1, recipes: [] };

/** What of `data` are the user's recipes: one that does not read, or whose
 * id is there already, is left out; the counter is past every id. */
export function myRecipesFrom(data: unknown): MyRecipes {
  if (typeof data !== "object" || data === null) {
    return NO_MY_RECIPES;
  }
  const raw = data as Record<string, unknown>;
  const recipes: MyRecipe[] = [];
  let next =
    typeof raw.next === "number" && Number.isInteger(raw.next) && raw.next > 0
      ? raw.next
      : 1;
  for (const item of Array.isArray(raw.recipes) ? raw.recipes : []) {
    const recipe = myRecipeFrom(item);
    if (recipe === null || recipes.some((other) => other.id === recipe.id)) {
      continue;
    }
    recipes.push(recipe);
    next = Math.max(next, (myRecipeNumber(recipe.id) ?? 0) + 1);
  }
  return { next, recipes };
}

/** `mine` with `recipe` in the place of the one with its id, or at the end. */
export function withMyRecipe(mine: MyRecipes, recipe: MyRecipe): MyRecipes {
  const kept = myRecipeFrom(recipe);
  if (kept === null) {
    return mine;
  }
  const at = mine.recipes.findIndex((other) => other.id === kept.id);
  return {
    next: Math.max(mine.next, (myRecipeNumber(kept.id) ?? 0) + 1),
    recipes:
      at < 0
        ? [...mine.recipes, kept]
        : mine.recipes.map((other, index) => (index === at ? kept : other)),
  };
}

/** `mine` without the recipe `id`; its number is not given again. */
export function withoutMyRecipe(mine: MyRecipes, id: string): MyRecipes {
  return mine.recipes.some((recipe) => recipe.id === id)
    ? { ...mine, recipes: mine.recipes.filter((recipe) => recipe.id !== id) }
    : mine;
}

/** Written through a copy beside it (TASK-566): a write cut short, which
 * leaves the file empty, loses no recipe; the copy is read then. */
const recipesFile = ownedKept(MY_RECIPES_FILE);

/** The recipes of the account signed in, or the phone's with nobody. */
export function loadMyRecipes(): MyRecipes {
  return myRecipesFrom(recipesFile.load());
}

/** Keeps `mine`. Whether the phone kept it: a full phone refuses, and what
 * is on the screen then holds only while the app is open. The counter is
 * kept even with no recipe left. */
export function saveMyRecipes(mine: MyRecipes): boolean {
  return recipesFile.save(myRecipesFrom(mine));
}

/** Keeps the JPEG `base64` as the recipe's photo `name`. What is kept is
 * the picture already made small and written again (pickPhotos.ts), never
 * the file of the library. False when the phone refused. */
export function keepRecipePhoto(name: string, base64: string): boolean {
  if (recipeOfPhoto(name) === null || base64 === "") {
    return false;
  }
  try {
    const file = new File(Paths.document, name);
    file.create({ overwrite: true });
    file.write(base64, { encoding: "base64" });
    return true;
  } catch {
    return false;
  }
}

/** Where the photo `name` is, to show it; null when the phone has none. */
export function recipePhotoUri(name: string): string | null {
  if (recipeOfPhoto(name) === null) {
    return null;
  }
  try {
    const file = new File(Paths.document, name);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

/** Removes the photo `name`: true when the phone no longer has it. */
export function removeRecipePhoto(name: string): boolean {
  if (recipeOfPhoto(name) === null) {
    return false;
  }
  try {
    const file = new File(Paths.document, name);
    if (file.exists) {
      file.delete();
    }
    return true;
  } catch {
    return false;
  }
}
