import {
  type CommunityRecipe,
  type CommunityRecipes,
  type DrawingPhotoRequest,
  type MyRecipePost,
  RECIPE_PHOTO_PLACES,
  RECIPE_POST_GROUPS,
  RECIPE_POST_LIMITS,
  type RecipePosted,
  type RecipePostedIngredient,
  type RecipePostGroup,
  type RecipePostRequest,
  type RecipeRules,
} from "@shaperoute/shared-types";

import { accountProblem, SESSION_ENDED } from "../account/messages";
import { t } from "../i18n";
import { type AccountOutcome, ask } from "./accounts";
import { isDrawingPhoto } from "./drawings";

/**
 * The recipes of the members (TASK-564 part C1, ADR-0442, docs/API.md
 * «Recipe posts»): one's own recipe as a post, made and changed by a key
 * the phone chose and published by the API with its first photo; the rules
 * an account accepts once before it publishes; and «Community recipes»,
 * the recipes everyone published, a page at a time.
 *
 * No number of calories is ever sent or read: every phone counts them from
 * its own table of foods (postedRecipe.ts).
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function postPath(key: string): string {
  return `/me/recipe-posts/${encodeURIComponent(key)}`;
}

function isRecord(body: unknown): body is Record<string, unknown> {
  return typeof body === "object" && body !== null && !Array.isArray(body);
}

function isNothing(body: unknown): body is null {
  return body === null || body === undefined || body === "";
}

function isWhole(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
  );
}

function isMinutes(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    isWhole(value, 0, RECIPE_POST_LIMITS.minutes)
  );
}

export function isRecipePostGroup(value: unknown): value is RecipePostGroup {
  return RECIPE_POST_GROUPS.some((group) => group === value);
}

function isPostedIngredient(value: unknown): value is RecipePostedIngredient {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value.text === "string") {
    return value.text !== "";
  }
  return (
    typeof value.key === "string" &&
    value.key !== "" &&
    isWhole(value.grams, 1, RECIPE_POST_LIMITS.grams)
  );
}

/** Whether `value` is a recipe as a post carries it: the field `recipe` of
 * a post, of «Community recipes» and of a copy kept on the phone. */
export function isRecipePosted(value: unknown): value is RecipePosted {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    value.name !== "" &&
    isRecipePostGroup(value.group) &&
    isWhole(value.servings, 1, RECIPE_POST_LIMITS.servings) &&
    isMinutes(value.prep_min) &&
    isMinutes(value.cook_min) &&
    typeof value.language === "string" &&
    Array.isArray(value.ingredients) &&
    value.ingredients.length > 0 &&
    value.ingredients.every(isPostedIngredient) &&
    Array.isArray(value.steps) &&
    value.steps.length > 0 &&
    value.steps.every((step) => typeof step === "string")
  );
}

export function isMyRecipePost(body: unknown): body is MyRecipePost {
  return (
    isRecord(body) &&
    typeof body.key === "string" &&
    typeof body.id === "string" &&
    (body.published_at === null || typeof body.published_at === "string") &&
    isRecipePosted(body.recipe) &&
    Array.isArray(body.photos) &&
    body.photos.every(isDrawingPhoto)
  );
}

export function isCommunityRecipe(value: unknown): value is CommunityRecipe {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.published_at === "string" &&
    isRecord(value.author) &&
    typeof value.author.public_id === "string" &&
    typeof value.author.username === "string" &&
    isRecipePosted(value.recipe) &&
    Array.isArray(value.photos) &&
    value.photos.every(isDrawingPhoto)
  );
}

export function isCommunityRecipes(body: unknown): body is CommunityRecipes {
  return (
    isRecord(body) &&
    Array.isArray(body.recipes) &&
    body.recipes.every(isCommunityRecipe) &&
    (body.next === null || typeof body.next === "string")
  );
}

export function isRecipeRules(body: unknown): body is RecipeRules {
  return (
    isRecord(body) &&
    (body.accepted_at === null || typeof body.accepted_at === "string")
  );
}

