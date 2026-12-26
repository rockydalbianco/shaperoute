import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import type { ComponentProps } from "react";

import { food, PASTA, plate, TODAY, YESTERDAY } from "../day/day.testing";
import type { MemoryDisk } from "../photo/memoryDisk";
import { NO_MEALS } from "../plan";
import {
  addFood,
  forgetNutrition,
  mealsOn,
  writeDay,
  writeRecipe,
} from "../useNutrition";
import { AddFoodPage } from "./AddFoodPage";
import { MINE_SHOWN } from "./AddLists";

// The lists of the new «Add food» (TASK-694 part A2) and the other ways to
// a food: «Quick add», one's own, the barcode, the recipes.

jest.mock("../quickAddOn", () => ({ QUICK_ADD_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

const APPLE = "usda-171688";
const CODE = "3017620422003";

afterEach(async () => {
  await act(async () => forgetNutrition());
  disk.files.clear();
});

async function show(fields: Partial<ComponentProps<typeof AddFoodPage>> = {}) {
  await render(
    <AddFoodPage visible day={TODAY} meal="dinner" onClose={jest.fn()} {...fields} />,
  );
}

function button(name: string | RegExp) {
  return screen.getByRole("button", { name });
}

function tab(name: string) {
  return screen.getByRole("tab", { name });
}

function row(key: string) {
  return screen.getByTestId(`add-food-row-${key}`);
}

function search(text: string) {
  return fireEvent.changeText(screen.getByTestId("add-food-search"), text);
}

async function type(id: string, text: string) {
  await fireEvent.changeText(screen.getByTestId(id), text);
}

/** «Pasta, cooked 180»: a meal of today in short. */
function eaten(meal: keyof typeof NO_MEALS) {
  return mealsOn(TODAY)[meal].map((portion) => `${portion.food.name} ${portion.grams}`);
}

/** The titles over the rows, in their order. */
function titles() {
  return within(screen.getByTestId("add-food-lists"))
    .getAllByRole("header")
    .map((header) => header.props.children);
}

test("an empty «Recent» and an empty «My foods» say what comes there", async () => {
  await show();
  expect(tab("Recent")).toBeSelected();
  expect(screen.getByText("Foods you add to your diary show up here.")).toBeVisible();
  await fireEvent.press(tab("My foods"));
  expect(tab("My foods")).toBeSelected();
  expect(tab("Recent")).not.toBeSelected();
  expect(screen.getByText("No foods of yours yet. Add the first one.")).toBeVisible();
});

test("the first food of one's own, from its empty list to the meal", async () => {
  await show();
  await fireEvent.press(tab("My foods"));
  await fireEvent.press(screen.getByTestId("add-food-first-own"));
  await type("own-food-name", "Rye loaf");
  await type("own-food-kcal", "240");
  await fireEvent.press(screen.getByTestId("own-food-save"));
  // MuW proposes no portion: its grams are typed.
  expect(screen.getByTestId("add-food-grams-input")).toHaveDisplayValue("");
  await type("add-food-grams-input", "50");
  await fireEvent.press(button("Add to dinner"));
  expect(eaten("dinner")).toEqual(["Rye loaf 50"]);
  // It stays on the list the food is in.
  expect(tab("My foods")).toBeSelected();
  expect(row("own-1")).toHaveTextContent("Rye loafAdded · 50 g · 120 kcal");
});

test("«My foods» are by name, thirty at a time", async () => {
  await act(async () => {
    for (let index = MINE_SHOWN + 2; index > 0; index -= 1) {
      addFood({ name: `Food ${String(index).padStart(2, "0")}`, kcalPer100g: 100 });
    }
  });
  await show();
  await fireEvent.press(tab("My foods"));
  const rows = () => screen.getAllByTestId(/^add-food-row-own-\d+$/);
  expect(rows()).toHaveLength(MINE_SHOWN);
  expect(rows()[0]).toHaveTextContent("Food 01100 kcal / 100 g");
  await fireEvent.press(button("Show more"));
  expect(rows()).toHaveLength(MINE_SHOWN + 2);
  expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
});

test("a food of one's own rewritten counts as it is now, in the meal too", async () => {
  await act(async () => {
    const bread = addFood({ name: "Rye loaf", kcalPer100g: 240 });
    writeDay(TODAY, { ...NO_MEALS, dinner: [{ food: bread!, grams: 50 }] });
  });
  await show();
  await fireEvent.press(row("own-1"));
  await type("add-food-grams-input", "100");
  await fireEvent.press(button("Edit"));
  await type("own-food-kcal", "250");
  await fireEvent.press(screen.getByTestId("own-food-save"));
  // The grams typed before «Edit» are still there.
  expect(screen.getByTestId("add-food-grams-input")).toHaveDisplayValue("100");
  await fireEvent.press(button("Save"));
  expect(mealsOn(TODAY).dinner).toEqual([
    { food: expect.objectContaining({ key: "own-1", kcalPer100g: 250 }), grams: 100 },
  ]);
  expect(row("own-1")).toHaveTextContent("Rye loafAdded · 100 g · 250 kcal");
});

test("Android's «back» goes from the form of one's own food to its grams", async () => {
  await act(async () => {
    addFood({ name: "Rye loaf", kcalPer100g: 240 });
  });
  await show();
  await search("rye loaf");
  await fireEvent.press(row("own-1"));
  await fireEvent.press(button("Edit"));
  await fireEvent(screen.getByTestId("add-food"), "requestClose");
  expect(screen.getByTestId("add-food-grams")).toBeOnTheScreen();
});

test("a food of one's own deleted leaves the lists, not the meal", async () => {
  await act(async () => {
    const bread = addFood({ name: "Rye loaf", kcalPer100g: 240 });
    writeDay(YESTERDAY, { ...NO_MEALS, dinner: [{ food: bread!, grams: 50 }] });
  });
  await show();
  await fireEvent.press(button("Add Rye loaf, 50 g, 120 kcal"));
  await fireEvent.press(row("own-1"));
  await fireEvent.press(button("Edit"));
  await fireEvent.press(screen.getByTestId("own-food-delete"));
  expect(row("own-1")).toHaveTextContent(/Added/);
  await fireEvent.press(button("Remove Rye loaf"));
  expect(screen.queryByTestId("add-food-row-own-1")).toBeNull();
});

test("the search has the user's foods, the table's and the recipes", async () => {
  await act(async () => {
    addFood({ name: "Pasta of mine", kcalPer100g: 300 });
  });
  await show();
  await search("pasta");
  expect(row("own-1")).toHaveTextContent("Pasta of mineMy food · 300 kcal / 100 g");
  expect(row(PASTA)).toBeOnTheScreen();
  expect(titles()).toEqual(["Recipes"]);
  expect(screen.getByTestId("add-food-recipe-pasta-tomato")).toBeOnTheScreen();
  expect(
    screen.queryByTestId("add-food-recipe-greek-yogurt-berries-granola"),
  ).toBeNull();
  // The tabs are for who is not looking for a name.
  expect(screen.queryByRole("tab")).toBeNull();
});

test("«+» on a food that is found keeps the search", async () => {
  await act(async () => {
    writeDay(YESTERDAY, { ...NO_MEALS, lunch: [food(PASTA, 180)] });
  });
  await show();
  await search("pasta cooked");
  await fireEvent.press(button("Add Pasta, cooked, 180 g, 284 kcal"));
  expect(screen.getByTestId("add-food-search")).toHaveDisplayValue("pasta cooked");
  expect(row(PASTA)).toHaveTextContent(/Added/);
});

test("with nothing found, what was typed is the name of a new one", async () => {
  await show();
  await search("zzyzx stew");
  expect(screen.getByText("No food found.")).toBeVisible();
  await fireEvent.press(screen.getByTestId("add-food-quick"));
  expect(screen.getByTestId("quick-add-name")).toHaveDisplayValue("zzyzx stew");
  await fireEvent.press(button("Back"));
  await fireEvent.press(screen.getByTestId("add-food-own"));
  expect(screen.getByTestId("own-food-name")).toHaveDisplayValue("zzyzx stew");
});

test("«Quick add» goes on top of «Recent», and its name changes its numbers", async () => {
  await show();
  await fireEvent.press(tab("Recipes"));
  await fireEvent.press(button("Quick add, Just the calories, no food or grams"));
  await type("quick-add-name", "Pizza out");
  await type("quick-add-kcal", "900");
  await fireEvent.press(screen.getByTestId("quick-add-confirm"));
  expect(tab("Recent")).toBeSelected();
  // No grams: it was written as its calories.
  expect(row("quick:pizza out")).toHaveTextContent("Pizza outAdded · 900 kcal");

  await fireEvent.press(row("quick:pizza out"));
  await type("quick-add-kcal", "850");
  await fireEvent.press(screen.getByTestId("quick-add-confirm"));
  expect(mealsOn(TODAY).dinner).toHaveLength(1);
  expect(row("quick:pizza out")).toHaveTextContent("Pizza outAdded · 850 kcal");
});

test("the name of a plate not in the meal does as its «+», for the finger alone", async () => {
  await act(async () => {
    writeDay(YESTERDAY, { ...NO_MEALS, dinner: [plate("Pizza out", 900)] });
  });
  await show();
  expect(button("Add Pizza out, 900 kcal")).toBeOnTheScreen();
  expect(screen.queryByTestId("add-food-row-quick:pizza out")).toBeNull();
  await fireEvent.press(
    screen.getByTestId("add-food-row-quick:pizza out", { includeHiddenElements: true }),
  );
  expect(mealsOn(TODAY).dinner).toEqual([plate("Pizza out", 900)]);
});

test("a code the phone knows goes to its grams, or to the ones of the meal", async () => {
  await act(async () => {
    const spread = addFood({ name: "Spread", kcalPer100g: 540, barcode: CODE });
    writeDay(TODAY, { ...NO_MEALS, dinner: [{ food: spread!, grams: 20 }] });
  });
  const look = async () => {
    await fireEvent.press(button("Barcode, Type the code"));
    await type("barcode-input", CODE);
    await fireEvent.press(screen.getByTestId("barcode-look-up"));
    await fireEvent.press(screen.getByTestId("barcode-use"));
  };
  await show({ meal: "breakfast" });
  await look();
  await fireEvent.press(button("Add to breakfast"));
  expect(eaten("breakfast")).toEqual(["Spread 20"]);

  await look();
  await type("add-food-grams-input", "30");
  await fireEvent.press(button("Save"));
  expect(eaten("breakfast")).toEqual(["Spread 30"]);
  expect(eaten("dinner")).toEqual(["Spread 20"]);
});

test("a code nobody knows becomes a food of one's own, with its code", async () => {
  const fetchFn = jest.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ code: CODE, status: 0 }),
  })) as unknown as typeof fetch;
  await show({ fetchFn });
  await fireEvent.press(screen.getByTestId("add-food-barcode"));
  await type("barcode-input", CODE);
  await fireEvent.press(screen.getByTestId("barcode-look-up"));
  await fireEvent.press(await screen.findByTestId("barcode-own"));
  await type("own-food-name", "Spread");
  await type("own-food-kcal", "540");
  await fireEvent.press(screen.getByTestId("own-food-save"));
  await type("add-food-grams-input", "20");
  await fireEvent.press(button("Add to dinner"));
  expect(mealsOn(TODAY).dinner[0].food).toMatchObject({
    name: "Spread",
    barcode: CODE,
  });
});

