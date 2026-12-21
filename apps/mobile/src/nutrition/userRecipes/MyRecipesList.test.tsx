import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import type { MemoryDisk } from "../photo/memoryDisk";
import { tableFood } from "../recipeMath";
import { forgetNutrition } from "../useNutrition";
import { type MyRecipe, myRecipeNumbers } from "./myRecipes";
import { recipePhotoUri } from "./myRecipesStore";
import { MyRecipesList } from "./MyRecipesList";
import {
  forgetMyRecipes,
  myRecipe,
  startMyRecipe,
  withNewPhotos,
  writeMyRecipe,
} from "./useMyRecipes";

// «My recipes» (TASK-564 part B): what the user wrote, kept on the phone.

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

afterEach(async () => {
  await act(async () => {
    forgetMyRecipes();
    forgetNutrition();
  });
  disk.files.clear();
});

const PASTA = tableFood("usda-169736")!; // Pasta, dry

/** A recipe that is whole, with a photo, and a draft started after it. */
function writeTwo(): { whole: MyRecipe; draft: MyRecipe } {
  const whole: MyRecipe = {
    ...withNewPhotos(startMyRecipe("en"), ["QUJD"], 10).recipe,
    name: "Grandma's pasta",
    group: "first",
    ingredients: [{ key: PASTA.key, grams: 160 }],
    steps: ["Boil the pasta."],
  };
  const draft: MyRecipe = { ...startMyRecipe("en"), group: "desserts" };
  writeMyRecipe(whole);
  writeMyRecipe(draft);
  return { whole, draft };
}

test("with no recipe the list says so and offers to write the first", async () => {
  await render(<MyRecipesList />);
  expect(screen.getByRole("header", { name: "My recipes" })).toBeOnTheScreen();
  expect(screen.getByTestId("my-recipes-none")).toHaveTextContent(
    "No recipes of yours yet. Write the first one.",
  );
  await fireEvent.press(screen.getByText("Write your recipe"));
  expect(screen.getByTestId("wizard-count")).toHaveTextContent(
    "Your recipe · Step 1 of 4",
  );
});

test("the recipes are shown the last started first, a draft marked", async () => {
  const { whole } = writeTwo();
  await render(<MyRecipesList />);
  expect(screen.queryByTestId("my-recipes-none")).toBeNull();
  const kcal = myRecipeNumbers(whole, [])!.kcal;
  expect(screen.getByTestId("my-recipe-mine-1")).toHaveTextContent(
    `Grandma's pastaFirst courses · ${kcal} kcal per serving (est.)Delete recipe`,
  );
  expect(screen.getByTestId("my-recipe-mine-2")).toHaveTextContent(
    "Untitled recipeDraft · DessertsDelete recipe",
  );
  const shown = screen.getAllByTestId(/^my-recipe-mine-\d+$/);
  expect(shown.map((row) => row.props.testID)).toEqual([
    "my-recipe-mine-2",
    "my-recipe-mine-1",
  ]);
});

test("a touch opens the guide on the recipe, and what is written there shows in the list", async () => {
  writeTwo();
  await render(<MyRecipesList />);
  await fireEvent.press(screen.getByTestId("my-recipe-mine-2-open"));
  expect(screen.getByTestId("wizard-group-desserts")).toBeChecked();
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Apple cake");
  await fireEvent.press(screen.getByTestId("wizard-close"));
  expect(screen.getByTestId("my-recipe-mine-2")).toHaveTextContent(
    "Apple cakeDraft · DessertsDelete recipe",
  );
});

test("a recipe written from the list is added to it", async () => {
  await render(<MyRecipesList />);
  await fireEvent.press(screen.getByTestId("my-recipes-write"));
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Soup");
  await fireEvent.press(screen.getByTestId("wizard-close"));
  expect(screen.getByTestId("my-recipe-mine-1")).toHaveTextContent(
    "SoupDraftDelete recipe",
  );
});

test("«Delete recipe» asks first, and «Cancel» keeps the recipe", async () => {
  writeTwo();
  await render(<MyRecipesList />);
  await fireEvent.press(screen.getByTestId("my-recipe-mine-1-delete"));
  expect(screen.getByTestId("my-recipe-mine-1-ask")).toHaveTextContent(
    "Delete this recipe? It is removed from this phone, with its photos.CancelDelete",
  );
  await fireEvent.press(screen.getByTestId("my-recipe-mine-1-keep"));
  expect(screen.queryByTestId("my-recipe-mine-1-ask")).toBeNull();
  expect(myRecipe("mine-1")).not.toBeNull();
});

