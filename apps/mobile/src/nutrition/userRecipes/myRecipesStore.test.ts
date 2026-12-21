import { setCurrentOwner } from "../../account/currentOwner";
import type { MemoryDisk } from "../photo/memoryDisk";
import { type MyRecipe, myRecipePhotoName, newMyRecipe } from "./myRecipes";
import {
  keepRecipePhoto,
  loadMyRecipes,
  MY_RECIPES_FILE,
  myRecipesFrom,
  NO_MY_RECIPES,
  recipePhotoUri,
  removeRecipePhoto,
  saveMyRecipes,
  withMyRecipe,
  withoutMyRecipe,
} from "./myRecipesStore";

// Where the user's own recipes are kept (TASK-564 part B): a file of the
// phone and the photos beside it, and nothing else.

jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(() => {
  disk.files.clear();
  disk.state.failing = false;
  setCurrentOwner(null);
});

const doc = (name: string) => `file:///documents/${name}`;
const FILE = doc(MY_RECIPES_FILE);

function recipe(id: string, name: string): MyRecipe {
  return { ...newMyRecipe(id, "it"), name };
}

test("with no file there are no recipes", () => {
  expect(loadMyRecipes()).toEqual(NO_MY_RECIPES);
});

test("what is saved is read back", () => {
  const mine = withMyRecipe(
    withMyRecipe(NO_MY_RECIPES, recipe("mine-1", "Pasta")),
    recipe("mine-2", "Torta"),
  );
  expect(mine.next).toBe(3);
  expect(saveMyRecipes(mine)).toBe(true);
  expect(loadMyRecipes()).toEqual(mine);
});

test("a recipe written again takes the place of the one before", () => {
  const first = withMyRecipe(NO_MY_RECIPES, recipe("mine-1", "Pasta"));
  const second = withMyRecipe(first, recipe("mine-2", "Torta"));
  const again = withMyRecipe(second, recipe("mine-1", "Pasta al forno"));
  expect(again.recipes.map((one) => one.name)).toEqual(["Pasta al forno", "Torta"]);
  expect(again.next).toBe(3);
});

test("a recipe deleted leaves, and its number is not given again", () => {
  const mine = withMyRecipe(NO_MY_RECIPES, recipe("mine-1", "Pasta"));
  const none = withoutMyRecipe(mine, "mine-1");
  expect(none).toEqual({ next: 2, recipes: [] });
  expect(withoutMyRecipe(none, "mine-1")).toBe(none);
  // The counter is kept with no recipe left.
  saveMyRecipes(none);
  expect(loadMyRecipes()).toEqual({ next: 2, recipes: [] });
});

test("what is not a recipe is not kept", () => {
  expect(withMyRecipe(NO_MY_RECIPES, { id: "pasta-tomato" } as MyRecipe)).toBe(
    NO_MY_RECIPES,
  );
  expect(
    myRecipesFrom({
      next: "7",
      recipes: [recipe("mine-4", "Pasta"), recipe("mine-4", "Twice"), null, 3],
    }),
  ).toEqual({ next: 5, recipes: [recipe("mine-4", "Pasta")] });
  expect(myRecipesFrom("recipes")).toEqual(NO_MY_RECIPES);
});

test("a file that does not read is no recipes", () => {
  disk.files.set(FILE, "{not json");
  expect(loadMyRecipes()).toEqual(NO_MY_RECIPES);
});

test("a full phone says it did not keep the recipes", () => {
  disk.state.failing = true;
  expect(saveMyRecipes(withMyRecipe(NO_MY_RECIPES, recipe("mine-1", "Pasta")))).toBe(
    false,
  );
});

test("a save cut short after the file was emptied loses no recipe", () => {
  const mine = withMyRecipe(NO_MY_RECIPES, recipe("mine-1", "Pasta"));
  expect(saveMyRecipes(mine)).toBe(true);
  // A full phone, or the app closed between the two steps of a write.
  disk.files.set(FILE, "");
  expect(loadMyRecipes()).toEqual(mine);
  // The save after it writes over nothing it has not read.
  const more = withMyRecipe(loadMyRecipes(), recipe("mine-2", "Torta"));
  expect(saveMyRecipes(more)).toBe(true);
  expect(loadMyRecipes().recipes.map((one) => one.name)).toEqual(["Pasta", "Torta"]);
});