test("the recipes start from the dishes of the meal", async () => {
  await show();
  await fireEvent.press(tab("Recipes"));
  expect(titles()).toEqual([
    "First courses",
    "Main courses",
    "Desserts",
    "Breakfast",
    "Snacks",
  ]);
  await fireEvent.press(button("Add to dinner"));
  await fireEvent.press(screen.getByRole("radio", { name: "Breakfast" }));
  expect(titles()).toEqual([
    "Breakfast",
    "Snacks",
    "Desserts",
    "First courses",
    "Main courses",
  ]);
});

test("«+» on a recipe adds the foods of one serving, and «✓» takes those alone away", async () => {
  // The oil of the salad is not the recipe's: it stays.
  await act(async () => {
    writeDay(TODAY, { ...NO_MEALS, dinner: [food("usda-171413", 10)] });
  });
  await show();
  const [oil] = mealsOn(TODAY).dinner;
  await fireEvent.press(tab("Recipes"));
  const recipe = () => screen.getByTestId("add-food-recipe-pasta-tomato");
  expect(recipe()).toHaveTextContent("Pasta with tomato sauce1 serving · 463 kcal");
  await fireEvent.press(button("Add Pasta with tomato sauce, 463 kcal"));
  expect(
    mealsOn(TODAY)
      .dinner.slice(1)
      .map((portion) => portion.grams),
  ).toEqual([80, 150, 8, 10, 3]);
  expect(recipe()).toHaveTextContent(
    "Pasta with tomato sauceAdded · 1 serving · 463 kcal",
  );
  // Its foods are foods of the meal as any.
  await fireEvent.press(tab("Recent"));
  expect(row("usda-169736")).toHaveTextContent(/Added · 80 g/);

  await fireEvent.press(tab("Recipes"));
  await fireEvent.press(button("Remove Pasta with tomato sauce"));
  expect(mealsOn(TODAY).dinner).toHaveLength(1);
  expect(mealsOn(TODAY).dinner[0]).toBe(oil);
  // A food that only the recipe brought was never «recent».
  await fireEvent.press(tab("Recent"));
  expect(screen.queryByTestId("add-food-row-usda-169736")).toBeNull();
  expect(row("usda-171413")).toHaveTextContent(/Added · 10 g/);
});

