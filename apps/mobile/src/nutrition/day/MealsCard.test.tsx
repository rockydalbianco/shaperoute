import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import type { ComponentProps } from "react";
import { StyleSheet } from "react-native";

import { saveLanguageChoice } from "../../i18n/language";
import { color, MIN_TAP_SIZE } from "../../theme/tokens";
import type { MemoryDisk } from "../photo/memoryDisk";
import { type DayMeals, NO_MEALS } from "../plan";
import { forgetNutrition, writeDay } from "../useNutrition";
import { food, PASTA, plate, TODAY, YESTERDAY } from "./day.testing";
import { MealsCard } from "./MealsCard";

// The four meals of the new «Diary» in one card (TASK-694, rule 6).

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(async () => {
  mockWindow.fontScale = 1;
  mockWindow.width = 390;
  await act(async () => {
    saveLanguageChoice("phone");
    forgetNutrition();
  });
  disk.files.clear();
});

/** Pasta and a plate written as its calories: 284 and 120. */
const LUNCH: DayMeals = {
  ...NO_MEALS,
  lunch: [food(PASTA, 180), plate("Side salad", 120)],
};

async function show(
  meals: DayMeals = NO_MEALS,
  fields: Partial<ComponentProps<typeof MealsCard>> = {},
) {
  const calls = { onAdd: jest.fn(), onPortion: jest.fn(), onSame: jest.fn() };
  await render(
    <MealsCard
      day={TODAY}
      today={TODAY}
      meals={meals}
      language="en"
      {...calls}
      {...fields}
    />,
  );
  return calls;
}

test("four meals, each with its name and its «+»", async () => {
  const { onAdd } = await show();
  const names = screen.getAllByRole("header").map((each) => each.props.children);
  expect(names).toEqual(["Breakfast", "Lunch", "Dinner", "Snacks"]);
  for (const [meal, name] of [
    ["breakfast", "Breakfast"],
    ["lunch", "Lunch"],
    ["dinner", "Dinner"],
    ["snacks", "Snacks"],
  ]) {
    expect(screen.getByTestId(`meal-${meal}-kcal`)).toHaveTextContent("—");
    const add = screen.getByRole("button", { name: `Add food, ${name}` });
    expect(add).toHaveStyle({ width: MIN_TAP_SIZE, height: MIN_TAP_SIZE });
    await fireEvent.press(add);
    expect(onAdd).toHaveBeenLastCalledWith(meal);
  }
});

test("an empty meal touched adds its first food; a screen reader has the «+» alone", async () => {
  const { onAdd } = await show();
  await fireEvent.press(screen.getByTestId("meal-dinner-row"));
  expect(onAdd).toHaveBeenCalledWith("dinner");
  expect(screen.getAllByRole("button")).toHaveLength(4);
});

test("a meal says its foods in a line, and opens them one by one", async () => {
  const { onAdd, onPortion } = await show(LUNCH);
  expect(screen.getByTestId("meal-lunch-foods")).toHaveTextContent(
    "Pasta, cooked · Side salad",
  );
  expect(screen.getByTestId("meal-lunch-kcal")).toHaveTextContent("404 kcal");
  const row = screen.getByRole("button", {
    name: "Lunch, 404 kcal, Pasta, cooked · Side salad",
    expanded: false,
  });
  expect(screen.queryByTestId("meal-lunch-portion-0")).toBeNull();

  await fireEvent.press(row);
  expect(onAdd).not.toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: /^Lunch, 404 kcal/, expanded: true }),
  ).toBeOnTheScreen();
  // The line is the list now: no food is written twice.
  expect(screen.queryByTestId("meal-lunch-foods")).toBeNull();
  const pasta = screen.getByRole("button", { name: "Pasta, cooked, 180 g, 284 kcal" });
  expect(pasta).toHaveStyle({ minHeight: MIN_TAP_SIZE });
  await fireEvent.press(pasta);
  expect(onPortion).toHaveBeenCalledWith("lunch", 0);
  // A plate written as its calories has no grams to say.
  await fireEvent.press(screen.getByRole("button", { name: "Side salad, 120 kcal" }));
  expect(onPortion).toHaveBeenLastCalledWith("lunch", 1);

  await fireEvent.press(screen.getByTestId("meal-lunch-row"));
  expect(screen.queryByTestId("meal-lunch-portion-0")).toBeNull();
  expect(screen.getByTestId("meal-lunch-foods")).toBeOnTheScreen();
});

