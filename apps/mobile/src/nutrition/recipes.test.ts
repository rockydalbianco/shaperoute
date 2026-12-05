import { foodName } from "./foods";
import {
  perServing,
  recipePortions,
  servingsOf,
  SERVINGS,
  tableFood,
} from "./recipeMath";
import { RECIPE_GROUPS, RECIPES, recipeOf } from "./recipes";

// The numbers of a serving the user read and approved (2026-11-27), made
// by a script from the same food table: the app must give the same. One
// difference: the eggs are 412.5 kcal a serving, and the script's Python
// rounds a half to the even number (412) where the app, as in the diary,
// rounds it up (413).
const APPROVED: readonly (readonly [string, number, number, number, number])[] = [
  ["porridge-banana-walnuts", 532, 18, 79, 18],
  ["greek-yogurt-berries-granola", 456, 22, 52, 19],
  ["scrambled-eggs-wholemeal-toast", 413, 24, 30, 22],
  ["pasta-tomato", 463, 17, 74, 12],
  ["rice-salad", 487, 21, 67, 14],
  ["chicken-rice-broccoli", 526, 37, 67, 12],
  ["salmon-potatoes-green-beans", 522, 32, 45, 25],
  ["lentil-soup", 451, 22, 73, 9],
  ["courgette-frittata", 330, 23, 8, 23],
  ["couscous-chickpeas-vegetables", 564, 20, 92, 14],
  ["caprese-bread", 628, 34, 35, 39],
  ["hummus-pita-carrots", 282, 10, 40, 10],
];

// The twenty-four TASK-563 added (the user's list of 2026-12-05), with the
// numbers of a serving the app counts from the food table.
const ADDED: readonly (readonly [string, number, number, number, number])[] = [
  ["wholemeal-pasta-courgettes-prawns", 465, 33, 65, 11],
  ["pasta-chickpeas", 528, 20, 88, 12],
  ["minestrone", 362, 13, 61, 9],
  ["mushroom-risotto", 441, 14, 72, 11],
  ["barley-salad-feta", 465, 14, 63, 19],
  ["pumpkin-soup", 341, 11, 54, 11],
  ["wholemeal-pasta-broccoli-anchovies", 441, 20, 73, 12],
  ["spaghetti-clams", 431, 22, 63, 9],
  ["baked-cod-tomatoes-olives", 309, 32, 20, 12],
  ["lemon-turkey-salad", 309, 39, 16, 10],
  ["tofu-vegetable-stir-fry", 366, 31, 21, 21],
  ["sea-bass-papillote-potatoes", 404, 33, 39, 13],
  ["tagliata-rocket-parmesan", 417, 36, 7, 27],
  ["eggs-tomato-wholemeal-bread", 475, 26, 47, 21],
  ["chicken-pepper-skewers", 304, 36, 14, 12],
  ["octopus-potato-salad", 497, 49, 44, 13],
  ["baked-apples-walnuts", 191, 2, 39, 5],
  ["wholemeal-banana-bread", 184, 6, 23, 8],
  ["greek-yogurt-cocoa-mousse", 182, 18, 24, 4],
  ["yogurt-cheesecake-jar", 255, 16, 35, 6],
  ["banana-cocoa-nice-cream", 186, 5, 39, 4],
  ["oat-banana-cookies", 161, 4, 28, 4],
  ["pear-oat-crumble", 261, 5, 43, 9],
  ["chia-cocoa-pudding", 222, 10, 29, 10],
];

// The list, group by group: breakfast, first courses, main courses,
// desserts, snacks. The twelve first recipes kept their ids.
const ORDER = [
  "porridge-banana-walnuts",
  "greek-yogurt-berries-granola",
  "scrambled-eggs-wholemeal-toast",
  "pasta-tomato",
  "rice-salad",
  "lentil-soup",
  "couscous-chickpeas-vegetables",
  "wholemeal-pasta-courgettes-prawns",
  "pasta-chickpeas",
  "minestrone",
  "mushroom-risotto",
  "barley-salad-feta",
  "pumpkin-soup",
  "wholemeal-pasta-broccoli-anchovies",
  "spaghetti-clams",
  "chicken-rice-broccoli",
  "salmon-potatoes-green-beans",
  "courgette-frittata",
  "caprese-bread",
  "baked-cod-tomatoes-olives",
  "lemon-turkey-salad",
  "tofu-vegetable-stir-fry",
  "sea-bass-papillote-potatoes",
  "tagliata-rocket-parmesan",
  "eggs-tomato-wholemeal-bread",
  "chicken-pepper-skewers",
  "octopus-potato-salad",
  "baked-apples-walnuts",
  "wholemeal-banana-bread",
  "greek-yogurt-cocoa-mousse",
  "yogurt-cheesecake-jar",
  "banana-cocoa-nice-cream",
  "oat-banana-cookies",
  "pear-oat-crumble",
  "chia-cocoa-pudding",
  "hummus-pita-carrots",
];