test("one food of a recipe is changed or taken away as any, and its row stays", async () => {
  await show();
  await fireEvent.press(tab("Recipes"));
  await fireEvent.press(button("Add Pasta with tomato sauce, 463 kcal"));
  await fireEvent.press(tab("Recent"));
  const order = () =>
    screen.getAllByTestId(/^add-food-row-usda-\d+$/).map((each) => each.props.testID);
  const before = order();
  await fireEvent.press(row("usda-170460"));
  await type("add-food-grams-input", "120");
  await fireEvent.press(button("Save"));
  await fireEvent.press(screen.getByTestId("add-food-row-usda-169736-sign"));
  await fireEvent.press(screen.getByTestId("add-food-row-usda-169736-sign"));
  expect(order()).toEqual(before);
  await fireEvent.press(screen.getByTestId("add-food-row-usda-169736-sign"));

  // The recipe takes away what is still there of it, the changed food too.
  await fireEvent.press(tab("Recipes"));
  await fireEvent.press(button("Remove Pasta with tomato sauce"));
  expect(mealsOn(TODAY)).toEqual(NO_MEALS);
});

test("a recipe the user changed is added as they changed it", async () => {
  await act(async () => {
    writeRecipe("pasta-tomato", { servings: 1, ingredients: [food(PASTA, 200)] });
  });
  await show();
  await fireEvent.press(tab("Recipes"));
  await fireEvent.press(button("Add Pasta with tomato sauce, 316 kcal"));
  await fireEvent.press(button("Remove Pasta with tomato sauce"));
  expect(mealsOn(TODAY)).toEqual(NO_MEALS);
});