test("each account has its own recipes, and its own numbers", () => {
  setCurrentOwner(11);
  const first = withMyRecipe(NO_MY_RECIPES, recipe("mine-1", "Pasta"));
  expect(saveMyRecipes(first)).toBe(true);
  setCurrentOwner(22);
  expect(loadMyRecipes()).toEqual(NO_MY_RECIPES);
  expect(saveMyRecipes(withMyRecipe(NO_MY_RECIPES, recipe("mine-1", "Torta")))).toBe(
    true,
  );
  setCurrentOwner(11);
  expect(loadMyRecipes()).toEqual(first);
  expect(disk.files.has(doc("nutrition-my-recipes.11.json"))).toBe(true);
  expect(disk.files.has(doc("nutrition-my-recipes.22.json"))).toBe(true);
  // Nobody signed in: neither's.
  setCurrentOwner(null);
  expect(loadMyRecipes()).toEqual(NO_MY_RECIPES);
});

test("the one file of before goes to the first account that reads it", () => {
  const mine = withMyRecipe(
    withMyRecipe(NO_MY_RECIPES, recipe("mine-1", "Pasta")),
    recipe("mine-2", "Torta"),
  );
  // Written by the app of before: one file, no copy, nobody's.
  disk.files.set(FILE, JSON.stringify(mine));
  setCurrentOwner(11);
  expect(loadMyRecipes()).toEqual(mine);
  expect(disk.files.has(FILE)).toBe(false);
  expect(disk.files.has(doc("nutrition-my-recipes.11.json"))).toBe(true);
  // The next account finds none of them, and nobody signed in neither.
  setCurrentOwner(22);
  expect(loadMyRecipes()).toEqual(NO_MY_RECIPES);
  setCurrentOwner(null);
  expect(loadMyRecipes()).toEqual(NO_MY_RECIPES);
  setCurrentOwner(11);
  expect(loadMyRecipes()).toEqual(mine);
});

test("recipes written with nobody signed in go to the first who signs in", () => {
  const mine = withMyRecipe(NO_MY_RECIPES, recipe("mine-1", "Pasta"));
  expect(saveMyRecipes(mine)).toBe(true);
  setCurrentOwner(11);
  expect(loadMyRecipes()).toEqual(mine);
  setCurrentOwner(null);
  expect(loadMyRecipes()).toEqual(NO_MY_RECIPES);
});

test("a photo is kept on the phone, shown from there and removed", () => {
  const name = myRecipePhotoName("mine-1", 1_764_900_000_000);
  expect(recipePhotoUri(name)).toBeNull();
  expect(keepRecipePhoto(name, "QUJD")).toBe(true);
  expect(recipePhotoUri(name)).toBe(`file:///documents/${name}`);
  expect(removeRecipePhoto(name)).toBe(true);
  expect(recipePhotoUri(name)).toBeNull();
});

test("only a recipe's photo is ever written, read or removed", () => {
  disk.files.set("file:///documents/nutrition-plan.json", "{}");
  expect(keepRecipePhoto("nutrition-plan.json", "QUJD")).toBe(false);
  expect(recipePhotoUri("nutrition-plan.json")).toBeNull();
  expect(removeRecipePhoto("nutrition-plan.json")).toBe(false);
  expect(disk.files.get("file:///documents/nutrition-plan.json")).toBe("{}");
  expect(keepRecipePhoto(myRecipePhotoName("mine-1", 1), "")).toBe(false);
});

test("a full phone says it did not keep the photo", () => {
  disk.state.failing = true;
  expect(keepRecipePhoto(myRecipePhotoName("mine-1", 1), "QUJD")).toBe(false);
});
