import myPost from "@shaperoute/shared-types/fixtures/my-recipe-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { MyRecipePost, Session } from "@shaperoute/shared-types";

import { SESSION_ENDED } from "../../account/messages";
import { answers, apiError } from "../../account/testing";
import type { MemoryDisk } from "../photo/memoryDisk";
import { tableFood } from "../recipeMath";
import type { MyRecipe } from "./myRecipes";
import { forgetPublishedRecipes, publishedOf } from "./publishedRecipes";
import {
  agreeToRecipeRules,
  changedSince,
  hasOwnFoods,
  isOnMuw,
  ownFoodLine,
  postedOf,
  publishRecipe,
  type RecipeDoor,
  recipeRules,
  signedInOwner,
  unpublishRecipe,
} from "./publishRecipe";
import { forgetMyRecipes, startMyRecipe, withNewPhotos } from "./useMyRecipes";

// Publishing a recipe of the phone (TASK-564 part C1, ADR-0442): the
// recipe first, with the phone's key, then its photos by place; the first
// photo makes it public.

jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const URL = "http://api";
const SESSION = session as Session;
const OWNER = SESSION.user.id;
const KEY = "rc5m8q2w7x3k";
const POST = myPost as MyRecipePost;
/** The answer to a recipe sent whose first photo is still to come. */
const WAITING: MyRecipePost = { ...POST, published_at: null, photos: [] };
const PASTA = tableFood("usda-169736")!; // Pasta, dry

afterEach(() => {
  forgetMyRecipes();
  forgetPublishedRecipes();
  disk.files.clear();
});

/** A recipe that is whole, with as many photos. */
function whole(photos = 1): MyRecipe {
  return {
    ...withNewPhotos(
      startMyRecipe("en"),
      Array.from({ length: photos }, () => "QUJD"),
      10,
    ).recipe,
    name: "Grandma's pasta",
    group: "first",
    servings: 2,
    prepMin: 5,
    ingredients: [{ key: PASTA.key, grams: 160 }, { text: "A pinch of salt" }],
    steps: ["Boil the pasta.", "Add the sauce."],
  };
}

function door(fetchFn: jest.Mock, more: Partial<RecipeDoor> = {}): RecipeDoor {
  return {
    baseUrl: URL,
    session: SESSION,
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
    readPhoto: async (name) => `photo of ${name}`,
    makeKey: () => KEY,
    ...more,
  };
}

/** What was asked, in order: «PUT /me/recipe-posts/…». */
function calls(fetchFn: jest.Mock): string[] {
  return fetchFn.mock.calls.map(
    ([url, init]: [string, RequestInit]) => `${init.method} ${url.replace(URL, "")}`,
  );
}

function bodyOf(fetchFn: jest.Mock, n: number): unknown {
  const init = fetchFn.mock.calls[n][1] as RequestInit;
  return JSON.parse(init.body as string) as unknown;
}

describe("what is sent of a recipe", () => {
  test("the recipe as written, with the ingredients of the list by key and grams", () => {
    expect(postedOf(whole())).toEqual({
      name: "Grandma's pasta",
      group: "first",
      servings: 2,
      prep_min: 5,
      cook_min: null,
      language: "en",
      ingredients: [{ key: PASTA.key, grams: 160 }, { text: "A pinch of salt" }],
      steps: ["Boil the pasta.", "Add the sauce."],
    });
  });

  test("a food the user added goes as a written line, never its key or its numbers", () => {
    const recipe: MyRecipe = {
      ...whole(),
      ingredients: [
        { key: PASTA.key, grams: 160 },
        { key: "own-3", grams: 80, ownName: "Grandma's sauce" },
      ],
    };
    expect(hasOwnFoods(recipe)).toBe(true);
    expect(hasOwnFoods(whole())).toBe(false);
    expect(ownFoodLine("Grandma's sauce", 80)).toBe("Grandma's sauce, 80 g");
    const posted = postedOf(recipe)!;
    expect(posted.ingredients).toEqual([
      { key: PASTA.key, grams: 160 },
      { text: "Grandma's sauce, 80 g" },
    ]);
    expect(JSON.stringify(posted)).not.toMatch(/own-/);
  });

  test("no calorie number is ever sent", () => {
    expect(JSON.stringify(postedOf(whole()))).not.toMatch(
      /kcal|calor|protein|carb|fat/i,
    );
  });

  test("a draft is not sent", () => {
    expect(postedOf({ ...whole(), name: "" })).toBeNull();
    expect(postedOf({ ...whole(), group: null })).toBeNull();
    expect(postedOf({ ...whole(), steps: [] })).toBeNull();
    expect(postedOf({ ...whole(), ingredients: [] })).toBeNull();
  });
});

