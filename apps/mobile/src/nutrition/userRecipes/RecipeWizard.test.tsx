import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { saveLanguageChoice } from "../../i18n/language";
import type { MemoryDisk } from "../photo/memoryDisk";
import { tableFood } from "../recipeMath";
import { forgetNutrition } from "../useNutrition";
import { isDraft, type MyRecipe, myRecipeNumbers, newMyRecipe } from "./myRecipes";
import { MY_RECIPES_FILE } from "./myRecipesStore";
import { RecipeWizard } from "./RecipeWizard";
import { forgetMyRecipes, myRecipe, writeMyRecipe } from "./useMyRecipes";

// The guided writing of a recipe (TASK-564 part B): from nothing to a
// recipe kept on the phone, with no account and no network.

jest.mock("./userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const fetchSpy = jest.spyOn(globalThis, "fetch");

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    forgetMyRecipes();
    forgetNutrition();
  });
  disk.files.clear();
  disk.state.failing = false;
  fetchSpy.mockClear();
});

const FILE = `file:///documents/${MY_RECIPES_FILE}`;
const PASTA = tableFood("usda-169736")!; // Pasta, dry

function kept(): { next: number; recipes: MyRecipe[] } {
  return JSON.parse(disk.files.get(FILE)!);
}

async function open(recipeId: string | null = null, onClose = jest.fn()) {
  await render(<RecipeWizard visible recipeId={recipeId} onClose={onClose} />);
  return onClose;
}

async function next() {
  await fireEvent.press(screen.getByTestId("wizard-next"));
}

/** «Add an ingredient»: the food `key` found by `query`, with its grams. */
async function addFood(query: string, key: string, grams: string) {
  await fireEvent.press(screen.getByTestId("wizard-add-ingredient"));
  await fireEvent.changeText(screen.getByTestId("add-food-search"), query);
  await fireEvent.press(screen.getByTestId(`add-food-result-${key}`));
  await fireEvent.changeText(screen.getByTestId("add-food-grams-input"), grams);
  await fireEvent.press(screen.getByTestId("add-food-confirm"));
}

