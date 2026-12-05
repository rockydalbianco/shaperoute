import type { Food } from "../foods";
import { perServing, tableFood } from "../recipeMath";
import {
  hasUncounted,
  ingredientFrom,
  ingredientOf,
  isDraft,
  minutesOf,
  missingOf,
  MY_RECIPE,
  MY_RECIPE_GROUPS,
  type MyRecipe,
  myRecipeFrom,
  myRecipeId,
  myRecipeNumber,
  myRecipeNumbers,
  myRecipePhotoName,
  myRecipePortions,
  newMyRecipe,
  recipeOfPhoto,
  tidied,
} from "./myRecipes";

// A recipe the user writes (TASK-564 part B): what is kept of it, what it
// still misses, and what a serving holds, counted from the foods.

const PASTA = tableFood("usda-169736")!; // Pasta, dry
const OIL = tableFood("usda-171413")!; // Olive oil

const SAUCE: Food = {
  key: "own-3",
  name: "Grandma's sauce",
  kcalPer100g: 80,
  proteinPer100g: 2,
  carbsPer100g: 9,
  fatPer100g: 4,
  source: "own",
};

function whole(): MyRecipe {
  return {
    ...newMyRecipe("mine-1", "it"),
    name: "Pasta della nonna",
    group: "first",
    servings: 2,
    ingredients: [{ key: PASTA.key, grams: 160 }],
    steps: ["Cuoci la pasta."],
  };
}

test("the groups are the five of MuW's recipes", () => {
  expect(MY_RECIPE_GROUPS).toEqual([
    "breakfast",
    "first",
    "second",
    "desserts",
    "snacks",
  ]);
});

test("a recipe just started has nothing written and misses everything", () => {
  const recipe = newMyRecipe(myRecipeId(4), "it");
  expect(recipe).toEqual({
    id: "mine-4",
    name: "",
    group: null,
    servings: MY_RECIPE.servings,
    prepMin: null,
    cookMin: null,
    language: "it",
    ingredients: [],
    steps: [],
    photos: [],
  });
  expect(missingOf(recipe)).toEqual(["name", "group", "ingredient", "step"]);
  expect(isDraft(recipe)).toBe(true);
});

test("an id is the id of a user's recipe or nothing", () => {
  expect(myRecipeNumber("mine-12")).toBe(12);
  expect(myRecipeNumber("pasta-tomato")).toBeNull();
  expect(myRecipeNumber(12)).toBeNull();
});

test("what a recipe misses is said field by field", () => {
  expect(missingOf(whole())).toEqual([]);
  expect(isDraft(whole())).toBe(false);
  expect(missingOf({ ...whole(), name: "   " })).toEqual(["name"]);
  expect(missingOf({ ...whole(), group: null })).toEqual(["group"]);
  expect(missingOf({ ...whole(), ingredients: [] })).toEqual(["ingredient"]);
  expect(missingOf({ ...whole(), steps: ["", "  "] })).toEqual(["step"]);
});

test("a line typed by hand is an ingredient too, and photos and times are not asked", () => {
  const recipe = { ...whole(), ingredients: [{ text: "a pinch of salt" }] };
  expect(missingOf(recipe)).toEqual([]);
  expect(recipe.photos).toEqual([]);
  expect(recipe.prepMin).toBeNull();
});

test("a food of the list moves the numbers of a serving", () => {
  const before = myRecipeNumbers(whole(), []);
  expect(before).toEqual(perServing([{ food: PASTA, grams: 160 }], 2));
  expect(before!.kcal).toBeGreaterThan(0);
  const more = {
    ...whole(),
    ingredients: [...whole().ingredients, ingredientOf(OIL, 20)!],
  };
  const after = myRecipeNumbers(more, []);
  expect(after!.kcal).toBeGreaterThan(before!.kcal);
  expect(after!.macros!.fatG).toBeGreaterThan(before!.macros!.fatG);
});

test("a line typed by hand does not move the numbers, and the recipe says so", () => {
  const before = myRecipeNumbers(whole(), []);
  const salted = {
    ...whole(),
    ingredients: [...whole().ingredients, { text: "400 g of grandma's sauce" }],
  };
  expect(myRecipeNumbers(salted, [])).toEqual(before);
  expect(hasUncounted(whole(), [])).toBe(false);
  expect(hasUncounted(salted, [])).toBe(true);
});

test("with only lines typed by hand there are no numbers", () => {
  const recipe = { ...whole(), ingredients: [{ text: "salt" }] };
  expect(myRecipeNumbers(recipe, [])).toBeNull();
});

test("a food of the user's is counted on this phone and marked with its name", () => {
  const ingredient = ingredientOf(SAUCE, 200)!;
  expect(ingredient).toEqual({ key: "own-3", grams: 200, ownName: "Grandma's sauce" });
  expect(ingredientOf(PASTA, 160)).toEqual({ key: PASTA.key, grams: 160 });
  expect(ingredientOf(PASTA, 0)).toBeNull();
  const recipe = { ...whole(), ingredients: [...whole().ingredients, ingredient] };
  expect(myRecipePortions(recipe, [SAUCE])).toEqual([
    { food: PASTA, grams: 160 },
    { food: SAUCE, grams: 200 },
  ]);
  expect(myRecipeNumbers(recipe, [SAUCE])!.kcal).toBe(
    myRecipeNumbers(whole(), [])!.kcal + 80,
  );
  expect(hasUncounted(recipe, [SAUCE])).toBe(false);
  // The food was deleted: the line stays, uncounted.
  expect(myRecipeNumbers(recipe, [])).toEqual(myRecipeNumbers(whole(), []));
  expect(hasUncounted(recipe, [])).toBe(true);
});