test("the recipes the user approved, in the order of the list", () => {
  expect(RECIPES.map((recipe) => recipe.id)).toEqual(ORDER);
  expect([...APPROVED, ...ADDED].map(([id]) => id).sort()).toEqual([...ORDER].sort());
});

test("the five groups, as the user chose them (TASK-563)", () => {
  expect(RECIPE_GROUPS).toEqual(["breakfast", "first", "second", "desserts", "snacks"]);
  const ids = (group: string) =>
    RECIPES.filter((recipe) => recipe.group === group).map((recipe) => recipe.id);
  expect(ids("first").slice(0, 4)).toEqual([
    "pasta-tomato",
    "rice-salad",
    "lentil-soup",
    "couscous-chickpeas-vegetables",
  ]);
  expect(ids("second").slice(0, 4)).toEqual([
    "chicken-rice-broccoli",
    "salmon-potatoes-green-beans",
    "courgette-frittata",
    "caprese-bread",
  ]);
  for (const group of ["first", "second", "desserts"]) {
    expect(ids(group).length).toBeGreaterThanOrEqual(8);
  }
});

const OLIVE_OIL = "usda-171413";
const SWEETENERS = ["usda-169640", "usda-169661"]; // honey, maple syrup
const WHITE_SUGAR = ["usda-169655", "usda-168833"]; // sugar, brown sugar

test.each(ADDED.map(([id]) => [id]))(
  "«%s» keeps to MuW's rules for the light recipes (TASK-563)",
  (id) => {
    const recipe = recipeOf(id)!;
    const numbers = perServing(recipePortions(recipe), recipe.servings)!;
    expect(numbers.kcal).toBeLessThanOrEqual(recipe.group === "desserts" ? 300 : 600);
    const gramsOf = (keys: readonly string[]) =>
      recipe.ingredients
        .filter((ingredient) => keys.includes(ingredient.key))
        .reduce((sum, ingredient) => sum + ingredient.grams, 0) / recipe.servings;
    expect(gramsOf([OLIVE_OIL])).toBeLessThanOrEqual(10);
    expect(gramsOf(SWEETENERS)).toBeLessThanOrEqual(10);
    expect(gramsOf(WHITE_SUGAR)).toBe(0);
  },
);

test("no two recipes share an id", () => {
  const ids = RECIPES.map((recipe) => recipe.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test.each([...APPROVED, ...ADDED])(
  "«%s»: a serving is %i kcal, %i g protein, %i g carbs, %i g fat",
  (id, kcal, protein, carbs, fat) => {
    const recipe = recipeOf(id)!;
    const numbers = perServing(recipePortions(recipe), recipe.servings);
    expect(numbers).toEqual({
      kcal,
      macros: { proteinG: protein, carbsG: carbs, fatG: fat, complete: true },
    });
  },
);

test.each(RECIPES.map((recipe) => [recipe.id, recipe] as const))(
  "«%s» is made of foods of the table, with whole grams",
  (_id, recipe) => {
    expect(recipe.ingredients.length).toBeGreaterThan(0);
    for (const { key, grams } of recipe.ingredients) {
      expect(tableFood(key)).not.toBeNull();
      expect(Number.isInteger(grams)).toBe(true);
      expect(grams).toBeGreaterThan(0);
    }
    const keys = recipe.ingredients.map((ingredient) => ingredient.key);
    expect(new Set(keys).size).toBe(keys.length);
  },
);

test.each(RECIPES.map((recipe) => [recipe.id, recipe] as const))(
  "«%s» has a group, servings, times, a name and steps",
  (_id, recipe) => {
    expect(RECIPE_GROUPS).toContain(recipe.group);
    expect(servingsOf(recipe.servings)).toBe(recipe.servings);
    expect(recipe.prepMin).toBeGreaterThan(0);
    expect(recipe.cookMin).toBeGreaterThanOrEqual(0);
    expect(foodName(recipe.name)).toBe(recipe.name);
    expect(recipe.steps.length).toBeGreaterThan(0);
  },
);

test("every group has a recipe", () => {
  for (const group of RECIPE_GROUPS) {
    expect(RECIPES.some((recipe) => recipe.group === group)).toBe(true);
  }
});

test("a recipe is for no more servings than the app lets one choose", () => {
  for (const recipe of RECIPES) {
    expect(recipe.servings).toBeLessThanOrEqual(SERVINGS.max);
  }
});

test("there is no recipe with an id MuW does not have", () => {
  expect(recipeOf("lasagne")).toBeNull();
});
