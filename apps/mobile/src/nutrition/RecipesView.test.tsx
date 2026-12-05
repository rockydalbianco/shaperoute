import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { Linking, StyleSheet } from "react-native";

import { saveLanguageChoice } from "../i18n/language";
import { DISH_LOOKS, dishLookOf, PLAIN_LOOK } from "./DishFigure";
import { RECIPE_GROUPS, RECIPES } from "./recipes";
import { recipeRows, RecipesView, WRITE_TO, writeToMuwUrl } from "./RecipesView";
import { forgetNutrition } from "./useNutrition";

// The list stands still, as with «Reduce Motion»: its cards are there at
// once.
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

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    forgetNutrition();
  });
  disk.files.clear();
  jest.restoreAllMocks();
});

test("an odd number of recipes puts the first on a row of its own", () => {
  expect(recipeRows([1, 2, 3])).toEqual([[1], [2, 3]]);
  expect(recipeRows([1, 2, 3, 4])).toEqual([
    [1, 2],
    [3, 4],
  ]);
  expect(recipeRows([1])).toEqual([[1]]);
  expect(recipeRows([])).toEqual([]);
});

test("every recipe has its look, and two cards side by side differ in tint", () => {
  for (const recipe of RECIPES) {
    expect(DISH_LOOKS[recipe.id]).toBeDefined();
  }
  expect(dishLookOf("a-recipe-to-come")).toBe(PLAIN_LOOK);
  for (const group of RECIPE_GROUPS) {
    const rows = recipeRows(RECIPES.filter((recipe) => recipe.group === group));
    for (const row of rows) {
      if (row.length === 2) {
        expect(dishLookOf(row[0].id).tint).not.toBe(dishLookOf(row[1].id).tint);
      }
    }
  }
});

test("the recipes are cards in five groups, as an Italian menu (TASK-563)", async () => {
  await render(<RecipesView today={TODAY} />);
  for (const name of [
    "Breakfast",
    "First courses",
    "Main courses",
    "Desserts",
    "Snacks",
  ]) {
    expect(screen.getByText(name)).toBeOnTheScreen();
  }
  expect(screen.queryByText("Lunch and dinner")).toBeNull();
  for (const recipe of RECIPES) {
    expect(screen.getByTestId(`recipe-${recipe.id}`)).toBeOnTheScreen();
  }
  expect(
    within(screen.getByTestId("recipes-snacks")).getByTestId(
      "recipe-hummus-pita-carrots",
    ),
  ).toBeOnTheScreen();
  expect(
    within(screen.getByTestId("recipes-first")).getByTestId("recipe-pasta-tomato"),
  ).toBeOnTheScreen();
  expect(
    within(screen.getByTestId("recipes-second")).getByTestId(
      "recipe-chicken-rice-broccoli",
    ),
  ).toBeOnTheScreen();
  expect(
    within(screen.getByTestId("recipes-desserts")).getByTestId(
      "recipe-chia-cocoa-pudding",
    ),
  ).toBeOnTheScreen();
});

test("a card says the dish, how many it serves, its time and a serving's calories", async () => {
  await render(<RecipesView today={TODAY} />);
  expect(
    screen.getByLabelText(
      "Pasta with tomato sauce, 2 servings · 20 min, 463 kcal per serving (est.)",
    ),
  ).toBeOnTheScreen();
  expect(
    screen.getByLabelText(/^Porridge with banana and walnuts, 1 serving · 10 min, /),
  ).toBeOnTheScreen();
});

test("a card shows the calories in large, and two labels for servings and time", async () => {
  await render(<RecipesView today={TODAY} />);
  const pasta = within(screen.getByTestId("recipe-pasta-tomato"));
  expect(pasta.getByText("463 kcal")).toBeOnTheScreen();
  expect(pasta.getByText("Per serving (est.)")).toBeOnTheScreen();
  expect(pasta.getByText("2 servings")).toBeOnTheScreen();
  expect(pasta.getByText("20 min")).toBeOnTheScreen();
});

test("a card grows with what it holds: it is never started from no height", async () => {
  // `flex: 1` (flexBasis 0) in its cell, a column, shrank every card to its
  // padding, with the figure and the words spilling out under the next row.
  await render(<RecipesView today={TODAY} />);
  for (const id of ["recipe-pasta-tomato", "recipe-porridge-banana-walnuts"]) {
    const card = StyleSheet.flatten(screen.getByTestId(id).props.style);
    expect(card.flex).toBeUndefined();
    expect(card.flexBasis).toBeUndefined();
    expect(card.flexGrow).toBe(1);
  }
});

test("every recipe has a figure of its dish", () => {
  for (const recipe of RECIPES) {
    expect(DISH_LOOKS[recipe.id].figure).not.toBe("");
    expect(DISH_LOOKS[recipe.id].figure).not.toBe(PLAIN_LOOK.figure);
  }
});

test("the cards are in the language of the app", async () => {
  await act(async () => saveLanguageChoice("it"));
  await render(<RecipesView today={TODAY} />);
  expect(screen.getByRole("header", { name: "Primi" })).toBeOnTheScreen();
  expect(
    screen.getByLabelText(
      "Pasta al pomodoro, 2 porzioni · 20 min, 463 kcal a porzione (stima)",
    ),
  ).toBeOnTheScreen();
});

test("a card opens its recipe, and the cross closes it", async () => {
  await render(<RecipesView today={TODAY} />);
  expect(screen.queryByTestId("recipe-sheet")).toBeNull();
  await fireEvent.press(screen.getByTestId("recipe-pasta-tomato"));
  expect(screen.getByTestId("recipe-name")).toHaveTextContent(
    "Pasta with tomato sauce",
  );
  await fireEvent.press(screen.getByTestId("recipe-close"));
  // The sheet goes down before it is gone.
  await waitFor(() => expect(screen.queryByTestId("recipe-sheet")).toBeNull());
});

test("under the list: who wrote them, and the lines for chefs and shops", async () => {
  await render(<RecipesView today={TODAY} />);
  expect(
    screen.getByText("Home recipes written by MuW, not by a chef."),
  ).toBeOnTheScreen();
  expect(
    screen.getByText("Are you a chef? Write to us to work together."),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(
      "Do you run a supermarket or an online grocery shop? We're looking for a partner: write to us.",
    ),
  ).toBeOnTheScreen();
});

test("«Write to MuW» opens the phone's mail with the subject written", async () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  await render(<RecipesView today={TODAY} />);
  await fireEvent.press(screen.getByRole("link", { name: "Write to MuW" }));
  expect(openURL).toHaveBeenCalledTimes(1);
  expect(openURL).toHaveBeenCalledWith(
    "mailto:hello@getmuw.app?subject=Working%20with%20MuW",
  );
  expect(WRITE_TO).toBe("hello@getmuw.app");
});

test("the subject is in the app's language, and a mail app that is not there is no error", async () => {
  expect(writeToMuwUrl("Zusammenarbeit mit MuW")).toBe(
    "mailto:hello@getmuw.app?subject=Zusammenarbeit%20mit%20MuW",
  );
  jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no mail app"));
  await render(<RecipesView today={TODAY} />);
  await fireEvent.press(screen.getByTestId("recipes-write"));
  expect(screen.getByTestId("nutrition-recipes")).toBeOnTheScreen();
});

test("the members' recipes are off: «Recipes» ends as before, with no «Community recipes»", async () => {
  await render(<RecipesView today={TODAY} />);
  expect(screen.queryByTestId("user-recipes-section")).toBeNull();
  expect(screen.queryByText("Community recipes")).toBeNull();
  expect(screen.queryByText("Write your recipe")).toBeNull();
});