/** GET /me/recipe-rules: when the account accepted the rules, if it did. */
export function fetchRecipeRules(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<RecipeRules>> {
  return ask(
    baseUrl,
    "/me/recipe-rules",
    { method: "GET", token },
    isRecipeRules,
    options,
  );
}

/** PUT /me/recipe-rules: accepted now; sent again, the first date stays. */
export function acceptRecipeRules(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<RecipeRules>> {
  return ask(
    baseUrl,
    "/me/recipe-rules",
    { method: "PUT", token },
    isRecipeRules,
    options,
  );
}

/** PUT /me/recipe-posts/{key}: the post as it should be now, made the first
 * time and waiting for its first photo; sent again, the recipe sent takes
 * the place of the one before. */
export function saveRecipePost(
  baseUrl: string,
  token: string,
  key: string,
  recipe: RecipePosted,
  options: Options = {},
): Promise<AccountOutcome<MyRecipePost>> {
  const body: RecipePostRequest = { recipe };
  return ask(
    baseUrl,
    postPath(key),
    { method: "PUT", body, token },
    isMyRecipePost,
    options,
  );
}

/** DELETE /me/recipe-posts/{key}: gone with its photos, even when it was. */
export function removeRecipePost(
  baseUrl: string,
  token: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(baseUrl, postPath(key), { method: "DELETE", token }, isNothing, options);
}

/** A place of a recipe's photos: 1, the cover, to RECIPE_PHOTO_PLACES. */
export function isRecipePhotoPlace(n: number): boolean {
  return isWhole(n, 1, RECIPE_PHOTO_PLACES);
}

/** PUT /me/recipe-posts/{key}/photos/{n}: a JPEG in base64 into the place
 * `n`. The first one publishes the recipe. */
export function saveRecipePostPhoto(
  baseUrl: string,
  token: string,
  key: string,
  n: number,
  image: string,
  options: Options = {},
): Promise<AccountOutcome<MyRecipePost>> {
  const body: DrawingPhotoRequest = { image };
  return ask(
    baseUrl,
    `${postPath(key)}/photos/${n}`,
    { method: "PUT", body, token },
    isMyRecipePost,
    options,
  );
}

/** DELETE /me/recipe-posts/{key}/photos/{n}: the place emptied. A place
 * already empty answers 404, which is as good: `http_error`. */
export function removeRecipePostPhoto(
  baseUrl: string,
  token: string,
  key: string,
  n: number,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    `${postPath(key)}/photos/${n}`,
    { method: "DELETE", token },
    isNothing,
    options,
  );
}

/** What a page of «Community recipes» is asked with. */
export type CommunityAsk = {
  /** The reader's language: its recipes come first. */
  language: string;
  /** Only the recipes of this group; null: all of them. */
  group: RecipePostGroup | null;
  limit: number;
  /** `next` of the page before, with the same language and group. */
  cursor: string | null;
};

/** The address of a page of «Community recipes». */
export function communityRecipesPath(asked: CommunityAsk): string {
  const query = [
    `language=${encodeURIComponent(asked.language)}`,
    ...(asked.group === null ? [] : [`group=${encodeURIComponent(asked.group)}`]),
    `limit=${asked.limit}`,
    ...(asked.cursor === null ? [] : [`cursor=${encodeURIComponent(asked.cursor)}`]),
  ];
  return `/recipes?${query.join("&")}`;
}

/** GET /recipes: a page of the recipes published, as the reader sees them:
 * those in their language first, then the others, the last published
 * first. */
export function fetchCommunityRecipes(
  baseUrl: string,
  token: string,
  asked: CommunityAsk,
  options: Options = {},
): Promise<AccountOutcome<CommunityRecipes>> {
  return ask(
    baseUrl,
    communityRecipesPath(asked),
    { method: "GET", token },
    isCommunityRecipes,
    options,
  );
}

/** Whether the API refused the words of a recipe: its name, a line typed
 * by hand or a step (the filter of the comments). */
export function wordsRefused(outcome: AccountOutcome<unknown>): boolean {
  return outcome.kind === "api_error" && outcome.code === "comment_rejected";
}

/**
 * Why a call about the members' recipes did not go, when it is the network
 * or the session: «No connection…», or that the session ended. Null for
 * anything else, which each page says in its own words (a list that did not
 * load, a recipe that was not published).
 */
export function networkOrSession(outcome: AccountOutcome<unknown>): string | null {
  if (outcome.kind === "unreachable") {
    return t("No connection. Try again when you are online.");
  }
  if (
    outcome.kind === "api_error" &&
    (outcome.code === "session_expired" || outcome.code === "not_signed_in")
  ) {
    return t(SESSION_ENDED);
  }
  return null;
}

/**
 * Why a recipe was not published, in words; null when it was. The word
 * filter names no field (422 `comment_rejected`), so its words say where to
 * look: the name, a hand-typed ingredient, a step.
 */
export function recipePostProblem(outcome: AccountOutcome<unknown>): string | null {
  if (outcome.kind === "ok") {
    return null;
  }
  const plain = networkOrSession(outcome);
  if (plain !== null) {
    return plain;
  }
  if (outcome.kind === "api_error") {
    if (outcome.code === "comment_rejected") {
      return t(
        "This recipe can't be published: its name, a hand-typed ingredient or a step has words that can't be used. Change them and try again.",
      );
    }
    if (outcome.code === "invalid_request" || outcome.code === "http_error") {
      return t("The recipe could not be published. Try again.");
    }
  }
  return accountProblem(outcome);
}
