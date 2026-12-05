/**
 * A member's own recipe as a post (TASK-564 part A, ADR-0442, docs/API.md
 * «Recipe posts»). Mirrors services/api/shaperoute_api/recipe_posts.py.
 *
 * A member writes a recipe on the phone and publishes it: a drawing without
 * a run that carries the recipe and its photos, in the Feed, on their
 * profile and in «Community recipes» (GET /recipes). Always for everyone:
 * there is no visibility to send. Only an app that says `recipes` in
 * X-MuW-Reads receives one (reads.json), in GET /feed, GET
 * /users/{id}/drawings and GET /drawings/{id}: `source` is `recipe`, the
 * recipe is in `recipe`, its photos in `photos`, and it has no activity and
 * no line.
 *
 * No number of calories is ever sent or answered: every phone counts them
 * from its own table of foods, on the ingredients of the table only.
 */

import type { DrawingAuthor, DrawingPhoto } from "./index.ts";

/** `source` of a recipe posted. */
export const RECIPE_SOURCE = "recipe" as const;
/** The value an app says in X-MuW-Reads to receive the recipes posted. */
export const RECIPES_READ = "recipes" as const;
/** The groups of the recipes, MuW's and the members' (TASK-563), in the
 * order they are shown. */
export const RECIPE_POST_GROUPS = [
  "breakfast",
  "first",
  "second",
  "desserts",
  "snacks",
] as const;
export type RecipePostGroup = (typeof RECIPE_POST_GROUPS)[number];
/** The photos of a recipe, by place: 1 is the cover. */
export const RECIPE_PHOTO_PLACES = 4;
export const RECIPE_POST_LIMITS = {
  name: 60,
  servings: 24,
  minutes: 1440,
  ingredients: 40,
  grams: 5000,
  line: 80,
  steps: 30,
  step: 500,
} as const;

/** So many grams of a food of the app's table, by its key: counted by every
 * phone. Never a food the user added on their own phone (`own-…`, 422):
 * that one is sent as a line typed by hand. */
export interface RecipeFoodIngredient {
  /** `usda-173904`. */
  key: string;
  /** Whole grams, 1–5000, for all the servings of the recipe. */
  grams: number;
}

/** An ingredient typed by hand, for a food the table does not have: shown
 * as written, never counted. */
export interface RecipeTextIngredient {
  /** One line, 1–80 characters. */
  text: string;
}

export type RecipePostedIngredient = RecipeFoodIngredient | RecipeTextIngredient;

/** Whether an ingredient is a food of the table, counted. */
export function isFoodIngredient(
  ingredient: RecipePostedIngredient,
): ingredient is RecipeFoodIngredient {
  return "key" in ingredient;
}

/** A recipe as its post carries it. The name, the lines typed by hand and
 * the steps pass the filter of the comments: 422 `comment_rejected`. Any
 * other field, a number of calories too, is refused: 422. */
export interface RecipePosted {
  /** One line, 1–60 characters. */
  name: string;
  group: RecipePostGroup;
  /** How many the ingredients are for, 1–24. */
  servings: number;
  /** Minutes of preparation, 0–1440; null or missing: not said. */
  prep_min?: number | null;
  /** Minutes of cooking, 0–1440; null or missing: not said. */
  cook_min?: number | null;
  /** The language it is written in, the app's when it was written: `it`.
   * It is never translated. */
  language: string;
  /** In order, 1–40. */
  ingredients: RecipePostedIngredient[];
  /** In order, 1–30, each 1–500 characters. */
  steps: string[];
}

/** PUT /me/recipe-posts/{key}: the post as it should be now, the key made
 * by the phone as a run's. Made the first time, published with its first
 * photo; sent again, the post shows the recipe sent last. 403 until the
 * account accepted the rules (PUT /me/recipe-rules).
 * fixtures/recipe-post-request.json. */
export interface RecipePostRequest {
  recipe: RecipePosted;
}

/** A recipe posted as its owner has it: GET and PUT /me/recipe-posts/{key},
 * and PUT /me/recipe-posts/{key}/photos/{n} (the body of a drawing's
 * photo, `DrawingPhotoRequest`); 404 without one.
 * fixtures/my-recipe-post.json. */
export interface MyRecipePost {
  key: string;
  /** What the others open it with: GET /drawings/{id}. */
  id: string;
  /** When the others could first see it: with its first photo; null while
   * it has none. */
  published_at: string | null;
  /** As it was sent last; the times always answered, null when not said. */
  recipe: RecipePosted;
  /** By place, 1 to RECIPE_PHOTO_PLACES: the first is the cover. */
  photos: DrawingPhoto[];
}

/** A recipe of «Community recipes». */
export interface CommunityRecipe {
  /** The post's: GET /drawings/{id}, its reactions and its comments. */
  id: string;
  published_at: string;
  author: DrawingAuthor;
  recipe: RecipePosted;
  photos: DrawingPhoto[];
}

/** GET /recipes?language=&group=&limit=&cursor=: a page of the recipes
 * published, as the reader sees them (never one hidden, nor of someone a
 * block keeps apart): those written in `language` first, then the others,
 * and among each the last published first; of `group` only, when asked.
 * fixtures/community-recipes.json. */
export interface CommunityRecipes {
  recipes: CommunityRecipe[];
  /** `cursor` of the next page, sent with the same `language` and `group`;
   * null: the last one. */
  next: string | null;
}

/** GET and PUT /me/recipe-rules: when the account accepted the rules of the
 * recipes; null: never. PUT accepts them, once: sent again, the first date
 * stays. */
export interface RecipeRules {
  accepted_at: string | null;
}
