import { BASE_LANGUAGE, isLanguage, type Language } from "../../i18n/languages";
import type { Food } from "../foods";
import { gramsOf, type Portion } from "../plan";
import { perServing, type ServingNumbers, servingsOf, tableFood } from "../recipeMath";

/**
 * A recipe the user writes (TASK-564 part B, ADR-0442): its name, its
 * group, for how many it is, the ingredients, the steps and up to four
 * photos. It is kept on this phone only (myRecipesStore.ts); publishing it
 * is part C1, and what is kept here is close to what a published recipe
 * is, so nothing is lost on the way.
 *
 * Like a recipe of MuW (recipes.ts), **no number of calories is written
 * here**: an ingredient is a food by its key with its grams, and the app
 * counts a serving from the foods each time (recipeMath.ts). An ingredient
 * the food list does not have is a line typed by hand, which is shown and
 * never counted.
 *
 * A recipe is written a field at a time and kept at every change, so one
 * still missing something is here too: a draft (`missingOf`).
 */

/** The groups a recipe can be in, in the order they are shown: the five of
 * MuW's own recipes after TASK-563, which was not in `main` when this was
 * written. Part C1 takes them from recipes.ts. */
export const MY_RECIPE_GROUPS = [
  "breakfast",
  "first",
  "second",
  "desserts",
  "snacks",
] as const;

export type MyRecipeGroup = (typeof MY_RECIPE_GROUPS)[number];

/** What a recipe holds at most, and how long a text of it is: never more
 * than the server takes for a published one (part A, recipe_posts.py), so
 * a recipe written here can always be published as it is. */
export const MY_RECIPE = {
  nameMax: 60,
  ingredientsMax: 40,
  /** A line typed by hand. */
  textMax: 80,
  stepsMax: 30,
  stepMax: 500,
  photosMax: 4,
  /** Minutes of preparation or of cooking. */
  minutesMax: 1440,
  /** The servings of a recipe just started. */
  servings: 2,
} as const;

/**
 * So many grams of a food, for all the servings. `key` is the food's own:
 * of the app's table («usda-…»), or of the user's foods («own-12»), one
 * written by hand or read from a barcode. The second kind carries
 * `ownName`, the food's name as the user wrote it: another phone has no
 * such food, so a published recipe gives it as a line of text (part C1),
 * and here it still says what it was once the food is deleted.
 */
export type ListIngredient = {
  readonly key: string;
  /** Whole grams. */
  readonly grams: number;
  readonly ownName?: string;
};

/** An ingredient typed by hand («a pinch of salt»): shown, never counted. */
export type TextIngredient = { readonly text: string };

export type MyIngredient = ListIngredient | TextIngredient;

export function isTextIngredient(
  ingredient: MyIngredient,
): ingredient is TextIngredient {
  return "text" in ingredient;
}

export type MyRecipe = {
  /** Its name among the user's recipes («mine-3»), never given twice. */
  readonly id: string;
  /** As typed; empty until the user writes it. */
  readonly name: string;
  /** Null until the user chooses it. */
  readonly group: MyRecipeGroup | null;
  /** How many the ingredients are for. */
  readonly servings: number;
  /** Minutes of preparation and of cooking; null when not said. */
  readonly prepMin: number | null;
  readonly cookMin: number | null;
  /** The app's language when the recipe was started: a recipe is not
   * translated, and the list of everyone's shows the reader's first. */
  readonly language: Language;
  readonly ingredients: readonly MyIngredient[];
  /** As typed, one text a step; an empty one is a step not written yet. */
  readonly steps: readonly string[];
  /** The names of its photos on this phone (myRecipesStore.ts), in the
   * order they are shown: the first is the cover. */
  readonly photos: readonly string[];
};

const ID = /^mine-(\d+)$/;

/** The id of the user's recipe number `n`. */
export function myRecipeId(n: number): string {
  return `mine-${Math.max(1, Math.floor(n))}`;
}