test("two meals can be open at once", async () => {
  await show({ ...LUNCH, dinner: [plate("Soup", 200)] });
  await fireEvent.press(screen.getByTestId("meal-lunch-row"));
  await fireEvent.press(screen.getByTestId("meal-dinner-row"));
  expect(screen.getByTestId("meal-lunch-portion-0")).toBeOnTheScreen();
  expect(screen.getByTestId("meal-dinner-portion-0")).toBeOnTheScreen();
});

test("«Same as yesterday» only on an empty meal the day before has", async () => {
  await act(async () => {
    writeDay(YESTERDAY, { ...LUNCH, dinner: [plate("Soup", 200)] });
  });
  const { onAdd, onSame } = await show({ ...NO_MEALS, dinner: [plate("Pizza", 800)] });
  const same = screen.getByRole("button", { name: "Lunch: same as yesterday" });
  expect(same).toHaveTextContent("Same as yesterday");
  expect(same).toHaveStyle({ minHeight: MIN_TAP_SIZE });
  await fireEvent.press(same);
  expect(onSame).toHaveBeenCalledWith("lunch");
  expect(onAdd).not.toHaveBeenCalled();
  // Dinner has its own already; yesterday's breakfast was empty too.
  expect(screen.getAllByText("Same as yesterday")).toHaveLength(1);
});

test("on a day before it is the day before that one", async () => {
  await act(async () => {
    writeDay("2026-12-16", LUNCH);
  });
  const { onSame } = await show(NO_MEALS, { day: YESTERDAY });
  await fireEvent.press(
    screen.getByRole("button", { name: "Lunch: same as the day before" }),
  );
  expect(screen.getByText("Same as the day before")).toBeOnTheScreen();
  expect(onSame).toHaveBeenCalledWith("lunch");
});

test("what a photo leaves is under its own meal", async () => {
  const native = jest.requireActual<typeof import("react-native")>("react-native");
  await show(NO_MEALS, {
    under: (meal) => (meal === "dinner" ? <native.Text>Reading…</native.Text> : null),
  });
  expect(
    within(screen.getByTestId("meal-dinner")).getByText("Reading…"),
  ).toBeOnTheScreen();
  expect(within(screen.getByTestId("meal-lunch")).queryByText("Reading…")).toBeNull();
});

test.each([
  { width: 390, fontScale: 1, beside: true },
  { width: 360, fontScale: 1, beside: true },
  { width: 320, fontScale: 1, beside: false },
  { width: 390, fontScale: 2, beside: false },
])(
  "on $width points with a text of $fontScale the calories are beside the name: $beside",
  async ({ width, fontScale, beside }) => {
    mockWindow.width = width;
    mockWindow.fontScale = fontScale;
    await show(LUNCH);
    const around = screen.getByTestId("meal-lunch-kcal").parent;
    expect(StyleSheet.flatten(around?.props.style)?.flexDirection).toBe(
      beside ? "row" : undefined,
    );
    expect(screen.getByTestId("meal-lunch-kcal")).toHaveTextContent("404 kcal");
  },
);

test("in Italian, and with no colour that judges a meal", async () => {
  await act(async () => saveLanguageChoice("it"));
  await show({ ...NO_MEALS, dinner: [plate("Festa", 4000)] }, { language: "it" });
  for (const name of ["Colazione", "Pranzo", "Spuntini"]) {
    expect(screen.getByRole("header", { name })).toBeOnTheScreen();
  }
  const drawn = JSON.stringify(screen.toJSON());
  for (const judging of [color.energy, color.error, color.warning]) {
    expect(drawn).not.toContain(judging);
  }
});
