import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import type { CommunityRecipes } from "@shaperoute/shared-types";

import { setCurrentOwner } from "../../account/currentOwner";
import type { MemoryDisk } from "../photo/memoryDisk";
import { forgetRecipesOf } from "./forgetRecipesOf";
import { MY_RECIPES_FILE, recipePhotoUri } from "./myRecipesStore";
import {
  forgetPublishedRecipes,
  keepPublished,
  type PublishedRecipe,
  publishedOf,
} from "./publishedRecipes";
import { forgetSavedRecipes, isSaved, SAVED_FILE, saveRecipe } from "./savedRecipes";
import {
  forgetMyRecipes,
  myRecipe,
  startMyRecipe,
  withNewPhotos,
  writeMyRecipe,
} from "./useMyRecipes";

// An account's data leaving the phone takes its recipes with it (TASK-564
// part C1c): the ones it wrote, their photos, the ones it saved, and what
// the phone knows of them on MuW. Nothing of another account goes.

jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const doc = (name: string) => `file:///documents/${name}`;
const [RISOTTO, PORRIDGE] = (list as CommunityRecipes).recipes;
const AT = 1_764_900_000_000;

afterEach(() => {
  setCurrentOwner(null);
  forgetMyRecipes();
  forgetSavedRecipes();
  forgetPublishedRecipes();
  disk.files.clear();
  disk.state.failing = false;
});

function onMuw(owner: number): PublishedRecipe {
  return {
    id: "mine-1",
    owner,
    key: `rc5m8q2w7x${owner}`,
    postId: "5b0e9c41-7a2d-4f36-8c1e-2d9f6a4b7e03",
    sent: '{"name":"Soup"}',
    photos: ["recipe-1-a.jpg"],
  };
}

/** The account `owner` writes a recipe with a photo, saves one of another
 * member, and publishes its own: the name of the photo. */
function fill(owner: number, at: number, saved = RISOTTO): string {
  setCurrentOwner(owner);
  const { recipe } = withNewPhotos(startMyRecipe("en"), ["QUJD"], at);
  expect(writeMyRecipe({ ...recipe, name: "Soup" })).toBe(true);
  expect(saveRecipe(saved)).toBe(true);
  expect(keepPublished(onMuw(owner))).toBe(true);
  return recipe.photos[0];
}

test("everything of one account goes, nothing of another", () => {
  const first = fill(11, AT);
  const second = fill(22, AT + 500, PORRIDGE);
  forgetRecipesOf(11);
  for (const name of [
    "nutrition-my-recipes.11.json",
    "nutrition-my-recipes.json.11.copy",
    "nutrition-saved-recipes.11.json",
    "nutrition-saved-recipes.json.11.copy",
  ]) {
    expect(disk.files.has(doc(name))).toBe(false);
  }
  expect(recipePhotoUri(first)).toBeNull();
  expect(publishedOf("mine-1", 11)).toBeNull();
  // The other account, signed in, has all of its own.
  expect(myRecipe("mine-1")!.name).toBe("Soup");
  expect(recipePhotoUri(second)).not.toBeNull();
  expect(isSaved(PORRIDGE.id)).toBe(true);
  expect(publishedOf("mine-1", 22)).toEqual(onMuw(22));
  // And the first one, back under the same number, finds nothing.
  setCurrentOwner(11);
  expect(myRecipe("mine-1")).toBeNull();
  expect(isSaved(RISOTTO.id)).toBe(false);
});

test("forgotten while signed in, the pages show none and nothing is written back", () => {
  fill(11, AT);
  forgetRecipesOf(11);
  expect(myRecipe("mine-1")).toBeNull();
  expect(isSaved(RISOTTO.id)).toBe(false);
  // The next recipe is the first of a phone with none.
  expect(startMyRecipe("en").id).toBe("mine-1");
  expect(disk.files.has(doc("nutrition-my-recipes.11.json"))).toBe(false);
});

test("a photo only the copy lists goes too", () => {
  const photo = fill(11, AT);
  // A write cut short left the file empty: the copy has the recipes.
  disk.files.set(doc("nutrition-my-recipes.11.json"), "");
  forgetRecipesOf(11);
  expect(recipePhotoUri(photo)).toBeNull();
  expect(disk.files.has(doc("nutrition-my-recipes.json.11.copy"))).toBe(false);
});

/** Everything the recipes keep for the account `owner`, as the disk has it. */
function keptFor(owner: number, photo: string): Map<string, string | undefined> {
  return new Map(
    [
      `nutrition-my-recipes.${owner}.json`,
      `nutrition-my-recipes.json.${owner}.copy`,
      `nutrition-saved-recipes.${owner}.json`,
      `nutrition-saved-recipes.json.${owner}.copy`,
      photo,
    ].map((name) => [name, disk.files.get(doc(name))]),
  );
}

test("with its copies missing, another account's files and photos are not touched", () => {
  const first = fill(11, AT);
  const second = fill(22, AT + 500, PORRIDGE);
  const others = keptFor(22, second);
  disk.files.delete(doc("nutrition-my-recipes.json.11.copy"));
  disk.files.delete(doc("nutrition-saved-recipes.json.11.copy"));
  forgetRecipesOf(11);
  expect(disk.files.has(doc("nutrition-my-recipes.11.json"))).toBe(false);
  expect(disk.files.has(doc("nutrition-saved-recipes.11.json"))).toBe(false);
  expect(recipePhotoUri(first)).toBeNull();
  expect(keptFor(22, second)).toEqual(others);
  expect([...others.values()]).not.toContain(undefined);
  expect(publishedOf("mine-1", 22)).toEqual(onMuw(22));
});

test("with its file and its copy broken, another account's files and photos are not touched", () => {
  const first = fill(11, AT);
  const second = fill(22, AT + 500, PORRIDGE);
  const others = keptFor(22, second);
  // Neither says which photos were the account's: both recipes are
  // «mine-1», and only the names listed tell their photos apart.
  disk.files.set(doc("nutrition-my-recipes.11.json"), "{not json");
  disk.files.set(doc("nutrition-my-recipes.json.11.copy"), "");
  forgetRecipesOf(11);
  for (const name of [
    "nutrition-my-recipes.11.json",
    "nutrition-my-recipes.json.11.copy",
    "nutrition-saved-recipes.11.json",
    "nutrition-saved-recipes.json.11.copy",
  ]) {
    expect(disk.files.has(doc(name))).toBe(false);
  }
  expect(keptFor(22, second)).toEqual(others);
  expect([...others.values()]).not.toContain(undefined);
  // The photo nobody lists any more is left: no recipe shows it, and no
  // guess is made on whose a photo is.
  expect(recipePhotoUri(first)).not.toBeNull();
});

test("the recipes written with nobody signed in are nobody's, and stay", () => {
  const { recipe } = withNewPhotos(startMyRecipe("en"), ["QUJD"], AT);
  writeMyRecipe({ ...recipe, name: "Soup" });
  saveRecipe(RISOTTO);
  forgetRecipesOf(11);
  expect(disk.files.has(doc(MY_RECIPES_FILE))).toBe(true);
  expect(disk.files.has(doc(SAVED_FILE))).toBe(true);
  expect(recipePhotoUri(recipe.photos[0])).not.toBeNull();
  expect(myRecipe("mine-1")!.name).toBe("Soup");
});

test("an account with nothing kept: nothing happens, a full phone too", () => {
  disk.state.failing = true;
  expect(() => forgetRecipesOf(11)).not.toThrow();
  expect(disk.files.size).toBe(0);
});
