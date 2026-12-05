/// <reference types="node" />

import { render, screen } from "@testing-library/react-native";
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";

import type { MemoryDisk } from "../photo/memoryDisk";
import { MyRecipesList } from "./MyRecipesList";
import { RecipeWizard } from "./RecipeWizard";
import { forgetMyRecipes, startMyRecipe, writeMyRecipe } from "./useMyRecipes";
import { USER_RECIPES_ON } from "./userRecipesOn";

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

test("no page of the app reaches this folder", () => {
  const files = [join(APP, "App.tsx"), ...sourceFiles(join(APP, "src"))];
  // The app's code was found: the check below is not an empty one.
  expect(files.length).toBeGreaterThan(500);
  const reaching = files
    .filter((path) => /userRecipes\//.test(readFileSync(path, "utf8")))
    .map((path) => relative(APP, path).split(sep).join("/"));
  expect(reaching).toEqual([]);
});
