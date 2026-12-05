/**
 * The members' recipes (TASK-564 part C1, ADR-0442): the calls of
 * docs/API.md «Recipe posts» as the app makes them, and what it reads of
 * the answers.
 */
import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import myPost from "@shaperoute/shared-types/fixtures/my-recipe-post.json";
import request from "@shaperoute/shared-types/fixtures/recipe-post-request.json";
import type { MyRecipePost, RecipePostRequest } from "@shaperoute/shared-types";

import { SESSION_ENDED } from "../account/messages";
import { answers, apiError } from "../account/testing";
import {
  acceptRecipeRules,
  communityRecipesPath,
  fetchCommunityRecipes,
  fetchRecipeRules,
  isCommunityRecipe,
  isCommunityRecipes,
  isMyRecipePost,
  isRecipePhotoPlace,
  isRecipePosted,
  isRecipeRules,
  recipePostProblem,
  removeRecipePost,
  removeRecipePostPhoto,
  saveRecipePost,
  saveRecipePostPhoto,
  wordsRefused,
} from "./recipePosts";

const URL = "http://api";
const TOKEN = "the-token";
const KEY = "rc5m8q2w7x3k";
const REQUEST = request as RecipePostRequest;
const POST = myPost as MyRecipePost;
const via = (fetchFn: jest.Mock) => ({ fetchFn: fetchFn as unknown as typeof fetch });

/** What the n-th call asked: its address, its method and its body. */
function asked(fetchFn: jest.Mock, n = 0) {
  const [url, init] = fetchFn.mock.calls[n] as [string, RequestInit];
  return {
    url,
    method: init.method,
    body: typeof init.body === "string" ? (JSON.parse(init.body) as unknown) : null,
    headers: init.headers as Record<string, string>,
  };
}

test("the API's examples are what the app reads and sends", () => {
  expect(isCommunityRecipes(list)).toBe(true);
  expect(isMyRecipePost(POST)).toBe(true);
  expect(isRecipePosted(REQUEST.recipe)).toBe(true);
  // A recipe not public yet: sent, its first photo still to come.
  expect(isMyRecipePost({ ...POST, published_at: null, photos: [] })).toBe(true);
  expect(isRecipeRules({ accepted_at: null })).toBe(true);
  expect(isRecipeRules({ accepted_at: "2026-12-05T12:00:00Z" })).toBe(true);
});

test("an answer that is not a recipe is not read as one", () => {
  const recipe = REQUEST.recipe;
  expect(isRecipePosted({ ...recipe, group: "drinks" })).toBe(false);
  expect(isRecipePosted({ ...recipe, name: "" })).toBe(false);
  expect(isRecipePosted({ ...recipe, servings: 0 })).toBe(false);
  expect(isRecipePosted({ ...recipe, servings: 25 })).toBe(false);
  expect(isRecipePosted({ ...recipe, prep_min: -1 })).toBe(false);
  expect(isRecipePosted({ ...recipe, ingredients: [] })).toBe(false);
  expect(isRecipePosted({ ...recipe, steps: [] })).toBe(false);
  expect(
    isRecipePosted({ ...recipe, ingredients: [{ key: "usda-168877", grams: 0 }] }),
  ).toBe(false);
  expect(isRecipePosted({ ...recipe, ingredients: [{ text: "" }] })).toBe(false);
  // The minutes may be missing.
  expect(isRecipePosted({ ...recipe, prep_min: undefined, cook_min: null })).toBe(true);
  expect(isCommunityRecipe({ ...list.recipes[0], author: { username: "ada" } })).toBe(
    false,
  );
  expect(isCommunityRecipes({ recipes: [], next: null })).toBe(true);
  expect(isCommunityRecipes({ recipes: [{}], next: null })).toBe(false);
  expect(isCommunityRecipes({ recipes: [] })).toBe(false);
  expect(isRecipeRules({})).toBe(false);
  expect(isMyRecipePost({ ...POST, key: 3 })).toBe(false);
});

test("the photos of a recipe have four places", () => {
  expect([0, 1, 4, 5, 1.5].map(isRecipePhotoPlace)).toEqual([
    false,
    true,
    true,
    false,
    false,
  ]);
});

test("the rules are read and accepted on the account", async () => {
  const fetchFn = answers(
    { status: 200, body: { accepted_at: null } },
    { status: 200, body: { accepted_at: "2026-12-05T12:00:00Z" } },
  );
  expect(await fetchRecipeRules(URL, TOKEN, via(fetchFn))).toEqual({
    kind: "ok",
    value: { accepted_at: null },
  });
  expect(await acceptRecipeRules(URL, TOKEN, via(fetchFn))).toEqual({
    kind: "ok",
    value: { accepted_at: "2026-12-05T12:00:00Z" },
  });
  expect(asked(fetchFn, 0)).toMatchObject({
    url: `${URL}/me/recipe-rules`,
    method: "GET",
    body: null,
  });
  expect(asked(fetchFn, 1)).toMatchObject({
    url: `${URL}/me/recipe-rules`,
    method: "PUT",
  });
  expect(asked(fetchFn, 0).headers.Authorization).toBe(`Bearer ${TOKEN}`);
});