/** The number in `id`; null when it is not the id of a user's recipe. */
export function myRecipeNumber(id: unknown): number | null {
  const found = typeof id === "string" ? ID.exec(id) : null;
  return found === null ? null : Number(found[1]);
}

const PHOTO = /^nutrition-my-recipe-(mine-\d+)-(\d+)\.jpg$/;

/** The file of a photo of the recipe `id`, added at `at` (milliseconds). */
export function myRecipePhotoName(id: string, at: number): string {
  return `nutrition-my-recipe-${id}-${Math.max(0, Math.floor(at))}.jpg`;
}

/** The recipe a photo's name says; null when `name` is not the name of a
 * recipe's photo (so nothing else is ever read or removed by it). */
export function recipeOfPhoto(name: unknown): string | null {
  const found = typeof name === "string" ? PHOTO.exec(name) : null;
  return found === null ? null : found[1];
}

/** A recipe just started: nothing written, in the app's language. */
export function newMyRecipe(id: string, language: Language): MyRecipe {
  return {
    id,
    name: "",
    group: null,
    servings: MY_RECIPE.servings,
    prepMin: null,
    cookMin: null,
    language,
    ingredients: [],
    steps: [],
    photos: [],
  };
}

function isGroup(value: unknown): value is MyRecipeGroup {
  return (MY_RECIPE_GROUPS as readonly unknown[]).includes(value);
}

/** A text as it is kept while it is typed: whole, to its longest. */
function typed(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** Minutes as they are kept: whole, null when not said or not minutes. */
export function minutesOf(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null;
  }
  return value >= 0 && value <= MY_RECIPE.minutesMax ? value : null;
}

/** What of `data` is an ingredient; null when it does not read. Only its
 * own fields are kept: a number of calories written beside them is not. */
export function ingredientFrom(data: unknown): MyIngredient | null {
  if (typeof data !== "object" || data === null) {
    return null;
  }
  const raw = data as Record<string, unknown>;
  if (typeof raw.text === "string") {
    const text = raw.text.trim().replace(/\s+/g, " ").slice(0, MY_RECIPE.textMax);
    return text === "" ? null : { text };
  }
  const grams = gramsOf(raw.grams);
  if (typeof raw.key !== "string" || raw.key === "" || grams === null) {
    return null;
  }
  const ownName = typeof raw.ownName === "string" ? raw.ownName.trim() : "";
  return ownName === ""
    ? { key: raw.key, grams }
    : { key: raw.key, grams, ownName: ownName.slice(0, MY_RECIPE.nameMax) };
}

/** What of `data` is a recipe of the user's; null without an id of one. A
 * field that does not read is as new, an ingredient or a photo that does
 * not read is left out, and nothing but a recipe's own fields is kept. */
export function myRecipeFrom(data: unknown): MyRecipe | null {
  if (typeof data !== "object" || data === null) {
    return null;
  }
  const raw = data as Record<string, unknown>;
  const id = raw.id;
  if (typeof id !== "string" || myRecipeNumber(id) === null) {
    return null;
  }
  const ingredients: MyIngredient[] = [];
  for (const item of Array.isArray(raw.ingredients) ? raw.ingredients : []) {
    const ingredient = ingredientFrom(item);
    if (ingredient !== null && ingredients.length < MY_RECIPE.ingredientsMax) {
      ingredients.push(ingredient);
    }
  }
  const steps = (Array.isArray(raw.steps) ? raw.steps : [])
    .filter((step): step is string => typeof step === "string")
    .slice(0, MY_RECIPE.stepsMax)
    .map((step) => step.slice(0, MY_RECIPE.stepMax));
  const photos: string[] = [];
  for (const name of Array.isArray(raw.photos) ? raw.photos : []) {
    if (
      typeof name === "string" &&
      recipeOfPhoto(name) === id &&
      !photos.includes(name) &&
      photos.length < MY_RECIPE.photosMax
    ) {
      photos.push(name);
    }
  }
  return {
    id,
    name: typed(raw.name, MY_RECIPE.nameMax),
    group: isGroup(raw.group) ? raw.group : null,
    servings: servingsOf(raw.servings) ?? MY_RECIPE.servings,
    prepMin: minutesOf(raw.prepMin),
    cookMin: minutesOf(raw.cookMin),
    language: isLanguage(raw.language) ? raw.language : BASE_LANGUAGE,
    ingredients,
    steps,
    photos,
  };
}

