import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { saveLanguageChoice } from "../../i18n/language";
import { AddTiles } from "./AddTiles";

// The other ways to a food, over the lists of the new «Add food» (TASK-694
// part A2, rule 9). The photo, the fourth, is in AddFoodPagePhoto.test.tsx.

const mockOn = { quickAdd: true };
jest.mock("../quickAddOn", () => ({
  get QUICK_ADD_ON() {
    return mockOn.quickAdd;
  },
}));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

afterEach(async () => {
  mockOn.quickAdd = true;
  mockWindow.width = 390;
  mockWindow.fontScale = 1;
  await act(async () => saveLanguageChoice("phone"));
});

async function show() {
  const calls = {
    onQuick: jest.fn(),
    onBarcode: jest.fn(),
    onOwn: jest.fn(),
    onPhoto: jest.fn(),
  };
  await render(<AddTiles {...calls} />);
  return calls;
}

function names() {
  return screen.getAllByRole("button").map((button) => button.props.accessibilityLabel);
}

function way() {
  return StyleSheet.flatten(screen.getByTestId("add-food-tiles").props.style)
    .flexDirection;
}

test("three ways, each with its words first and then what it does", async () => {
  const calls = await show();
  expect(names()).toEqual([
    "Quick add, Just the calories, no food or grams",
    "Barcode, Type the code",
    "My food, Add my own food",
  ]);
  await fireEvent.press(screen.getByTestId("add-food-quick"));
  expect(calls.onQuick).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId("add-food-barcode"));
  expect(calls.onBarcode).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId("add-food-own"));
  expect(calls.onOwn).toHaveBeenCalledTimes(1);
});

test("without «Quick add» there are two", async () => {
  mockOn.quickAdd = false;
  await show();
  expect(names()).toEqual(["Barcode, Type the code", "My food, Add my own food"]);
});

test("beside each other where their words have room, else one under the other", async () => {
  await show();
  expect(way()).toBe("row");
  // The narrowest iPhone: «Schnelleintrag» would be broken in two.
  mockWindow.width = 320;
  await show();
  expect(way()).toBe("column");
  mockWindow.width = 390;
  mockWindow.fontScale = 1.4;
  await show();
  expect(way()).toBe("column");
});

test("in Italian", async () => {
  await act(async () => saveLanguageChoice("it"));
  await show();
  expect(screen.getByText("Cibo mio")).toBeOnTheScreen();
});
