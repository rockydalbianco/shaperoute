import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { saveLanguageChoice } from "../i18n/language";
import { loadPlan } from "./nutritionStore";
import { type Recipe, recipeOf } from "./recipes";
import { RecipeSheet } from "./RecipeSheet";
import { forgetNutrition, mealsOn } from "./useNutrition";

// The sheet stands still, as with «Reduce Motion»: its numbers are there
// at once.
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The phone's documents folder, in memory, as in nutritionStore.test.ts.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

/** A Monday. */
const TODAY = "2026-11-23";
const PASTA = recipeOf("pasta-tomato") as Recipe;
const CAPRESE = recipeOf("caprese-bread") as Recipe;

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    forgetNutrition();
  });
  disk.files.clear();
});

async function open(recipe: Recipe, onClose = jest.fn()) {
  await render(<RecipeSheet visible recipe={recipe} today={TODAY} onClose={onClose} />);
  return onClose;
}

test("the cover names the dish and its times; the numbers are a serving's", async () => {
  await open(PASTA);
  expect(
    screen.getByRole("header", { name: "Pasta with tomato sauce" }),
  ).toBeOnTheScreen();
  // A line each.
  expect(screen.getByTestId("recipe-times")).toHaveTextContent(
    "Preparation: 5 minCooking: 15 min",
  );
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent("463");
  expect(screen.getByLabelText("Protein, 17 g · 14% of the energy")).toBeOnTheScreen();
});

test("a dish that is not cooked has no cooking time", async () => {
  await open(CAPRESE);
  expect(screen.getByTestId("recipe-times")).toHaveTextContent("Preparation: 10 min");
});

test("the ingredients are the table's foods with their grams, then the steps", async () => {
  await open(PASTA);
  expect(screen.getByTestId("recipe-servings")).toHaveTextContent("2");
  expect(screen.getByTestId("recipe-ingredient-0")).toHaveTextContent(/160 g$/);
  expect(screen.getByTestId("recipe-ingredient-4")).toHaveTextContent(/5 g$/);
  expect(screen.queryByTestId("recipe-ingredient-5")).toBeNull();
  expect(screen.getByTestId("recipe-step-0")).toHaveTextContent(/^1Warm the oil/);
  expect(screen.getByTestId("recipe-step-3")).toBeOnTheScreen();
  expect(screen.queryByTestId("recipe-step-4")).toBeNull();
  expect(
    screen.getByText("Salt, herbs and spices are in the steps: they are not counted."),
  ).toBeOnTheScreen();
  expect(
    screen.getByText("Check the ingredients if you have an allergy or an intolerance."),
  ).toBeOnTheScreen();
});

test("more servings mean more grams, and a serving stays what it was", async () => {
  await open(PASTA);
  await fireEvent.press(screen.getByLabelText("More Servings"));
  await fireEvent.press(screen.getByLabelText("More Servings"));
  expect(screen.getByTestId("recipe-servings")).toHaveTextContent("4");
  expect(screen.getByTestId("recipe-ingredient-0")).toHaveTextContent(/320 g$/);
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent("463");
  await fireEvent.press(screen.getByLabelText("Less Servings"));
  await fireEvent.press(screen.getByLabelText("Less Servings"));
  await fireEvent.press(screen.getByLabelText("Less Servings"));
  expect(screen.getByTestId("recipe-servings")).toHaveTextContent("1");
  expect(screen.getByTestId("recipe-ingredient-0")).toHaveTextContent(/80 g$/);
  // Nobody cooks for none.
  expect(screen.getByTestId("recipe-servings-less")).toBeDisabled();
});

test("«Add to diary» asks the meal and writes one serving's ingredients", async () => {
  await open(PASTA);
  expect(screen.queryByText("Which meal?")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Add to diary" }));
  expect(screen.getByRole("header", { name: "Which meal?" })).toBeOnTheScreen();
  // The diary's day is the phone's: no day is asked.
  expect(screen.queryByText("Which day?")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Lunch" }));
  expect(screen.getByTestId("recipe-added")).toHaveTextContent("Added");
  const lunch = mealsOn(TODAY).lunch;
  expect(lunch.map((portion) => [portion.food.key, portion.grams])).toEqual([
    ["usda-169736", 80],
    ["usda-170460", 150],
    ["usda-171413", 8],
    ["usda-170848", 10],
    ["usda-169230", 3],
  ]);
  expect(mealsOn(TODAY).dinner).toEqual([]);
});

test("the servings read on the sheet do not change what is written", async () => {
  await open(PASTA);
  await fireEvent.press(screen.getByLabelText("More Servings"));
  await fireEvent.press(screen.getByRole("button", { name: "Add to diary" }));
  await fireEvent.press(screen.getByRole("button", { name: "Dinner" }));
  expect(mealsOn(TODAY).dinner[0].grams).toBe(80);
});

test("«Add to my plan» asks the day and the meal", async () => {
  await open(PASTA);
  await fireEvent.press(screen.getByRole("button", { name: "Add to my plan" }));
  expect(screen.getByRole("header", { name: "Which day?" })).toBeOnTheScreen();
  // It starts on today's day of the week.
  expect(screen.getByTestId("recipe-day-mon")).toBeSelected();
  await fireEvent.press(screen.getByTestId("recipe-day-wed"));
  expect(screen.getByTestId("recipe-day-wed")).toBeSelected();
  await fireEvent.press(screen.getByRole("button", { name: "Dinner" }));
  expect(screen.getByTestId("recipe-added")).toBeOnTheScreen();
  expect(loadPlan().wed.dinner).toHaveLength(5);
  expect(loadPlan().mon.dinner).toEqual([]);
  expect(mealsOn(TODAY).dinner).toEqual([]);
});

test("«Cancel» writes nothing and brings the two buttons back", async () => {
  await open(PASTA);
  await fireEvent.press(screen.getByRole("button", { name: "Add to diary" }));
  await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByText("Which meal?")).toBeNull();
  expect(screen.queryByTestId("recipe-added")).toBeNull();
  expect(screen.getByRole("button", { name: "Add to my plan" })).toBeOnTheScreen();
  expect(mealsOn(TODAY).lunch).toEqual([]);
});

test("the recipe is in the language of the app, foods and steps too", async () => {
  await act(async () => saveLanguageChoice("it"));
  await open(PASTA);
  expect(screen.getByRole("header", { name: "Pasta al pomodoro" })).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Come si fa" })).toBeOnTheScreen();
  expect(screen.getByTestId("recipe-times")).toHaveTextContent(
    "Preparazione: 5 minCottura: 15 min",
  );
  expect(screen.getByLabelText("Porzioni: più")).toBeOnTheScreen();
});

test("the cross closes the sheet", async () => {
  const onClose = await open(PASTA);
  await fireEvent.press(screen.getByLabelText("Close"));
  expect(onClose).toHaveBeenCalledTimes(1);
});
