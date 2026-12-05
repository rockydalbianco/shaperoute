/// <reference types="node" />

import { render, screen } from "@testing-library/react-native";
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";

import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { CommunityRecipes as Listed, Session } from "@shaperoute/shared-types";

import { answers } from "../../account/testing";
import { reads } from "../../api/reads";
import type { MemoryDisk } from "../photo/memoryDisk";
import { RecipesView } from "../RecipesView";
import { forgetNutrition } from "../useNutrition";
import { CommunityRecipes } from "./CommunityRecipes";
import { MyRecipePublish, PublishRecipeFlow } from "./MyRecipePublish";
import { MyRecipesList } from "./MyRecipesList";
import { RecipeWizard } from "./RecipeWizard";
import { forgetSavedRecipes, saveRecipe } from "./savedRecipes";
import { forgetMyRecipes, startMyRecipe, writeMyRecipe } from "./useMyRecipes";
import { UserRecipeSheet } from "./UserRecipeSheet";
import { USER_RECIPES_ON } from "./userRecipesOn";
import { UserRecipesSection } from "./UserRecipesSection";

// The users' own recipes are off (TASK-564): until part E switches them on
// the app is the one of before, whatever the phone has kept.

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(() => {
  forgetMyRecipes();
  forgetSavedRecipes();
  forgetNutrition();
  disk.files.clear();
});

test("the switch is off", () => {
  expect(USER_RECIPES_ON).toBe(false);
});

test("off, the guide and «My recipes» draw nothing", async () => {
  writeMyRecipe({ ...startMyRecipe("en"), name: "Soup" });
  await render(
    <>
      <MyRecipesList />
      <RecipeWizard visible recipeId={null} onClose={jest.fn()} />
      <RecipeWizard visible recipeId="mine-1" onClose={jest.fn()} />
    </>,
  );
  expect(screen.toJSON()).toBeNull();
});

test("off, publishing, «Community recipes» and the page of a recipe draw nothing and ask nothing", async () => {
  const recipe = { ...startMyRecipe("en"), name: "Soup" };
  writeMyRecipe(recipe);
  const [risotto] = (list as Listed).recipes;
  saveRecipe(risotto);
  const fetchFn = answers();
  // Somebody is in: on, each of these would ask the API.
  const door = {
    baseUrl: "http://api",
    session: session as Session,
    fetchFn: fetchFn as unknown as typeof fetch,
  };
  await render(
    <>
      <UserRecipesSection door={door} />
      <CommunityRecipes visible onClose={jest.fn()} door={door} />
      <UserRecipeSheet visible recipe={risotto} onClose={jest.fn()} door={door} />
      <PublishRecipeFlow visible recipeId={recipe.id} onDone={jest.fn()} door={door} />
      <MyRecipePublish recipe={recipe} door={door} />
    </>,
  );
  expect(screen.toJSON()).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("off, «Recipes» is the page of before and the app does not say it reads recipes", async () => {
  await render(<RecipesView today="2026-11-23" />);
  expect(screen.getByTestId("recipes-write")).toBeOnTheScreen();
  expect(screen.queryByTestId("user-recipes-section")).toBeNull();
  expect(screen.queryByText("Community recipes")).toBeNull();
  expect(reads()).not.toContain("recipes");
});

const APP = join(__dirname, "..", "..", "..");
const FOLDER = __dirname;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return path === FOLDER ? [] : sourceFiles(path);
    }
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

test("only «Recipes» and the app's reads reach this folder", () => {
  const files = [join(APP, "App.tsx"), ...sourceFiles(join(APP, "src"))];
  // The app's code was found: the check below is not an empty one.
  expect(files.length).toBeGreaterThan(500);
  const reaching = files
    // A test is not a page of the app.
    .filter((path) => !/\.test\.tsx?$/.test(path))
    .filter((path) => /userRecipes\//.test(readFileSync(path, "utf8")))
    .map((path) => relative(APP, path).split(sep).join("/"));
  // Part C1: the page of the recipes shows the section, and the header of
  // what the app reads follows the switch. Part C2: the Feed's «+», its
  // flow and the post of a recipe. Part D: a recipe touched in a chat
  // opens its page. All ask the switch first. Part C1c: an account's data
  // leaving the phone takes its recipes with it, and that one does not
  // ask: what a phone kept while the switch was on goes all the same.
  const forgets = "src/account/phoneOwners.ts";
  expect(reaching.sort()).toEqual([
    forgets,
    "src/api/reads.ts",
    "src/feed/AddToFeed.tsx",
    "src/feed/RecipePost.tsx",
    "src/feed/RecipePostFlow.tsx",
    "src/messages/MessageRecipe.tsx",
    "src/nutrition/RecipesView.tsx",
  ]);
  for (const path of reaching.filter((one) => one !== forgets)) {
    expect(readFileSync(join(APP, path), "utf8")).toMatch(/USER_RECIPES_ON\s*[&?]/);
  }
});
