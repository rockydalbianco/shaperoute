import { useSyncExternalStore } from "react";

import { onOwnerChange } from "../../account/currentOwner";
import type { Language } from "../../i18n/languages";
import {
  MY_RECIPE,
  type MyRecipe,
  myRecipeId,
  myRecipePhotoName,
  newMyRecipe,
} from "./myRecipes";
import {
  keepRecipePhoto,
  loadMyRecipes,
  type MyRecipes,
  removeRecipePhoto,
  saveMyRecipes,
  withMyRecipe,
  withoutMyRecipe,
} from "./myRecipesStore";

/**
 * The user's own recipes while the app is open (TASK-564 part B): read
 * from the phone once and written back at every change (myRecipesStore.ts),
 * as «Nutrition» does (useNutrition.ts). One copy for the whole app.
 *
 * Nothing here leaves the phone, and nothing here needs an account: with
 * nobody signed in the recipes are the phone's. Each account has its own
 * (part C1b), so what was read is of the account signed in then.
 */

let state: MyRecipes | null = null;
const listeners = new Set<() => void>();

function current(): MyRecipes {
  state ??= loadMyRecipes();
  return state;
}

function change(next: MyRecipes): void {
  state = next;
  for (const listener of listeners) {
    listener();
  }
}

// Another account signed in, or none (part C1b): its own recipes, read
// again at the next look.
onOwnerChange(() => {
  state = null;
  for (const listener of listeners) {
    listener();
  }
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function recipes(): readonly MyRecipe[] {
  return current().recipes;
}

/** The user's recipes, in the order they were started, for a page. */
export function useMyRecipes(): readonly MyRecipe[] {
  return useSyncExternalStore(subscribe, recipes, recipes);
}

/** The user's recipe `id` as it is now; null when there is none. */
export function myRecipe(id: string): MyRecipe | null {
  return recipes().find((recipe) => recipe.id === id) ?? null;
}

/**
 * A recipe to start writing, in the app's `language`, with an id no other
 * has had. It is not kept yet: the first thing the user writes keeps it
 * (`writeMyRecipe`), so opening the guide and closing it leaves nothing.
 */
export function startMyRecipe(language: Language): MyRecipe {
  const mine = current();
  // Not told to the pages: the recipes are the ones of before.
  state = { ...mine, next: mine.next + 1 };
  return newMyRecipe(myRecipeId(mine.next), language);
}

/** `recipe` as it is now becomes the one kept under its id; false when
 * the phone did not keep it. */
export function writeMyRecipe(recipe: MyRecipe): boolean {
  const next = withMyRecipe(current(), recipe);
  change(next);
  return saveMyRecipes(next);
}

/** «Delete recipe»: the recipe and its photos leave this phone. */
export function removeMyRecipe(id: string): boolean {
  const mine = current();
  const recipe = mine.recipes.find((other) => other.id === id);
  if (recipe === undefined) {
    return true;
  }
  for (const name of recipe.photos) {
    removeRecipePhoto(name);
  }
  const next = withoutMyRecipe(mine, id);
  change(next);
  return saveMyRecipes(next);
}

/**
 * `recipe` with the JPEGs `pictures` kept on the phone as its next photos,
 * as many as it still has room for. `kept` is false when the phone refused
 * one: that one is not among the photos.
 */
export function withNewPhotos(
  recipe: MyRecipe,
  pictures: readonly string[],
  at: number = Date.now(),
): { recipe: MyRecipe; kept: boolean } {
  const room = Math.max(0, MY_RECIPE.photosMax - recipe.photos.length);
  const photos = [...recipe.photos];
  let kept = true;
  pictures.slice(0, room).forEach((base64, index) => {
    // Chosen together, each its own name.
    const name = myRecipePhotoName(recipe.id, at + index);
    if (!photos.includes(name) && keepRecipePhoto(name, base64)) {
      photos.push(name);
    } else {
      kept = false;
    }
  });
  return { recipe: { ...recipe, photos }, kept };
}

/** `recipe` without its photo `name`, which leaves the phone. */
export function withoutPhoto(recipe: MyRecipe, name: string): MyRecipe {
  if (!recipe.photos.includes(name)) {
    return recipe;
  }
  removeRecipePhoto(name);
  return { ...recipe, photos: recipe.photos.filter((other) => other !== name) };
}

/** `recipe` with its photo `name` first: the cover. */
export function withCover(recipe: MyRecipe, name: string): MyRecipe {
  if (!recipe.photos.includes(name) || recipe.photos[0] === name) {
    return recipe;
  }
  return {
    ...recipe,
    photos: [name, ...recipe.photos.filter((other) => other !== name)],
  };
}

/** Forgets what was read, so that the next look reads the phone again: for
 * the tests, which each start from their own files. */
export function forgetMyRecipes(): void {
  state = null;
  for (const listener of listeners) {
    listener();
  }
}
