import {
  type MyRecipePost,
  RECIPE_PHOTO_PLACES,
  type RecipePosted,
  type RecipePostedIngredient,
  type Session,
} from "@shaperoute/shared-types";
import { File, Paths } from "expo-file-system";

import { accountProblem } from "../../account/messages";
import { loadSession } from "../../account/sessionStore";
import type { AccountOutcome } from "../../api/accounts";
import { apiUrl } from "../../api/apiUrl";
import {
  acceptRecipeRules,
  fetchRecipeRules,
  networkOrSession,
  recipePostProblem,
  removeRecipePost,
  removeRecipePostPhoto,
  saveRecipePost,
  saveRecipePostPhoto,
} from "../../api/recipePosts";
import { gymKey } from "../../gym/gymKey";
import { t } from "../../i18n";
import { tableFood } from "../recipeMath";
import { isTextIngredient, missingOf, type MyRecipe, tidied } from "./myRecipes";
import {
  forgetPublished,
  keepPublished,
  type PublishedRecipe,
  publishedOf,
} from "./publishedRecipes";

/**
 * Publishing a recipe written on the phone (TASK-564 part C1, ADR-0442):
 * the recipe goes to MuW as a post, then its photos, the cover first: the
 * API publishes it with its first photo, for everyone. What is sent is the
 * recipe's words and its ingredients, never a number of calories; a food
 * the user added on their own phone is sent as a line of text, since no
 * other phone has it.
 *
 * Sent again, the post takes what the recipe says now («Update on MuW»):
 * only the photos that changed travel again.
 */

/** Where to ask and as whom; the tests give their own. */
export type RecipeDoor = {
  baseUrl?: string | null;
  session?: Session | null;
  fetchFn?: typeof fetch;
  key?: string | null;
  /** The JPEG of a photo of the phone, in base64; null when it is gone. */
  readPhoto?: (name: string) => Promise<string | null>;
  /** The key of a post never sent before. */
  makeKey?: () => string;
};

/** The account that is in, and where and how it asks. */
export type OpenDoor = {
  baseUrl: string;
  session: Session;
  options: { fetchFn?: typeof fetch; key?: string | null };
};

/** The account that is in and where it asks; null with nobody signed in. */
export function opened(door: RecipeDoor = {}): OpenDoor | null {
  const baseUrl = door.baseUrl === undefined ? apiUrl() : door.baseUrl;
  const session = door.session === undefined ? loadSession() : door.session;
  if (baseUrl === null || session === null) {
    return null;
  }
  return { baseUrl, session, options: { fetchFn: door.fetchFn, key: door.key } };
}

/** The user of the account that is in: `id` of whom the phone's published
 * recipes are kept by; null with nobody signed in. */
export function signedInOwner(door: RecipeDoor = {}): number | null {
  return opened(door)?.session.user.id ?? null;
}

async function photoOfPhone(name: string): Promise<string | null> {
  try {
    const file = new File(Paths.document, name);
    return file.exists ? await file.base64() : null;
  } catch {
    return null;
  }
}

/** A food of the user's as the line the others read. */
export function ownFoodLine(name: string, grams: number): string {
  return `${name}, ${grams} g`;
}

/**
 * `recipe` as its post carries it; null for one still missing something
 * (myRecipes.ts, `missingOf`). A food of the app's table stays a key and
 * its grams; a food of the user's becomes a line with its name and grams;
 * a line typed by hand stays as it is. No field but the recipe's own, and
 * never a number of calories.
 */
export function postedOf(recipe: MyRecipe): RecipePosted | null {
  const whole = tidied(recipe);
  if (missingOf(whole).length > 0 || whole.group === null) {
    return null;
  }
  const ingredients: RecipePostedIngredient[] = [];
  for (const ingredient of whole.ingredients) {
    if (isTextIngredient(ingredient)) {
      ingredients.push({ text: ingredient.text });
    } else if (ingredient.ownName === undefined && tableFood(ingredient.key) !== null) {
      ingredients.push({ key: ingredient.key, grams: ingredient.grams });
    } else if (ingredient.ownName !== undefined) {
      ingredients.push({ text: ownFoodLine(ingredient.ownName, ingredient.grams) });
    }
  }
  if (ingredients.length === 0) {
    return null;
  }
  return {
    name: whole.name,
    group: whole.group,
    servings: whole.servings,
    prep_min: whole.prepMin,
    cook_min: whole.cookMin,
    language: whole.language,
    ingredients,
    steps: [...whole.steps],
  };
}

/** Whether `recipe` has a food of the user's: published, it is a line of
 * text, and the others' calories do not count it. */
export function hasOwnFoods(recipe: MyRecipe): boolean {
  return recipe.ingredients.some(
    (ingredient) => !isTextIngredient(ingredient) && ingredient.ownName !== undefined,
  );
}

/** Whether the others see the recipe: its post has its cover. */
export function isOnMuw(published: PublishedRecipe | null): boolean {
  return published !== null && published.photos.length > 0;
}

/** Whether `recipe` is not what MuW shows any more: its words or its
 * photos changed on the phone after it was sent. */
export function changedSince(recipe: MyRecipe, published: PublishedRecipe): boolean {
  const posted = postedOf(recipe);
  if (posted === null) {
    return false;
  }
  return (
    JSON.stringify(posted) !== published.sent ||
    recipe.photos.length !== published.photos.length ||
    recipe.photos.some((name, index) => published.photos[index] !== name)
  );
}