describe("«Publish»", () => {
  test("the recipe goes first, then its photos by place, and the phone remembers", async () => {
    const recipe = whole(2);
    const fetchFn = answers(
      { status: 200, body: WAITING },
      { status: 200, body: POST },
      { status: 200, body: POST },
    );
    const outcome = await publishRecipe(recipe, door(fetchFn));
    expect(outcome).toEqual({ kind: "published", post: POST });
    expect(calls(fetchFn)).toEqual([
      `PUT /me/recipe-posts/${KEY}`,
      `PUT /me/recipe-posts/${KEY}/photos/1`,
      `PUT /me/recipe-posts/${KEY}/photos/2`,
    ]);
    expect(bodyOf(fetchFn, 0)).toEqual({ recipe: postedOf(recipe) });
    expect(bodyOf(fetchFn, 1)).toEqual({ image: `photo of ${recipe.photos[0]}` });
    expect(bodyOf(fetchFn, 2)).toEqual({ image: `photo of ${recipe.photos[1]}` });
    const kept = publishedOf(recipe.id, OWNER)!;
    expect(kept).toMatchObject({
      key: KEY,
      postId: POST.id,
      photos: recipe.photos,
    });
    expect(isOnMuw(kept)).toBe(true);
    expect(changedSince(recipe, kept)).toBe(false);
    expect(signedInOwner(door(fetchFn))).toBe(OWNER);
  });

  test("nobody is in: nothing is sent", async () => {
    const fetchFn = answers();
    expect(await publishRecipe(whole(), door(fetchFn, { session: null }))).toEqual({
      kind: "not_signed_in",
    });
    expect(await publishRecipe(whole(), door(fetchFn, { baseUrl: null }))).toEqual({
      kind: "not_signed_in",
    });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test("a draft, or a recipe with no photo, is not sent", async () => {
    const fetchFn = answers();
    expect(await publishRecipe({ ...whole(), name: " " }, door(fetchFn))).toEqual({
      kind: "incomplete",
    });
    expect(await publishRecipe({ ...whole(), photos: [] }, door(fetchFn))).toEqual({
      kind: "incomplete",
    });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test("words that can't be used: the recipe does not go, and the phone says where to look", async () => {
    const recipe = whole();
    const fetchFn = answers({ status: 422, body: apiError("comment_rejected") });
    expect(await publishRecipe(recipe, door(fetchFn))).toEqual({
      kind: "failed",
      problem:
        "This recipe can't be published: its name, a hand-typed ingredient or a step has words that can't be used. Change them and try again.",
    });
    expect(publishedOf(recipe.id, OWNER)).toBeNull();
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  test("no network, a session that ended, rules not accepted: each says why", async () => {
    const recipe = whole();
    const fetchFn = answers(
      new Error("offline"),
      { status: 401, body: apiError("session_expired") },
      { status: 403, body: apiError("forbidden", "Accept the rules first") },
    );
    expect(await publishRecipe(recipe, door(fetchFn))).toEqual({
      kind: "failed",
      problem: "No connection. Try again when you are online.",
    });
    expect(await publishRecipe(recipe, door(fetchFn))).toEqual({
      kind: "failed",
      problem: SESSION_ENDED,
    });
    const refused = await publishRecipe(recipe, door(fetchFn));
    expect(refused.kind).toBe("failed");
    expect(publishedOf(recipe.id, OWNER)).toBeNull();
  });

  test("the first photo does not go: not on MuW yet, and the next try uses the same key", async () => {
    const recipe = whole();
    const first = answers({ status: 200, body: WAITING }, new Error("offline"));
    expect(await publishRecipe(recipe, door(first))).toEqual({
      kind: "failed",
      problem: "No connection. Try again when you are online.",
    });
    const kept = publishedOf(recipe.id, OWNER)!;
    expect(kept.photos).toEqual([]);
    expect(isOnMuw(kept)).toBe(false);

    const second = answers({ status: 200, body: WAITING }, { status: 200, body: POST });
    const again = await publishRecipe(
      recipe,
      door(second, { makeKey: () => "another00key" }),
    );
    expect(again.kind).toBe("published");
    expect(calls(second).slice(0, 2)).toEqual([
      `PUT /me/recipe-posts/${KEY}`,
      `PUT /me/recipe-posts/${KEY}/photos/1`,
    ]);
    expect(isOnMuw(publishedOf(recipe.id, OWNER))).toBe(true);
  });

  test("a photo the phone no longer has: the recipe is not published without its cover", async () => {
    const recipe = whole();
    const fetchFn = answers({ status: 200, body: WAITING });
    const outcome = await publishRecipe(
      recipe,
      door(fetchFn, { readPhoto: async () => null }),
    );
    expect(outcome).toEqual({
      kind: "failed",
      problem: "The recipe could not be published. Try again.",
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  test("a later photo does not go: the recipe is on MuW, and the next try sends only that photo", async () => {
    const recipe = whole(2);
    const first = answers(
      { status: 200, body: WAITING },
      { status: 200, body: POST },
      new Error("offline"),
    );
    expect(await publishRecipe(recipe, door(first))).toEqual({
      kind: "photo_left",
      post: POST,
    });
    const kept = publishedOf(recipe.id, OWNER)!;
    expect(kept.photos).toEqual([recipe.photos[0]]);
    expect(isOnMuw(kept)).toBe(true);
    // The phone knows a photo is still to go.
    expect(changedSince(recipe, kept)).toBe(true);

    const second = answers(
      { status: 200, body: POST },
      { status: 200, body: POST },
      { status: 204 },
      { status: 204 },
    );
    expect((await publishRecipe(recipe, door(second))).kind).toBe("published");
    expect(calls(second)).toEqual([
      `PUT /me/recipe-posts/${KEY}`,
      `PUT /me/recipe-posts/${KEY}/photos/2`,
      `DELETE /me/recipe-posts/${KEY}/photos/3`,
      `DELETE /me/recipe-posts/${KEY}/photos/4`,
    ]);
    expect(changedSince(recipe, publishedOf(recipe.id, OWNER)!)).toBe(false);
  });
});

describe("«Update on MuW»", () => {
  async function published(recipe: MyRecipe): Promise<void> {
    const fetchFn = answers(
      { status: 200, body: WAITING },
      ...recipe.photos.map(() => ({ status: 200, body: POST })),
    );
    await publishRecipe(recipe, door(fetchFn));
  }

  test("a recipe changed on the phone is not on MuW until it is sent again", async () => {
    const recipe = whole();
    await published(recipe);
    const changed: MyRecipe = { ...recipe, steps: ["Boil the pasta."] };
    expect(changedSince(changed, publishedOf(recipe.id, OWNER)!)).toBe(true);
    // A draft has nothing to send: it is not «changed».
    expect(changedSince({ ...recipe, name: "" }, publishedOf(recipe.id, OWNER)!)).toBe(
      false,
    );
  });

  test("the words go again with the same key; a photo that did not change is not sent", async () => {
    const recipe = whole();
    await published(recipe);
    const changed: MyRecipe = { ...recipe, name: "Grandma's best pasta" };
    const fetchFn = answers(
      { status: 200, body: POST },
      { status: 204 },
      { status: 204 },
      { status: 204 },
    );
    expect((await publishRecipe(changed, door(fetchFn))).kind).toBe("published");
    expect(calls(fetchFn)).toEqual([
      `PUT /me/recipe-posts/${KEY}`,
      `DELETE /me/recipe-posts/${KEY}/photos/2`,
      `DELETE /me/recipe-posts/${KEY}/photos/3`,
      `DELETE /me/recipe-posts/${KEY}/photos/4`,
    ]);
    expect(bodyOf(fetchFn, 0)).toMatchObject({
      recipe: { name: "Grandma's best pasta" },
    });
    expect(changedSince(changed, publishedOf(recipe.id, OWNER)!)).toBe(false);
  });

  test("a photo changed goes to its place, one taken away leaves MuW", async () => {
    const recipe = whole(2);
    await published(recipe);
    const changed: MyRecipe = { ...recipe, photos: ["recipe-new.jpg"] };
    const fetchFn = answers(
      { status: 200, body: POST },
      { status: 200, body: POST },
      { status: 204 },
      { status: 204 },
      { status: 204 },
    );
    expect((await publishRecipe(changed, door(fetchFn))).kind).toBe("published");
    expect(calls(fetchFn)).toEqual([
      `PUT /me/recipe-posts/${KEY}`,
      `PUT /me/recipe-posts/${KEY}/photos/1`,
      `DELETE /me/recipe-posts/${KEY}/photos/2`,
      `DELETE /me/recipe-posts/${KEY}/photos/3`,
      `DELETE /me/recipe-posts/${KEY}/photos/4`,
    ]);
    expect(bodyOf(fetchFn, 1)).toEqual({ image: "photo of recipe-new.jpg" });
    expect(publishedOf(recipe.id, OWNER)!.photos).toEqual(["recipe-new.jpg"]);
  });

  test("another account on the same phone has not published this recipe", async () => {
    const recipe = whole();
    await published(recipe);
    const other: Session = { ...SESSION, user: { ...SESSION.user, id: OWNER + 1 } };
    expect(publishedOf(recipe.id, OWNER + 1)).toBeNull();
    const fetchFn = answers(
      { status: 200, body: WAITING },
      { status: 200, body: POST },
    );
    await publishRecipe(
      recipe,
      door(fetchFn, { session: other, makeKey: () => "other000key0" }),
    );
    expect(calls(fetchFn)[0]).toBe("PUT /me/recipe-posts/other000key0");
    expect(publishedOf(recipe.id, OWNER)!.key).toBe(KEY);
  });
});

describe("«Remove from MuW»", () => {
  test("the post is deleted and the phone forgets it; the recipe stays", async () => {
    const recipe = whole();
    await publishRecipe(
      recipe,
      door(answers({ status: 200, body: WAITING }, { status: 200, body: POST })),
    );
    const fetchFn = answers({ status: 204 });
    expect(await unpublishRecipe(recipe.id, door(fetchFn))).toBeNull();
    expect(calls(fetchFn)).toEqual([`DELETE /me/recipe-posts/${KEY}`]);
    expect(publishedOf(recipe.id, OWNER)).toBeNull();
  });

  test("it did not go: the phone says why and still knows the recipe is there", async () => {
    const recipe = whole();
    await publishRecipe(
      recipe,
      door(answers({ status: 200, body: WAITING }, { status: 200, body: POST })),
    );
    const fetchFn = answers(new Error("offline"));
    expect(await unpublishRecipe(recipe.id, door(fetchFn))).toBe(
      "No connection. Try again when you are online.",
    );
    expect(publishedOf(recipe.id, OWNER)).not.toBeNull();
    expect(await unpublishRecipe(recipe.id, door(fetchFn, { session: null }))).toBe(
      "Log in to publish your recipe.",
    );
  });

  test("a recipe that never went has nothing to remove", async () => {
    const fetchFn = answers();
    expect(await unpublishRecipe("mine-1", door(fetchFn))).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe("the rules", () => {
  test("read from the account: not yet, or accepted", async () => {
    const fetchFn = answers(
      { status: 200, body: { accepted_at: null } },
      { status: 200, body: { accepted_at: "2026-12-05T12:00:00Z" } },
      new Error("offline"),
    );
    expect(await recipeRules(door(fetchFn))).toEqual({ kind: "not_yet" });
    expect(await recipeRules(door(fetchFn))).toEqual({ kind: "accepted" });
    expect(await recipeRules(door(fetchFn))).toEqual({
      kind: "failed",
      problem: "No connection. Try again when you are online.",
    });
    expect(await recipeRules(door(fetchFn, { session: null }))).toEqual({
      kind: "not_signed_in",
    });
    expect(calls(fetchFn)).toEqual([
      "GET /me/recipe-rules",
      "GET /me/recipe-rules",
      "GET /me/recipe-rules",
    ]);
  });

  test("«I agree» is kept by the API on the account", async () => {
    const fetchFn = answers({
      status: 200,
      body: { accepted_at: "2026-12-05T12:00:00Z" },
    });
    expect(await agreeToRecipeRules(door(fetchFn))).toEqual({ kind: "accepted" });
    expect(calls(fetchFn)).toEqual(["PUT /me/recipe-rules"]);
    expect(await agreeToRecipeRules(door(fetchFn, { session: null }))).toEqual({
      kind: "not_signed_in",
    });
  });
});
