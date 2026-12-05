import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import type { CommunityRecipes, RecipePosted } from "@shaperoute/shared-types";

import { perServing, tableFood } from "../recipeMath";
import {
  postedHasUncounted,
  postedNumbers,
  postedPortions,
  shownIngredients,
} from "./postedRecipe";

// A member's recipe as this phone counts it (TASK-564 part C1): the API
// sends no number, the phone counts the ingredients of its own table and
// shows the written ones without counting them.

const RISOTTO: RecipePosted = (list as CommunityRecipes).recipes[0].recipe;
const RICE = tableFood("usda-168877")!;

test("the ingredients of the table are counted, the written ones are not", () => {
  const portions = postedPortions(RISOTTO);
  expect(portions.map((portion) => [portion.food.key, portion.grams])).toEqual([
    ["usda-168877", 160],
    ["usda-173430", 20],
    ["usda-170848", 30],
  ]);
  expect(postedNumbers(RISOTTO)).toEqual(perServing(portions, 2));
  expect(postedNumbers(RISOTTO)!.kcal).toBeGreaterThan(0);
  expect(postedHasUncounted(RISOTTO)).toBe(true);
});

test("a recipe of written lines only has no numbers", () => {
  const written: RecipePosted = {
    ...RISOTTO,
    ingredients: [{ text: "Two eggs" }, { text: "A pinch of salt" }],
  };
  expect(postedPortions(written)).toEqual([]);
  expect(postedNumbers(written)).toBeNull();
  expect(postedHasUncounted(written)).toBe(true);
});

test("a recipe of the table's foods only has nothing left out", () => {
  const counted: RecipePosted = {
    ...RISOTTO,
    ingredients: [{ key: RICE.key, grams: 160 }],
  };
  expect(postedHasUncounted(counted)).toBe(false);
});

test("a food this phone's table does not have is neither counted nor shown", () => {
  const newer: RecipePosted = {
    ...RISOTTO,
    ingredients: [
      { key: RICE.key, grams: 160 },
      { key: "usda-0", grams: 50 },
    ],
  };
  expect(postedPortions(newer)).toHaveLength(1);
  expect(postedHasUncounted(newer)).toBe(true);
  expect(shownIngredients(newer, 2)).toHaveLength(1);
});

test("the grams follow the servings shown, the written lines stay as they are", () => {
  expect(shownIngredients(RISOTTO, 2)[0]).toEqual({
    kind: "food",
    portion: { food: RICE, grams: 160 },
  });
  const forFour = shownIngredients(RISOTTO, 4);
  expect(
    forFour.map((one) => (one.kind === "food" ? one.portion.grams : one.text)),
  ).toEqual([
    320,
    40,
    60,
    "The zest and juice of one lemon",
    "A litre of vegetable stock",
  ]);
  // Never less than a gram.
  const forOne = shownIngredients(
    { ...RISOTTO, servings: 24, ingredients: [{ key: RICE.key, grams: 5 }] },
    1,
  );
  expect(forOne).toEqual([{ kind: "food", portion: { food: RICE, grams: 1 } }]);
});