test("the guide takes a recipe from nothing to saved on the phone", async () => {
  const onClose = await open();
  expect(screen.getByTestId("wizard-count")).toHaveTextContent(
    "Your recipe · Step 1 of 4",
  );
  expect(screen.getByRole("header", { name: "The dish" })).toBeOnTheScreen();
  expect(screen.getByText("Saved on this phone as you write.")).toBeOnTheScreen();
  expect(disk.files.has(FILE)).toBe(false);

  // The first thing written keeps the recipe.
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Grandma's pasta ");
  expect(kept().recipes).toHaveLength(1);
  expect(kept().recipes[0].name).toBe("Grandma's pasta ");
  await fireEvent.press(screen.getByTestId("wizard-group-first"));
  expect(screen.getByTestId("wizard-group-first")).toBeSelected();
  expect(screen.getByTestId("wizard-servings")).toHaveTextContent("2");
  await fireEvent.press(screen.getByTestId("wizard-servings-more"));
  await fireEvent.changeText(screen.getByTestId("wizard-prep"), "5");
  await fireEvent.changeText(screen.getByTestId("wizard-cook"), "12 min");

  await next();
  expect(screen.getByRole("header", { name: "Photos" })).toBeOnTheScreen();
  expect(
    screen.getByText("You need at least one photo to publish the recipe."),
  ).toBeOnTheScreen();

  await next();
  expect(screen.getByRole("header", { name: "Ingredients" })).toBeOnTheScreen();
  await addFood("pasta dry", PASTA.key, "240");

  await next();
  expect(screen.getByRole("header", { name: "How to make it" })).toBeOnTheScreen();
  expect(screen.queryByTestId("wizard-next")).toBeNull();
  await fireEvent.changeText(
    screen.getByTestId("wizard-step-0-input"),
    " Boil the pasta. ",
  );
  expect(onClose).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("wizard-save"));

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(kept()).toEqual({
    next: 2,
    recipes: [
      {
        ...newMyRecipe("mine-1", "en"),
        name: "Grandma's pasta",
        group: "first",
        servings: 3,
        prepMin: 5,
        cookMin: 12,
        ingredients: [{ key: PASTA.key, grams: 240 }],
        steps: ["Boil the pasta."],
      },
    ],
  });
  expect(isDraft(myRecipe("mine-1")!)).toBe(false);
  // Nothing of it is a number of calories, and nothing left the phone.
  expect(disk.files.get(FILE)).not.toMatch(/kcal|calor|protein|carb|fat/i);
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("«Save» stops and says what is missing, and each line leads to its step", async () => {
  const onClose = await open();
  await next();
  await next();
  await next();
  expect(screen.queryByTestId("wizard-missing")).toBeNull();
  await fireEvent.press(screen.getByTestId("wizard-save"));
  expect(onClose).not.toHaveBeenCalled();
  expect(disk.files.has(FILE)).toBe(false);
  expect(screen.getByTestId("wizard-missing")).toHaveTextContent(
    "Before you save:Write the name.Choose the category.Add at least one ingredient.Write at least one step.",
  );

  await fireEvent.changeText(screen.getByTestId("wizard-step-0-input"), "Boil.");
  expect(screen.queryByTestId("wizard-missing-step")).toBeNull();

  await fireEvent.press(screen.getByTestId("wizard-missing-name"));
  expect(screen.getByRole("header", { name: "The dish" })).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Pasta");
  await fireEvent.press(screen.getByTestId("wizard-group-first"));
  await next();
  await next();
  await next();
  expect(screen.getByTestId("wizard-missing")).toHaveTextContent(
    "Before you save:Add at least one ingredient.",
  );
  await fireEvent.press(screen.getByTestId("wizard-save"));
  expect(onClose).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByTestId("wizard-missing-ingredient"));
  await fireEvent.press(screen.getByTestId("wizard-type-ingredient"));
  await fireEvent.changeText(
    screen.getByTestId("wizard-ingredient-text-input"),
    "pasta, a handful each",
  );
  await fireEvent.press(screen.getByTestId("wizard-ingredient-text-add"));
  await next();
  expect(screen.queryByTestId("wizard-missing")).toBeNull();
  await fireEvent.press(screen.getByTestId("wizard-save"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(isDraft(myRecipe("mine-1")!)).toBe(false);
});

test("a food of the list moves the numbers of a serving; a line typed by hand does not", async () => {
  await open();
  await next();
  await next();
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent("—");
  expect(screen.queryByTestId("wizard-uncounted")).toBeNull();

  await addFood("pasta dry", PASTA.key, "160");
  const counted = myRecipeNumbers(myRecipe("mine-1")!, [])!.kcal;
  expect(counted).toBeGreaterThan(0);
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent(String(counted));
  expect(screen.queryByTestId("wizard-uncounted")).toBeNull();

  await fireEvent.press(screen.getByTestId("wizard-type-ingredient"));
  await fireEvent.changeText(
    screen.getByTestId("wizard-ingredient-text-input"),
    "400 g of grandma's sauce",
  );
  await fireEvent.press(screen.getByTestId("wizard-ingredient-text-add"));
  expect(myRecipe("mine-1")!.ingredients).toEqual([
    { key: PASTA.key, grams: 160 },
    { text: "400 g of grandma's sauce" },
  ]);
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent(String(counted));
  expect(screen.getByTestId("wizard-uncounted")).toHaveTextContent(
    "Calories count only the ingredients from the list.",
  );
});

test("closing half way leaves a draft, and the guide opens on it again", async () => {
  const onClose = await open();
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Soup");
  await fireEvent.press(screen.getByTestId("wizard-close"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(isDraft(myRecipe("mine-1")!)).toBe(true);

  await screen.unmount();
  await open("mine-1");
  expect(screen.getByTestId("wizard-name")).toHaveDisplayValue("Soup");
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Onion soup");
  expect(kept().recipes.map((recipe) => recipe.name)).toEqual(["Onion soup"]);
});

test("opening the guide and closing it writes nothing", async () => {
  const onClose = await open();
  await next();
  await fireEvent.press(screen.getByTestId("wizard-back"));
  await fireEvent.press(screen.getByTestId("wizard-close"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(disk.files.size).toBe(0);
});

test("a full phone is said, and the recipe holds while the app is open", async () => {
  await open();
  disk.state.failing = true;
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Soup");
  expect(screen.getByTestId("wizard-not-kept")).toHaveTextContent(
    "This recipe could not be kept on the phone. Try again.",
  );
  expect(myRecipe("mine-1")!.name).toBe("Soup");
  disk.state.failing = false;
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Soups");
  expect(screen.queryByTestId("wizard-not-kept")).toBeNull();
});

test("a recipe keeps the language it was started in", async () => {
  await act(async () => {
    saveLanguageChoice("it");
  });
  await open();
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Zuppa");
  expect(myRecipe("mine-1")!.language).toBe("it");
  await screen.unmount();
  await act(async () => {
    saveLanguageChoice("en");
    writeMyRecipe({ ...myRecipe("mine-1")!, name: "Zuppa di cipolle" });
  });
  expect(myRecipe("mine-1")!.language).toBe("it");
});

test("in Italian the guide speaks Italian", async () => {
  await act(async () => {
    saveLanguageChoice("it");
  });
  await open();
  expect(screen.getByTestId("wizard-count")).toHaveTextContent(
    "La tua ricetta · Passo 1 di 4",
  );
  expect(screen.getByRole("header", { name: "Il piatto" })).toBeOnTheScreen();
  expect(
    screen.getByText("Si salva su questo telefono mentre scrivi."),
  ).toBeOnTheScreen();
  expect(screen.getByText("Categoria")).toBeOnTheScreen();
  await next();
  await next();
  expect(screen.getByText("Non lo trovi? Scrivilo a mano")).toBeOnTheScreen();
  await next();
  await fireEvent.press(screen.getByTestId("wizard-save"));
  expect(screen.getByTestId("wizard-missing-name")).toHaveTextContent(
    "Scrivi il nome.",
  );
  expect(screen.getByTestId("wizard-missing-ingredient")).toHaveTextContent(
    "Aggiungi almeno un ingrediente.",
  );
});
