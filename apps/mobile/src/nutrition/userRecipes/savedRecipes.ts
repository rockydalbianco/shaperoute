import type {
  CommunityRecipe,
  DrawingAuthor,
  RecipePosted,
} from "@shaperoute/shared-types";
import { useSyncExternalStore } from "react";

import { onOwnerChange } from "../../account/currentOwner";
import { isRecipePosted } from "../../api/recipePosts";
import { ownedKept } from "../../storage/ownedKept";

/**
 * The copies of other members' recipes the user saved (TASK-564 part C1,
 * ADR-0442, the user's choice 4): kept on this phone only, each with its
 * author's name and public id, and still here when the author removes the
 * recipe from MuW.
 *
 * A copy keeps the words (name, group, servings, times, ingredients,
 * steps), **not the photos** (the user's choice of 2026-12-05): those stay
 * the author's, shown from MuW while the recipe is there. Like every
 * recipe, a copy has no number of calories: the phone counts them.
 *
 * Each account has its own copies (part C1b, as «My recipes» does): what
 * one member saved is not shown to another signing in on this phone. The
 * one file of before goes to the first account that reads it; with nobody
 * signed in the copies are the phone's, until somebody signs in.
 */

export const SAVED_FILE = "nutrition-saved-recipes.json";

/** The copies a phone keeps at most: the oldest leaves for a new one. */
export const SAVED_MAX = 200;

export type SavedRecipe = {
  /** The id of the post it was saved from. */
  readonly id: string;
  readonly author: DrawingAuthor;
  /** When the author published it, as the API said. */
  readonly publishedAt: string;
  readonly recipe: RecipePosted;
};

/** Only a recipe's own fields: nothing else a post carried is kept. */
function recipeOnly(recipe: RecipePosted): RecipePosted {
  return {
    name: recipe.name,
    group: recipe.group,
    servings: recipe.servings,
    prep_min: recipe.prep_min ?? null,
    cook_min: recipe.cook_min ?? null,
    language: recipe.language,
    ingredients: recipe.ingredients.map((ingredient) =>
      "key" in ingredient
        ? { key: ingredient.key, grams: ingredient.grams }
        : { text: ingredient.text },
    ),
    steps: [...recipe.steps],
  };
}

function savedFrom(data: unknown): SavedRecipe | null {
  if (typeof data !== "object" || data === null) {
    return null;
  }
  const raw = data as Record<string, unknown>;
  const author = raw.author as Record<string, unknown> | null | undefined;
  if (
    typeof raw.id !== "string" ||
    raw.id === "" ||
    typeof raw.publishedAt !== "string" ||
    typeof author !== "object" ||
    author === null ||
    typeof author.public_id !== "string" ||
    typeof author.username !== "string" ||
    !isRecipePosted(raw.recipe)
  ) {
    return null;
  }
  return {
    id: raw.id,
    author: { public_id: author.public_id, username: author.username },
    publishedAt: raw.publishedAt,
    recipe: recipeOnly(raw.recipe),
  };
}

/** What of `data` are saved copies, in the order they were saved: one that
 * does not read, or saved already, is left out. */
export function savedListFrom(data: unknown): readonly SavedRecipe[] {
  const list: SavedRecipe[] = [];
  for (const item of Array.isArray(data) ? data : []) {
    const one = savedFrom(item);
    if (one !== null && !list.some((other) => other.id === one.id)) {
      list.push(one);
    }
  }
  return list.slice(-SAVED_MAX);
}

/** The copy of `posted` as it is kept: its words and its author. */
export function copyOf(posted: CommunityRecipe): SavedRecipe {
  return {
    id: posted.id,
    author: {
      public_id: posted.author.public_id,
      username: posted.author.username,
    },
    publishedAt: posted.published_at,
    recipe: recipeOnly(posted.recipe),
  };
}

/** A copy as a page of a recipe reads it: no photo of its own. */
export function postedOfCopy(saved: SavedRecipe): CommunityRecipe {
  return {
    id: saved.id,
    published_at: saved.publishedAt,
    author: saved.author,
    recipe: saved.recipe,
    photos: [],
  };
}

/** Written through a copy beside it (TASK-566): a write cut short, which
 * leaves the file empty, loses no saved recipe. */
const savedFile = ownedKept(SAVED_FILE);

function load(): readonly SavedRecipe[] {
  return savedListFrom(savedFile.load());
}

function save(list: readonly SavedRecipe[]): boolean {
  return savedFile.save(list);
}

let state: readonly SavedRecipe[] | null = null;
const listeners = new Set<() => void>();

function current(): readonly SavedRecipe[] {
  state ??= load();
  return state;
}

function change(next: readonly SavedRecipe[]): boolean {
  state = next;
  for (const listener of listeners) {
    listener();
  }
  return save(next);
}

// Another account signed in, or none (part C1b): its own copies, read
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

/** The copies saved on this phone, in the order they were saved. */
export function useSavedRecipes(): readonly SavedRecipe[] {
  return useSyncExternalStore(subscribe, current, current);
}

/** Whether the recipe of the post `id` is saved on this phone. */
export function isSaved(id: string): boolean {
  return current().some((one) => one.id === id);
}

/** «Save»: a copy of `posted` is kept on this phone; false when the phone
 * refused. Saved already, the copy takes what the recipe says now. */
export function saveRecipe(posted: CommunityRecipe): boolean {
  const next = [...current().filter((one) => one.id !== posted.id), copyOf(posted)];
  return change(next.slice(-SAVED_MAX));
}

/** «Remove from saved»: the copy leaves this phone. */
export function unsaveRecipe(id: string): boolean {
  const list = current();
  const next = list.filter((one) => one.id !== id);
  return next.length === list.length ? true : change(next);
}

/** Forgets what was read, so that the next look reads the phone again: for
 * the tests, which each start from their own files. */
export function forgetSavedRecipes(): void {
  state = null;
  for (const listener of listeners) {
    listener();
  }
}