export type PublishOutcome =
  /** On MuW, whole: every photo went. */
  | { kind: "published"; post: MyRecipePost }
  /** On MuW with its cover, but a later photo did not go. */
  | { kind: "photo_left"; post: MyRecipePost }
  | { kind: "not_signed_in" }
  /** Something of the recipe is missing, or it has no photo. */
  | { kind: "incomplete" }
  /** Not on MuW, and why, in words. */
  | { kind: "failed"; problem: string };

function failed<T>(
  outcome: AccountOutcome<T>,
): Extract<PublishOutcome, { kind: "failed" }> {
  return {
    kind: "failed",
    problem:
      recipePostProblem(outcome) ?? t("The recipe could not be published. Try again."),
  };
}

/**
 * Sends `recipe` to MuW: the words, then the photos that are not there
 * yet, by place, then the places it no longer has are emptied. What went
 * is kept at every step (publishedRecipes.ts), so a second try sends only
 * what is left and never makes a second post.
 */
export async function publishRecipe(
  recipe: MyRecipe,
  door: RecipeDoor = {},
): Promise<PublishOutcome> {
  const open = opened(door);
  if (open === null) {
    return { kind: "not_signed_in" };
  }
  const posted = postedOf(recipe);
  if (posted === null || recipe.photos.length === 0) {
    return { kind: "incomplete" };
  }
  const { baseUrl, session, options } = open;
  const owner = session.user.id;
  const before = publishedOf(recipe.id, owner);
  const key = before?.key ?? (door.makeKey ?? (() => gymKey(Date.now())))();
  const readPhoto = door.readPhoto ?? photoOfPhone;

  const saved = await saveRecipePost(baseUrl, session.token, key, posted, options);
  if (saved.kind !== "ok") {
    return failed(saved);
  }
  let post = saved.value;
  // What MuW has by place, as far as this phone knows.
  const there = [...(before?.photos ?? [])];
  const keep = () =>
    keepPublished({
      id: recipe.id,
      owner,
      key,
      postId: post.id,
      sent: JSON.stringify(posted),
      photos: there.slice(0, recipe.photos.length),
    });
  keep();

  let left = false;
  for (let index = 0; index < recipe.photos.length; index += 1) {
    const name = recipe.photos[index];
    if (there[index] === name) {
      continue;
    }
    const image = await readPhoto(name);
    const sent =
      image === null
        ? null
        : await saveRecipePostPhoto(
            baseUrl,
            session.token,
            key,
            index + 1,
            image,
            options,
          );
    if (sent === null || sent.kind !== "ok") {
      // The places after this one stay as they were: a hole would move
      // the cover.
      there.length = Math.min(there.length, index);
      keep();
      if (index === 0) {
        return sent === null
          ? {
              kind: "failed",
              problem: t("The recipe could not be published. Try again."),
            }
          : failed(sent);
      }
      left = true;
      break;
    }
    post = sent.value;
    there[index] = name;
    keep();
  }
  if (!left && before !== null) {
    // Sent before: the places the recipe no longer has are emptied,
    // whatever they held (an empty one answers 404, which is as good).
    for (let n = recipe.photos.length + 1; n <= RECIPE_PHOTO_PLACES; n += 1) {
      await removeRecipePostPhoto(baseUrl, session.token, key, n, options);
    }
    there.length = recipe.photos.length;
    keep();
  }
  return left ? { kind: "photo_left", post } : { kind: "published", post };
}

/**
 * «Remove from MuW»: the post and its photos leave the server; the recipe
 * stays on the phone. Null when it is gone (or was never there), else why
 * not, in words.
 */
export async function unpublishRecipe(
  id: string,
  door: RecipeDoor = {},
): Promise<string | null> {
  const open = opened(door);
  if (open === null) {
    return t("Log in to publish your recipe.");
  }
  const { baseUrl, session, options } = open;
  const published = publishedOf(id, session.user.id);
  if (published === null) {
    return null;
  }
  const removed = await removeRecipePost(
    baseUrl,
    session.token,
    published.key,
    options,
  );
  if (removed.kind !== "ok") {
    // Not «could not be published»: this is a removal.
    return networkOrSession(removed) ?? accountProblem(removed);
  }
  forgetPublished(id, session.user.id);
  return null;
}

/** What the account has said of the rules of the recipes. */
export type RulesAnswer =
  | { kind: "accepted" }
  | { kind: "not_yet" }
  | { kind: "not_signed_in" }
  | { kind: "failed"; problem: string };

function rulesAnswer(
  outcome: AccountOutcome<{ accepted_at: string | null }>,
): RulesAnswer {
  if (outcome.kind === "ok") {
    return { kind: outcome.value.accepted_at === null ? "not_yet" : "accepted" };
  }
  return {
    kind: "failed",
    problem: networkOrSession(outcome) ?? accountProblem(outcome),
  };
}

/** Whether the account already accepted the rules: the sheet shows once. */
export async function recipeRules(door: RecipeDoor = {}): Promise<RulesAnswer> {
  const open = opened(door);
  if (open === null) {
    return { kind: "not_signed_in" };
  }
  return rulesAnswer(
    await fetchRecipeRules(open.baseUrl, open.session.token, open.options),
  );
}

/** «I agree»: the account accepts the rules, kept by the API. */
export async function agreeToRecipeRules(door: RecipeDoor = {}): Promise<RulesAnswer> {
  const open = opened(door);
  if (open === null) {
    return { kind: "not_signed_in" };
  }
  return rulesAnswer(
    await acceptRecipeRules(open.baseUrl, open.session.token, open.options),
  );
}
