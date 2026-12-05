import assert from "node:assert/strict";
import { test } from "node:test";

import community from "../fixtures/community-recipes.json" with { type: "json" };
import mine from "../fixtures/my-recipe-post.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import request from "../fixtures/recipe-post-request.json" with { type: "json" };
import {
  type CommunityRecipes,
  type DrawingSource,
  isFoodIngredient,
  type MyRecipePost,
  RECIPE_PHOTO_PLACES,
  RECIPE_POST_GROUPS,
  RECIPE_POST_LIMITS,
  RECIPE_SOURCE,
  RECIPES_READ,
  type RecipePosted,
  type RecipePostRequest,
} from "../src/index.ts";

// The same JSON is validated by the API's test_recipe_posts.py (TASK-564
// part A, ADR-0442).
const sent = request as RecipePostRequest;
const kept = mine as MyRecipePost;
const listed = community as CommunityRecipes;

/** Every key of a value, however deep. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
}

test("a recipe posted is the recipe alone: who sees it is never said", () => {
  assert.deepEqual(Object.keys(sent), ["recipe"]);
  assert.deepEqual(Object.keys(sent.recipe).sort(), [
    "cook_min",
    "group",
    "ingredients",
    "language",
    "name",
    "prep_min",
    "servings",
    "steps",
  ]);
  assert.ok((RECIPE_POST_GROUPS as readonly string[]).includes(sent.recipe.group));
});

test("its ingredients are foods of the table with their grams, or lines by hand", () => {
  const foods = sent.recipe.ingredients.filter(isFoodIngredient);
  const typed = sent.recipe.ingredients.filter((one) => !isFoodIngredient(one));
  assert.equal(foods.length, 3);
  assert.equal(typed.length, 2);
  for (const food of foods) {
    assert.deepEqual(Object.keys(food).sort(), ["grams", "key"]);
    assert.ok(Number.isInteger(food.grams) && food.grams <= RECIPE_POST_LIMITS.grams);
    assert.ok(!food.key.startsWith("own-"));
  }
  for (const line of typed) {
    assert.deepEqual(Object.keys(line), ["text"]);
  }
});

test("no number of calories is in a recipe, sent or answered", () => {
  const recipes: RecipePosted[] = [
    sent.recipe,
    kept.recipe,
    ...listed.recipes.map((one) => one.recipe),
  ];
  for (const recipe of recipes) {
    for (const key of keysOf(recipe)) {
      assert.doesNotMatch(key, /kcal|calor|protein|carb|fat|macro/i);
    }
  }
});

test("its owner reads the recipe as it was sent, its id and its photos", () => {
  assert.deepEqual(kept.recipe, sent.recipe);
  assert.match(kept.id, /^[0-9a-f-]{36}$/);
  assert.ok(kept.published_at !== null && !Number.isNaN(Date.parse(kept.published_at)));
  assert.ok(kept.photos.length >= 1 && kept.photos.length <= RECIPE_PHOTO_PLACES);
  assert.equal(kept.photos[0]?.n, 1);
});

test("«Community recipes» answers the recipe whole, its author and a cursor", () => {
  assert.equal(listed.recipes.length, 2);
  for (const one of listed.recipes) {
    assert.deepEqual(Object.keys(one.author).sort(), ["public_id", "username"]);
    assert.ok(one.photos.length >= 1 && one.photos.length <= RECIPE_PHOTO_PLACES);
    assert.ok(one.recipe.steps.length >= 1 && one.recipe.ingredients.length >= 1);
  }
  // Asked with `language=en`: the English one first, though published before.
  assert.deepEqual(
    listed.recipes.map((one) => one.recipe.language),
    ["en", "it"],
  );
  assert.ok(listed.next !== null);
  assert.match(listed.next, /^[01]-\d{1,17}-[0-9a-f]{32}$/);
  // The times not said are answered null.
  assert.equal(listed.recipes[1]?.recipe.prep_min, null);
});

test("`recipes` is a kind an app may read, and `recipe` a source of a drawing", () => {
  const source: DrawingSource = RECIPE_SOURCE;
  assert.equal(source, "recipe");
  assert.ok(reads.kinds.includes(RECIPES_READ));
  assert.equal(reads.kinds.indexOf(RECIPES_READ), reads.kinds.indexOf("routines") + 1);
  // The server goes out first (part A): the app says it from part C1 on.
  assert.ok(!reads.this_app.split(",").includes(RECIPES_READ));
});
