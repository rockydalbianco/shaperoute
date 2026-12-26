import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import type { ComponentProps } from "react";
import { StyleSheet } from "react-native";

import { saveLanguageChoice } from "../../i18n/language";
import { food, PASTA } from "../day/day.testing";
import type { Food } from "../foods";
import { GramsStep, stepped } from "./GramsStep";

// How much of a food, in the new «Add food» (TASK-694 part A2).

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

afterEach(async () => {
  mockWindow.fontScale = 1;
  await act(async () => saveLanguageChoice("phone"));
});

const GRANOLA: Food = {
  key: "own-1",
  name: "Granola",
  kcalPer100g: 450,
  proteinPer100g: null,
  carbsPer100g: null,
  fatPer100g: null,
  source: "own",
};

async function show(fields: Partial<ComponentProps<typeof GramsStep>> = {}) {
  const calls = {
    onPortion: jest.fn(),
    onRemove: jest.fn(),
    onBack: jest.fn(),
    onClose: jest.fn(),
  };
  await render(
    <GramsStep
      food={food(PASTA, 1).food}
      language="en"
      meal="dinner"
      start=""
      written={false}
      {...calls}
      {...fields}
    />,
  );
  return calls;
}

function grams() {
  return screen.getByTestId("add-food-grams-input");
}

test("«−» and «+» go to the round number near, fives and then tens", () => {
  expect([0, 12, 45, 50, 52, 150].map((from) => stepped(from, 1))).toEqual([
    5, 15, 50, 60, 60, 160,
  ]);
  expect([150, 60, 52, 50, 12, 5, 3].map((from) => stepped(from, -1))).toEqual([
    140, 50, 50, 45, 10, 1, 1,
  ]);
  expect(stepped(4996, 1)).toBe(5000);
  expect(stepped(5000, 1)).toBe(5000);
});

test("a food never written has no grams, and nothing to add yet", async () => {
  const { onPortion } = await show();
  expect(screen.getByRole("header", { name: "Pasta, cooked" })).toBeOnTheScreen();
  expect(screen.getByLabelText("158 kcal per 100 g")).toHaveTextContent(
    "158 kcal / 100 g",
  );
  expect(grams()).toHaveDisplayValue("");
  expect(screen.getByLabelText("Estimate, —")).toBeOnTheScreen();
  expect(screen.queryByTestId("add-food-macros")).toBeNull();
  expect(screen.getByRole("button", { name: "Add to dinner" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Less Grams" })).toBeDisabled();
  await fireEvent.press(screen.getByTestId("add-food-confirm"));
  expect(onPortion).not.toHaveBeenCalled();
});

test("what is typed says what it holds, and is what is written", async () => {
  const { onPortion } = await show();
  await fireEvent.changeText(grams(), "180");
  expect(screen.getByLabelText("Estimate, 284 kcal")).toBeOnTheScreen();
  // 180 g of the table's pasta: 5.8, 30.9 and 0.9 in 100 g.
  const macros = within(screen.getByTestId("add-food-macros"));
  for (const label of ["Protein, 10 g", "Carbs, 56 g", "Fat, 2 g"]) {
    expect(macros.getByLabelText(label)).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByRole("button", { name: "Add to dinner" }));
  expect(onPortion).toHaveBeenCalledWith({
    food: expect.objectContaining({ key: PASTA }),
    grams: 180,
  });
});

test("the round buttons change the grams of the last time", async () => {
  await show({ start: "150" });
  await fireEvent.press(screen.getByRole("button", { name: "More Grams" }));
  expect(grams()).toHaveDisplayValue("160");
  await fireEvent.press(screen.getByRole("button", { name: "Less Grams" }));
  await fireEvent.press(screen.getByRole("button", { name: "Less Grams" }));
  expect(grams()).toHaveDisplayValue("140");
});

test("grams a portion does not weigh are not added", async () => {
  await show({ start: "150" });
  for (const text of ["0", "5001", "abc"]) {
    await fireEvent.changeText(grams(), text);
    expect(screen.getByLabelText("Estimate, —")).toBeOnTheScreen();
    expect(screen.getByTestId("add-food-confirm")).toBeDisabled();
  }
});

test("one that is in the diary is saved or removed", async () => {
  const { onPortion, onRemove } = await show({ start: "150", written: true });
  expect(screen.queryByText("Add to dinner")).toBeNull();
  await fireEvent.changeText(grams(), "90");
  await fireEvent.press(screen.getByRole("button", { name: "Save" }));
  expect(onPortion).toHaveBeenCalledWith(expect.objectContaining({ grams: 90 }));
  await fireEvent.press(screen.getByRole("button", { name: "Remove" }));
  expect(onRemove).toHaveBeenCalledTimes(1);
});

test("a food written with its calories alone has no macros, and can be edited", async () => {
  const onEdit = jest.fn();
  await show({ food: GRANOLA, start: "40", onEdit });
  expect(screen.getByLabelText("Estimate, 180 kcal")).toBeOnTheScreen();
  expect(screen.queryByTestId("add-food-macros")).toBeNull();
  await fireEvent.changeText(grams(), "45");
  await fireEvent.press(screen.getByRole("button", { name: "Edit" }));
  // What was typed is not lost on the way.
  expect(onEdit).toHaveBeenCalledWith("45");
});

test("a product of Open Food Facts says where its numbers are from", async () => {
  await show({ food: { ...GRANOLA, fromOpenFoodFacts: true } });
  expect(
    screen.getByLabelText("450 kcal per 100 g, from Open Food Facts"),
  ).toHaveTextContent("450 kcal / 100 g · from Open Food Facts");
  expect(screen.queryByTestId("add-food-edit-own")).toBeNull();
});

test("«‹» goes back and «✕» closes; with no lists behind there is no «‹»", async () => {
  const { onBack, onClose } = await show();
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(onBack).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  await show({ onBack: undefined });
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
});

test("with a large text the three stand one under the other", async () => {
  mockWindow.fontScale = 1.5;
  await show({ start: "150" });
  expect(
    StyleSheet.flatten(screen.getByTestId("add-food-macros").props.style),
  ).toMatchObject({ flexDirection: "column" });
});

test("in Italian", async () => {
  await act(async () => saveLanguageChoice("it"));
  await show({ language: "it", start: "150" });
  expect(screen.getByRole("button", { name: "Aggiungi a cena" })).toBeOnTheScreen();
  expect(screen.getByLabelText("Stima, 237 kcal")).toBeOnTheScreen();
});