test("a recipe deleted leaves the list and the phone, with its photos", async () => {
  const { whole } = writeTwo();
  await render(<MyRecipesList />);
  expect(recipePhotoUri(whole.photos[0])).not.toBeNull();
  await fireEvent.press(screen.getByTestId("my-recipe-mine-1-delete"));
  await fireEvent.press(screen.getByTestId("my-recipe-mine-1-delete-yes"));
  expect(screen.queryByTestId("my-recipe-mine-1")).toBeNull();
  expect(screen.getByTestId("my-recipe-mine-2")).toBeOnTheScreen();
  expect(myRecipe("mine-1")).toBeNull();
  expect(recipePhotoUri(whole.photos[0])).toBeNull();
});

describe("what part C1 gives the list", () => {
  test("left out, the list is the one of part B", async () => {
    writeTwo();
    await render(<MyRecipesList />);
    expect(screen.getByTestId("my-recipes-write")).toBeOnTheScreen();
    expect(screen.queryByText("On MuW")).toBeNull();
  });

  test("`under` stands under each row; `writeButton` off hides the button", async () => {
    writeTwo();
    await render(
      <MyRecipesList
        writeButton={false}
        under={(recipe) => <Text testID={`said-${recipe.id}`}>{recipe.name}</Text>}
      />,
    );
    expect(screen.queryByTestId("my-recipes-write")).toBeNull();
    expect(screen.getByTestId("said-mine-1")).toHaveTextContent("Grandma's pasta");
    expect(screen.getByTestId("my-recipe-mine-1")).toContainElement(
      screen.getByTestId("said-mine-1"),
    );
    expect(screen.getByTestId("said-mine-2")).toBeOnTheScreen();
  });

  test("`deleteQuestion` gives the question for a recipe; null keeps the list's own", async () => {
    writeTwo();
    await render(
      <MyRecipesList
        deleteQuestion={(recipe) => (recipe.id === "mine-1" ? "Also from MuW?" : null)}
      />,
    );
    await fireEvent.press(screen.getByTestId("my-recipe-mine-1-delete"));
    expect(screen.getByTestId("my-recipe-mine-1-ask")).toHaveTextContent(
      "Also from MuW?CancelDelete",
    );
    await fireEvent.press(screen.getByTestId("my-recipe-mine-1-keep"));
    await fireEvent.press(screen.getByTestId("my-recipe-mine-2-delete"));
    expect(screen.getByTestId("my-recipe-mine-2-ask")).toHaveTextContent(
      "Delete this recipe? It is removed from this phone, with its photos.CancelDelete",
    );
  });

  test("`beforeDelete` is done first: its words keep the recipe, null lets it go", async () => {
    writeTwo();
    const beforeDelete = jest
      .fn<Promise<string | null>, [MyRecipe]>()
      .mockResolvedValueOnce("Not now.")
      .mockResolvedValueOnce(null);
    await render(<MyRecipesList beforeDelete={beforeDelete} />);
    await fireEvent.press(screen.getByTestId("my-recipe-mine-1-delete"));
    await fireEvent.press(screen.getByTestId("my-recipe-mine-1-delete-yes"));
    expect(
      await screen.findByTestId("my-recipe-mine-1-delete-problem"),
    ).toHaveTextContent("Not now.");
    expect(beforeDelete.mock.calls[0][0].id).toBe("mine-1");
    expect(myRecipe("mine-1")).not.toBeNull();
    // Asked again, the words of before are gone.
    await fireEvent.press(screen.getByTestId("my-recipe-mine-1-keep"));
    await fireEvent.press(screen.getByTestId("my-recipe-mine-1-delete"));
    expect(screen.queryByTestId("my-recipe-mine-1-delete-problem")).toBeNull();
    await fireEvent.press(screen.getByTestId("my-recipe-mine-1-delete-yes"));
    await act(async () => {});
    expect(myRecipe("mine-1")).toBeNull();
    expect(screen.queryByTestId("my-recipe-mine-1")).toBeNull();
  });
});