test("minutes are whole and within a day, or not said", () => {
  expect(minutesOf(0)).toBe(0);
  expect(minutesOf(45)).toBe(45);
  expect(minutesOf(2.5)).toBeNull();
  expect(minutesOf(-1)).toBeNull();
  expect(minutesOf(MY_RECIPE.minutesMax + 1)).toBeNull();
  expect(minutesOf("10")).toBeNull();
});

test("an ingredient that does not read is nothing", () => {
  expect(ingredientFrom(null)).toBeNull();
  expect(ingredientFrom({ key: "", grams: 10 })).toBeNull();
  expect(ingredientFrom({ key: PASTA.key, grams: 0 })).toBeNull();
  expect(ingredientFrom({ text: "   " })).toBeNull();
  expect(ingredientFrom({ text: "  a  pinch of salt " })).toEqual({
    text: "a pinch of salt",
  });
  expect(ingredientFrom({ text: "x".repeat(200) })).toEqual({
    text: "x".repeat(MY_RECIPE.textMax),
  });
});

test("what is read back is the recipe, as typed", () => {
  const recipe: MyRecipe = {
    ...whole(),
    name: "Pasta della ",
    prepMin: 5,
    cookMin: 12,
    ingredients: [
      { key: PASTA.key, grams: 160 },
      { key: "own-3", grams: 200, ownName: "Grandma's sauce" },
      { text: "a pinch of salt" },
    ],
    steps: ["Cuoci la pasta.", ""],
    photos: [myRecipePhotoName("mine-1", 1_764_900_000_000)],
  };
  expect(myRecipeFrom(JSON.parse(JSON.stringify(recipe)))).toEqual(recipe);
});

test("a field that does not read is as new, and what is not a recipe's is left out", () => {
  expect(myRecipeFrom(null)).toBeNull();
  expect(myRecipeFrom({ id: "pasta-tomato", name: "Pasta" })).toBeNull();
  const read = myRecipeFrom({
    id: "mine-2",
    name: 7,
    group: "main",
    servings: 40,
    prepMin: "5",
    cookMin: -3,
    language: "xx",
    ingredients: [{ key: PASTA.key, grams: 160 }, { nothing: true }, "pasta"],
    steps: ["Boil.", 4, null],
    photos: [
      myRecipePhotoName("mine-2", 10),
      myRecipePhotoName("mine-2", 10),
      myRecipePhotoName("mine-9", 11),
      "nutrition-plan.json",
    ],
  });
  expect(read).toEqual({
    ...newMyRecipe("mine-2", "en"),
    ingredients: [{ key: PASTA.key, grams: 160 }],
    steps: ["Boil."],
    photos: [myRecipePhotoName("mine-2", 10)],
  });
});

test("a recipe holds no more than its most", () => {
  const read = myRecipeFrom({
    id: "mine-1",
    name: "n".repeat(300),
    ingredients: Array.from({ length: 60 }, () => ({ key: PASTA.key, grams: 10 })),
    steps: Array.from({ length: 50 }, () => "s".repeat(2000)),
    photos: Array.from({ length: 9 }, (_, at) => myRecipePhotoName("mine-1", at)),
  })!;
  expect(read.name).toHaveLength(MY_RECIPE.nameMax);
  expect(read.ingredients).toHaveLength(MY_RECIPE.ingredientsMax);
  expect(read.steps).toHaveLength(MY_RECIPE.stepsMax);
  expect(read.steps[0]).toHaveLength(MY_RECIPE.stepMax);
  expect(read.photos).toHaveLength(MY_RECIPE.photosMax);
});

/** Every key of `value`, at any depth. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(keysOf);
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }
  return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
}

test("no number of calories is kept in a recipe", () => {
  // Even when one is handed in beside the fields, with a food carried whole.
  const read = myRecipeFrom({
    ...whole(),
    kcal: 520,
    kcalPerServing: 260,
    macros: { proteinG: 10, carbsG: 60, fatG: 4 },
    ingredients: [
      { key: PASTA.key, grams: 160, kcal: 570, food: PASTA },
      { key: "own-3", grams: 200, ownName: "Grandma's sauce", kcalPer100g: 80 },
      { text: "salt", kcal: 0 },
    ],
  })!;
  const keys = new Set(keysOf(read));
  expect([...keys].sort()).toEqual(
    [
      "cookMin",
      "grams",
      "group",
      "id",
      "ingredients",
      "key",
      "language",
      "name",
      "ownName",
      "photos",
      "prepMin",
      "servings",
      "steps",
      "text",
    ].sort(),
  );
  expect(JSON.stringify(read)).not.toMatch(/kcal|calor|protein|carb|fat/i);
});

test("a photo's name says its recipe, and nothing else is a photo", () => {
  const name = myRecipePhotoName("mine-3", 1_764_900_000_000.7);
  expect(name).toBe("nutrition-my-recipe-mine-3-1764900000000.jpg");
  expect(recipeOfPhoto(name)).toBe("mine-3");
  expect(recipeOfPhoto("nutrition-my-recipes.json")).toBeNull();
  expect(
    recipeOfPhoto("nutrition-photo-2026-12-03-lunch-1764760000000.jpg"),
  ).toBeNull();
  expect(recipeOfPhoto("../nutrition-my-recipe-mine-3-1.jpg")).toBeNull();
});

test("done writing, the name and the steps lose their spaces and the empty steps go", () => {
  const recipe = {
    ...whole(),
    name: "  Pasta   della nonna ",
    steps: [" Cuoci la pasta. ", "", "  ", "Scola."],
  };
  expect(tidied(recipe)).toEqual({
    ...whole(),
    name: "Pasta della nonna",
    steps: ["Cuoci la pasta.", "Scola."],
  });
});
