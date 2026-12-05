import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { AddToFeed } from "./AddToFeed";

// «Recipe» in the Feed's «+» (TASK-564 part C2, ADR-0442): the last entry,
// there only while the users' recipes are on; chosen, its flow opens in
// the sheet, and once a recipe is on MuW the sheet closes and the Feed
// reads again.

// The switch, turned by each test.
const mockSwitch = { on: false };
jest.mock("../nutrition/userRecipes/userRecipesOn", () => ({
  get USER_RECIPES_ON() {
    return mockSwitch.on;
  },
}));
jest.mock("expo-file-system");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));
// The flow has its own tests (RecipePostFlow.test.tsx): here what the
// sheet does when it ends.
const mockFlow: { done: ((published: boolean) => void) | null } = { done: null };
jest.mock("./RecipePostFlow", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    RecipePostFlow: ({ onDone }: { onDone: (published: boolean) => void }) => {
      mockFlow.done = onDone;
      return <Text testID="recipe-flow">the flow of a recipe</Text>;
    },
  };
});

async function openSheet(onActivityPosted = jest.fn()) {
  await render(<AddToFeed available onActivityPosted={onActivityPosted} />);
  await fireEvent.press(screen.getByRole("button", { name: "Add to Feed" }));
  return onActivityPosted;
}

beforeEach(() => {
  mockSwitch.on = false;
  mockFlow.done = null;
});

test("off, the «+» is the one of before: no «Recipe»", async () => {
  await openSheet();
  expect(screen.getByText("Stretching routine")).toBeOnTheScreen();
  expect(screen.queryByTestId("feed-add-recipe")).toBeNull();
  expect(screen.queryByText("Recipe")).toBeNull();
  expect(screen.queryByTestId("recipe-flow")).toBeNull();
});

test("on, «Recipe» is the last entry, with its line and its sign", async () => {
  mockSwitch.on = true;
  await openSheet();
  const entries = screen.getAllByTestId(/^feed-add-[a-z]+$/);
  const last = entries[entries.length - 1];
  expect(last).toHaveProp("testID", "feed-add-recipe");
  expect(last).toHaveTextContent("RecipeShare a recipe of yours, with photo and steps");
  expect(
    screen.getByTestId("feed-add-icon-recipe", { includeHiddenElements: true }),
  ).toBeTruthy();
});

test("chosen, its flow opens in the sheet, under «Recipe», with «‹» back to the list", async () => {
  mockSwitch.on = true;
  await openSheet();
  await fireEvent.press(screen.getByTestId("feed-add-recipe"));
  expect(screen.getByRole("header", { name: "Recipe" })).toBeOnTheScreen();
  expect(screen.getByTestId("recipe-flow")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("feed-add-back"));
  expect(screen.queryByTestId("recipe-flow")).toBeNull();
  expect(screen.getByRole("header", { name: "Add to Feed" })).toBeOnTheScreen();
});

test("a recipe went on MuW: the sheet closes and the Feed reads again", async () => {
  mockSwitch.on = true;
  const onActivityPosted = await openSheet();
  await fireEvent.press(screen.getByTestId("feed-add-recipe"));
  expect(onActivityPosted).not.toHaveBeenCalled();
  await act(async () => mockFlow.done?.(true));
  expect(onActivityPosted).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("recipe-flow")).toBeNull();
});

test("nothing published: the sheet closes and the Feed is not read again", async () => {
  mockSwitch.on = true;
  const onActivityPosted = await openSheet();
  await fireEvent.press(screen.getByTestId("feed-add-recipe"));
  await act(async () => mockFlow.done?.(false));
  expect(onActivityPosted).not.toHaveBeenCalled();
  expect(screen.queryByTestId("recipe-flow")).toBeNull();
});
