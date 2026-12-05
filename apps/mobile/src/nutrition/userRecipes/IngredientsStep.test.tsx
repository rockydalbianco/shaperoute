import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";

import type { Food } from "../foods";
import type { MemoryDisk } from "../photo/memoryDisk";
import { tableFood } from "../recipeMath";
import { forgetNutrition } from "../useNutrition";
import { IngredientsStep } from "./IngredientsStep";
import { type MyRecipe, myRecipeNumbers, newMyRecipe } from "./myRecipes";

// The ingredients of a recipe the user writes (TASK-564 part B): foods of
// the list with their grams, or a line typed by hand that is not counted.

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(async () => {
  await act(async () => {
    forgetNutrition();
  });
  disk.files.clear();
});

const PASTA = tableFood("usda-169736")!; // Pasta, dry

const SAUCE: Food = {
  key: "own-3",
  name: "Grandma's sauce",
  kcalPer100g: 80,
  proteinPer100g: null,
  carbsPer100g: null,
  fatPer100g: null,
  source: "own",
};

/** The recipe as the step last gave it. */
let now: MyRecipe;

function Harness({ start, ownFoods }: { start: MyRecipe; ownFoods: readonly Food[] }) {
  const [recipe, setRecipe] = useState(start);
  return (
    <IngredientsStep
      recipe={recipe}
      ownFoods={ownFoods}
      language="en"
      onChange={(next) => {
        now = next;
        setRecipe(next);
      }}
    />
  );
}

async function show(
  ingredients: MyRecipe["ingredients"] = [],
  ownFoods: readonly Food[] = [],
) {
  const start = { ...newMyRecipe("mine-1", "en"), servings: 2, ingredients };
  now = start;
  await render(<Harness start={start} ownFoods={ownFoods} />);
}

function kcal(): string {
  const numbers = myRecipeNumbers(now, [SAUCE]);
  return numbers === null ? "—" : String(numbers.kcal);
}

test("with no ingredient the step says how to add one, and has no numbers", async () => {
  await show();
  expect(
    screen.getByText(
      "Search each ingredient in the list and type its grams, for all the servings.",
    ),
  ).toBeOnTheScreen();
  expect(screen.getByText("Add an ingredient")).toBeOnTheScreen();
  expect(screen.getByText("Can't find it? Type it by hand")).toBeOnTheScreen();
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent("—");
});

test("a food found in the list is added with its grams, under the sheet's own title", async () => {
  await show();
  await fireEvent.press(screen.getByTestId("wizard-add-ingredient"));
  expect(screen.getByRole("header", { name: "Add an ingredient" })).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByTestId("add-food-search"), "pasta dry");
  await fireEvent.press(screen.getByTestId(`add-food-result-${PASTA.key}`));
  await fireEvent.changeText(screen.getByTestId("add-food-grams-input"), "160");
  await fireEvent.press(screen.getByTestId("add-food-confirm"));
  expect(now.ingredients).toEqual([{ key: PASTA.key, grams: 160 }]);
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent(kcal());
  expect(Number(kcal())).toBeGreaterThan(0);
});

test("the grams of an ingredient change, and the numbers follow", async () => {
  await show([{ key: PASTA.key, grams: 160 }]);
  const before = Number(kcal());
  await fireEvent.press(screen.getByTestId("recipe-ingredient-0-more"));
  expect(now.ingredients).toEqual([{ key: PASTA.key, grams: 170 }]);
  expect(Number(kcal())).toBeGreaterThan(before);
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent(kcal());
});

test("a line typed by hand is kept as text and is not counted", async () => {
  await show([{ key: PASTA.key, grams: 160 }]);
  const before = kcal();
  await fireEvent.press(screen.getByTestId("wizard-type-ingredient"));
  // Nothing typed: nothing to add.
  expect(screen.getByTestId("wizard-ingredient-text-add")).toBeDisabled();
  await fireEvent.changeText(
    screen.getByTestId("wizard-ingredient-text-input"),
    "  a pinch  of salt ",
  );
  await fireEvent.press(screen.getByTestId("wizard-ingredient-text-add"));
  expect(now.ingredients).toEqual([
    { key: PASTA.key, grams: 160 },
    { text: "a pinch of salt" },
  ]);
  expect(screen.getByTestId("wizard-ingredient-1")).toHaveTextContent(
    "a pinch of saltRemove",
  );
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent(before);
  expect(screen.getByTestId("wizard-uncounted")).toBeOnTheScreen();
  // The field is gone until asked again.
  expect(screen.queryByTestId("wizard-ingredient-text")).toBeNull();

  await fireEvent.press(screen.getByTestId("wizard-ingredient-1-remove"));
  expect(now.ingredients).toEqual([{ key: PASTA.key, grams: 160 }]);
  expect(screen.queryByTestId("wizard-uncounted")).toBeNull();
});

test("«Cancel» gives up the line being typed", async () => {
  await show();
  await fireEvent.press(screen.getByTestId("wizard-type-ingredient"));
  await fireEvent.changeText(
    screen.getByTestId("wizard-ingredient-text-input"),
    "salt",
  );
  await fireEvent.press(screen.getByTestId("wizard-ingredient-text-cancel"));
  expect(now.ingredients).toEqual([]);
  expect(screen.getByTestId("wizard-type-ingredient")).toBeOnTheScreen();
});

test("a food of the user's is counted here and marked to be published as text", async () => {
  await show([], [SAUCE]);
  await fireEvent.press(screen.getByTestId("wizard-add-ingredient"));
  // With nothing typed the search shows the user's own foods.
  await fireEvent.press(screen.getByTestId("add-food-result-own-3"));
  await fireEvent.changeText(screen.getByTestId("add-food-grams-input"), "200");
  await fireEvent.press(screen.getByTestId("add-food-confirm"));
  expect(now.ingredients).toEqual([
    { key: "own-3", grams: 200, ownName: "Grandma's sauce" },
  ]);
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent("80");
  expect(screen.queryByTestId("wizard-uncounted")).toBeNull();
});

test("a food this phone no longer has stays as its name, uncounted", async () => {
  await show([{ key: "own-3", grams: 200, ownName: "Grandma's sauce" }], []);
  expect(screen.getByTestId("wizard-ingredient-0")).toHaveTextContent(
    "Grandma's sauce · 200 gRemove",
  );
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent("—");
  expect(screen.getByTestId("wizard-uncounted")).toBeOnTheScreen();
});