test("the name of a recipe opens it, and its «Add to diary» is on the day of the page", async () => {
  await show({ day: YESTERDAY });
  await fireEvent.press(tab("Recipes"));
  await fireEvent.press(screen.getByTestId("add-food-recipe-pasta-tomato"));
  expect(screen.getByTestId("recipe-name")).toHaveTextContent(
    "Pasta with tomato sauce",
  );
  await fireEvent.press(screen.getByTestId("recipe-to-diary"));
  await fireEvent.press(screen.getByTestId("recipe-meal-dinner"));
  expect(mealsOn(YESTERDAY).dinner).toHaveLength(5);
  expect(mealsOn(TODAY)).toEqual(NO_MEALS);
  await fireEvent.press(screen.getByTestId("recipe-close"));

  // It says so on the page too, and can be taken away from there.
  expect(screen.getByTestId("add-food-recipe-pasta-tomato")).toHaveTextContent(/Added/);
  await fireEvent.press(tab("Recent"));
  expect(row("usda-169736")).toHaveTextContent(/Added · 80 g/);
  await fireEvent.press(tab("Recipes"));
  await fireEvent.press(button("Remove Pasta with tomato sauce"));
  expect(mealsOn(YESTERDAY)).toEqual(NO_MEALS);
});

test("a recipe added from its page to another meal is there when the title changes", async () => {
  await show();
  await fireEvent.press(tab("Recipes"));
  await fireEvent.press(screen.getByTestId("add-food-recipe-pasta-tomato"));
  await fireEvent.press(screen.getByTestId("recipe-to-diary"));
  await fireEvent.press(screen.getByTestId("recipe-meal-lunch"));
  await fireEvent.press(screen.getByTestId("recipe-close"));
  const recipe = () => screen.getByTestId("add-food-recipe-pasta-tomato");
  expect(recipe()).not.toHaveTextContent(/Added/);
  await fireEvent.press(button("Add to dinner"));
  await fireEvent.press(screen.getByRole("radio", { name: "Lunch" }));
  expect(recipe()).toHaveTextContent(/Added/);
});

test("the recipe page looked at and closed adds nothing", async () => {
  await act(async () => {
    writeDay(TODAY, { ...NO_MEALS, dinner: [food(APPLE, 150)] });
  });
  await show();
  const before = mealsOn(TODAY);
  await fireEvent.press(tab("Recipes"));
  await fireEvent.press(screen.getByTestId("add-food-recipe-pasta-tomato"));
  await fireEvent.press(screen.getByTestId("recipe-close"));
  expect(mealsOn(TODAY)).toBe(before);
  expect(screen.getByTestId("add-food-recipe-pasta-tomato")).not.toHaveTextContent(
    /Added/,
  );
});
