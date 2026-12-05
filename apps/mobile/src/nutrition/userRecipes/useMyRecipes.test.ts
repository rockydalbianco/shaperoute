import { act, renderHook } from "@testing-library/react-native";

import { setCurrentOwner } from "../../account/currentOwner";
import type { MemoryDisk } from "../photo/memoryDisk";
import { myRecipePhotoName } from "./myRecipes";
import { MY_RECIPES_FILE, recipePhotoUri } from "./myRecipesStore";
import {
  forgetMyRecipes,
  myRecipe,
  removeMyRecipe,
  startMyRecipe,
  useMyRecipes,
  withCover,
  withNewPhotos,
  withoutPhoto,
  writeMyRecipe,
} from "./useMyRecipes";

// The user's own recipes while the app is open (TASK-564 part B): written
// to the phone at every change, with no account and no network.

jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const fetchSpy = jest.spyOn(globalThis, "fetch");

afterEach(() => {
  setCurrentOwner(null);
  forgetMyRecipes();
  disk.files.clear();
  disk.state.failing = false;
  fetchSpy.mockClear();
});

const FILE = `file:///documents/${MY_RECIPES_FILE}`;
const AT = 1_764_900_000_000;

test("a recipe started is not kept until something is written", () => {
  const recipe = startMyRecipe("it");
  expect(recipe.id).toBe("mine-1");
  expect(recipe.language).toBe("it");
  expect(myRecipe("mine-1")).toBeNull();
  expect(disk.files.has(FILE)).toBe(false);
  // The next one started has another id all the same.
  expect(startMyRecipe("it").id).toBe("mine-2");
});

test("each change is written to the phone at once, and read after a restart", () => {
  const recipe = { ...startMyRecipe("it"), name: "Pasta" };
  expect(writeMyRecipe(recipe)).toBe(true);
  expect(JSON.parse(disk.files.get(FILE)!).recipes[0].name).toBe("Pasta");
  expect(writeMyRecipe({ ...recipe, name: "Pasta al forno" })).toBe(true);
  forgetMyRecipes();
  expect(myRecipe("mine-1")!.name).toBe("Pasta al forno");
  expect(startMyRecipe("it").id).toBe("mine-2");
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("a page follows the recipes as they change", async () => {
  const { result } = await renderHook(() => useMyRecipes());
  expect(result.current).toEqual([]);
  const recipe = { ...startMyRecipe("en"), name: "Soup" };
  await act(async () => {
    writeMyRecipe(recipe);
  });
  expect(result.current.map((one) => one.name)).toEqual(["Soup"]);
  await act(async () => {
    removeMyRecipe(recipe.id);
  });
  expect(result.current).toEqual([]);
});

test("another account signing in has its own recipes, and a page follows", async () => {
  setCurrentOwner(11);
  const { result } = await renderHook(() => useMyRecipes());
  await act(async () => {
    writeMyRecipe({ ...startMyRecipe("en"), name: "Soup" });
  });
  expect(result.current.map((one) => one.name)).toEqual(["Soup"]);
  await act(async () => {
    setCurrentOwner(22);
  });
  expect(result.current).toEqual([]);
  expect(myRecipe("mine-1")).toBeNull();
  // Its numbers start from one: they are its own.
  await act(async () => {
    writeMyRecipe({ ...startMyRecipe("en"), name: "Cake" });
  });
  expect(result.current.map((one) => one.id)).toEqual(["mine-1"]);
  await act(async () => {
    setCurrentOwner(null);
  });
  expect(result.current).toEqual([]);
  await act(async () => {
    setCurrentOwner(11);
  });
  expect(result.current.map((one) => one.name)).toEqual(["Soup"]);
  expect(startMyRecipe("en").id).toBe("mine-2");
});

test("a full phone says it did not keep the recipe", () => {
  disk.state.failing = true;
  expect(writeMyRecipe({ ...startMyRecipe("it"), name: "Pasta" })).toBe(false);
  // It holds while the app is open.
  expect(myRecipe("mine-1")!.name).toBe("Pasta");
});

test("photos are kept on the phone, four at most, the first the cover", () => {
  const recipe = startMyRecipe("it");
  const two = withNewPhotos(recipe, ["QUJD", "REVG"], AT);
  expect(two.kept).toBe(true);
  expect(two.recipe.photos).toEqual([
    myRecipePhotoName("mine-1", AT),
    myRecipePhotoName("mine-1", AT + 1),
  ]);
  expect(recipePhotoUri(two.recipe.photos[0])).not.toBeNull();
  const full = withNewPhotos(two.recipe, ["R0hJ", "SktM", "TU5P"], AT + 10);
  expect(full.recipe.photos).toHaveLength(4);
  expect(recipePhotoUri(myRecipePhotoName("mine-1", AT + 12))).toBeNull();
  const cover = withCover(full.recipe, full.recipe.photos[2]);
  expect(cover.photos).toEqual([
    full.recipe.photos[2],
    full.recipe.photos[0],
    full.recipe.photos[1],
    full.recipe.photos[3],
  ]);
  expect(withCover(cover, cover.photos[0])).toBe(cover);
  expect(withCover(cover, "nutrition-plan.json")).toBe(cover);
});

test("a photo the phone refuses is not among the photos", () => {
  disk.state.failing = true;
  const tried = withNewPhotos(startMyRecipe("it"), ["QUJD"], AT);
  expect(tried.kept).toBe(false);
  expect(tried.recipe.photos).toEqual([]);
});

test("a photo removed leaves the phone", () => {
  const { recipe } = withNewPhotos(startMyRecipe("it"), ["QUJD", "REVG"], AT);
  const [first, second] = recipe.photos;
  const less = withoutPhoto(recipe, first);
  expect(less.photos).toEqual([second]);
  expect(recipePhotoUri(first)).toBeNull();
  expect(recipePhotoUri(second)).not.toBeNull();
  expect(withoutPhoto(less, first)).toBe(less);
});

test("a recipe deleted leaves the phone with its photos", () => {
  const { recipe } = withNewPhotos(startMyRecipe("it"), ["QUJD"], AT);
  writeMyRecipe({ ...recipe, name: "Pasta" });
  expect(removeMyRecipe("mine-1")).toBe(true);
  expect(myRecipe("mine-1")).toBeNull();
  expect(recipePhotoUri(recipe.photos[0])).toBeNull();
  expect(JSON.parse(disk.files.get(FILE)!)).toEqual({ next: 2, recipes: [] });
  expect(removeMyRecipe("mine-1")).toBe(true);
});