test("a recipe is sent with the phone's key, then its photos by place", async () => {
  const fetchFn = answers(
    { status: 200, body: { ...POST, published_at: null, photos: [] } },
    { status: 200, body: POST },
    { status: 204 },
    { status: 204 },
  );
  const saved = await saveRecipePost(URL, TOKEN, KEY, REQUEST.recipe, via(fetchFn));
  expect(saved.kind).toBe("ok");
  expect(asked(fetchFn, 0)).toMatchObject({
    url: `${URL}/me/recipe-posts/${KEY}`,
    method: "PUT",
    body: REQUEST,
  });
  const photo = await saveRecipePostPhoto(URL, TOKEN, KEY, 1, "QUJD", via(fetchFn));
  expect(photo).toEqual({ kind: "ok", value: POST });
  expect(asked(fetchFn, 1)).toMatchObject({
    url: `${URL}/me/recipe-posts/${KEY}/photos/1`,
    method: "PUT",
    body: { image: "QUJD" },
  });
  expect(await removeRecipePostPhoto(URL, TOKEN, KEY, 2, via(fetchFn))).toEqual({
    kind: "ok",
    value: null,
  });
  expect(asked(fetchFn, 2)).toMatchObject({
    url: `${URL}/me/recipe-posts/${KEY}/photos/2`,
    method: "DELETE",
  });
  expect(await removeRecipePost(URL, TOKEN, KEY, via(fetchFn))).toEqual({
    kind: "ok",
    value: null,
  });
  expect(asked(fetchFn, 3)).toMatchObject({
    url: `${URL}/me/recipe-posts/${KEY}`,
    method: "DELETE",
  });
});

test("what is sent of a recipe never has a calorie number", () => {
  expect(JSON.stringify(REQUEST)).not.toMatch(/kcal|calor|protein|carb|fat/i);
});

test("«Community recipes» is asked in the app's language, a group and a page at a time", async () => {
  expect(
    communityRecipesPath({ language: "it", group: null, limit: 4, cursor: null }),
  ).toBe("/recipes?language=it&limit=4");
  expect(
    communityRecipesPath({
      language: "en",
      group: "desserts",
      limit: 20,
      cursor: "0-17/9",
    }),
  ).toBe("/recipes?language=en&group=desserts&limit=20&cursor=0-17%2F9");
  const fetchFn = answers({ status: 200, body: list });
  const read = await fetchCommunityRecipes(
    URL,
    TOKEN,
    { language: "en", group: "first", limit: 20, cursor: null },
    via(fetchFn),
  );
  expect(read).toEqual({ kind: "ok", value: list });
  expect(asked(fetchFn)).toMatchObject({
    url: `${URL}/recipes?language=en&group=first&limit=20`,
    method: "GET",
  });
});

test("an answer that is not a list is no answer", async () => {
  const fetchFn = answers({ status: 200, body: { recipes: "none" } });
  const read = await fetchCommunityRecipes(
    URL,
    TOKEN,
    { language: "en", group: null, limit: 20, cursor: null },
    via(fetchFn),
  );
  expect(read.kind).toBe("bad_answer");
});

test("why a recipe did not go is said in words", async () => {
  const fetchFn = answers(
    { status: 422, body: apiError("comment_rejected") },
    new Error("offline"),
    { status: 401, body: apiError("session_expired") },
    { status: 422, body: apiError("invalid_request") },
  );
  const refused = await saveRecipePost(URL, TOKEN, KEY, REQUEST.recipe, via(fetchFn));
  expect(wordsRefused(refused)).toBe(true);
  // The filter names no field: the words say where to look.
  expect(recipePostProblem(refused)).toBe(
    "This recipe can't be published: its name, a hand-typed ingredient or a step has words that can't be used. Change them and try again.",
  );
  const offline = await saveRecipePost(URL, TOKEN, KEY, REQUEST.recipe, via(fetchFn));
  expect(wordsRefused(offline)).toBe(false);
  expect(recipePostProblem(offline)).toBe(
    "No connection. Try again when you are online.",
  );
  const ended = await saveRecipePost(URL, TOKEN, KEY, REQUEST.recipe, via(fetchFn));
  expect(recipePostProblem(ended)).toBe(SESSION_ENDED);
  const invalid = await saveRecipePost(URL, TOKEN, KEY, REQUEST.recipe, via(fetchFn));
  expect(recipePostProblem(invalid)).toBe(
    "The recipe could not be published. Try again.",
  );
  expect(recipePostProblem({ kind: "ok", value: null })).toBeNull();
});