/** `grams` of `food` as an ingredient; null when the grams are not a
 * portion's. A food of the user's is marked with its name. */
export function ingredientOf(food: Food, grams: number): ListIngredient | null {
  const kept = gramsOf(grams);
  if (kept === null) {
    return null;
  }
  return food.source === "table"
    ? { key: food.key, grams: kept }
    : { key: food.key, grams: kept, ownName: food.name };
}

/** The food of an ingredient on this phone: the table's, or one of the
 * user's `ownFoods`; null for a food this phone no longer has. */
export function foodOfIngredient(
  ingredient: ListIngredient,
  ownFoods: readonly Food[],
): Food | null {
  return (
    tableFood(ingredient.key) ??
    ownFoods.find((food) => food.key === ingredient.key) ??
    null
  );
}

/** The ingredients of `recipe` that are counted, as portions of their
 * foods, for all its servings: a line typed by hand has no numbers, and a
 * food this phone no longer has is left out. */
export function myRecipePortions(
  recipe: MyRecipe,
  ownFoods: readonly Food[],
): readonly Portion[] {
  const portions: Portion[] = [];
  for (const ingredient of recipe.ingredients) {
    if (isTextIngredient(ingredient)) {
      continue;
    }
    const food = foodOfIngredient(ingredient, ownFoods);
    if (food !== null) {
      portions.push({ food, grams: ingredient.grams });
    }
  }
  return portions;
}

/** What a serving of `recipe` holds, counted now from the foods (an
 * estimate, like every number of «Nutrition»); null when nothing of it is
 * counted. */
export function myRecipeNumbers(
  recipe: MyRecipe,
  ownFoods: readonly Food[],
): ServingNumbers | null {
  return perServing(myRecipePortions(recipe, ownFoods), recipe.servings);
}

/** Whether `recipe` has an ingredient its numbers do not count: then the
 * page says the calories are of the list's ingredients only. */
export function hasUncounted(recipe: MyRecipe, ownFoods: readonly Food[]): boolean {
  return myRecipePortions(recipe, ownFoods).length < recipe.ingredients.length;
}

/** What a recipe must have to be saved whole (the user's choice 3; the
 * servings always have a value). The cover is asked only to publish. */
export const REQUIRED = ["name", "group", "ingredient", "step"] as const;

export type RequiredField = (typeof REQUIRED)[number];

/** What `recipe` still misses, in the order of the guided steps; nothing
 * for a recipe that is whole. */
export function missingOf(recipe: MyRecipe): readonly RequiredField[] {
  const has: { readonly [R in RequiredField]: boolean } = {
    name: recipe.name.trim() !== "",
    group: recipe.group !== null,
    ingredient: recipe.ingredients.length > 0,
    step: recipe.steps.some((step) => step.trim() !== ""),
  };
  return REQUIRED.filter((field) => !has[field]);
}

/** A recipe still missing something: a draft. */
export function isDraft(recipe: MyRecipe): boolean {
  return missingOf(recipe).length > 0;
}

/** `recipe` as it is kept once the user is done writing: no spaces around
 * its name and its steps, and no step left empty. */
export function tidied(recipe: MyRecipe): MyRecipe {
  return {
    ...recipe,
    name: recipe.name.trim().replace(/\s+/g, " "),
    steps: recipe.steps.map((step) => step.trim()).filter((step) => step !== ""),
  };
}
