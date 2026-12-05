import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { saveSport } from "../settings/sport";
import { SportButton } from "../settings/SportButton";
import { saveLanguageChoice } from "../i18n/language";
import { color } from "../theme/tokens";
import { NutritionFamily, TILE_NAME_MIN_SCALE } from "./NutritionTile";
import { forgetNutrition } from "./useNutrition";

// The page stands still, as with «Reduce Motion»: its numbers are there at
// once. What moves is tried in CountUp.test.tsx and Ring.test.tsx.
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system");
jest.mock("../settings/sport", () => {
  const actual =
    jest.requireActual<typeof import("../settings/sport")>("../settings/sport");
  return {
    ...actual,
    loadSport: jest.fn(() => "run"),
    saveSport: jest.fn(),
  };
});
// «Nutrition» as it will be with the native build: on.
jest.mock("./nutritionOn", () => ({ NUTRITION_ON: true }));

afterEach(async () => {
  await act(async () => forgetNutrition());
  jest.mocked(saveSport).mockClear();
});

const openPanel = () =>
  fireEvent.press(screen.getByRole("button", { name: "Sport, Run" }));

test("«Nutrition» is a family of its own, after the sports", async () => {
  await render(<SportButton />);
  await openPanel();
  const titles = screen.getAllByRole("header").map((header) => header.props.children);
  expect(titles[titles.length - 1]).toBe("Food");
  const food = within(screen.getByTestId("sport-family-food"));
  // A button, not one of the sports to choose from.
  expect(food.getByRole("button", { name: "Nutrition" })).toBeOnTheScreen();
  expect(food.queryByRole("radio")).toBeNull();
});

test("the tile opens the page and the sport stays the one chosen", async () => {
  await render(<SportButton />);
  await openPanel();
  expect(screen.queryByTestId("nutrition-page")).toBeNull();
  await fireEvent.press(screen.getByTestId("nutrition-tile"));
  expect(screen.getByTestId("nutrition-page")).toBeOnTheScreen();
  // The first time the page opens on its door (part J).
  expect(screen.getByTestId("welcome-how")).toBeOnTheScreen();
  expect(saveSport).not.toHaveBeenCalled();
  expect(screen.getByRole("radio", { name: "Run" })).toBeChecked();
});

test("«Close» takes the page away and the panel is there again", async () => {
  await render(<SportButton />);
  await openPanel();
  await fireEvent.press(screen.getByTestId("nutrition-tile"));
  await fireEvent.press(screen.getByTestId("nutrition-close"));
  expect(screen.queryByTestId("nutrition-page")).toBeNull();
  expect(screen.getByTestId("sport-panel")).toBeOnTheScreen();
});

test("the tile's name stays on one line, smaller when it is long", async () => {
  await act(async () => saveLanguageChoice("it"));
  await render(<NutritionFamily size={104} />);
  // «Alimentazione» broke in two in the simulator («Alimentazio / ne»).
  const name = within(screen.getByTestId("nutrition-tile")).getByText("Alimentazione");
  expect(name.props.numberOfLines).toBe(1);
  expect(name.props.adjustsFontSizeToFit).toBe(true);
  expect(name.props.minimumFontScale).toBe(TILE_NAME_MIN_SCALE);
  await act(async () => saveLanguageChoice("phone"));
});

test("the tile shows a line sign as the sports beside it, no emoji (TASK-540)", async () => {
  await render(<NutritionFamily size={104} />);
  const tile = within(screen.getByTestId("nutrition-tile"));
  const sign = tile.getByTestId("nutrition-tile-sign", { includeHiddenElements: true });
  expect(sign.props.tintColor).toBe(color.text);
  expect(tile.queryByText("🥗")).toBeNull();
});
