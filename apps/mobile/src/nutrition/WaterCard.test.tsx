import { act, fireEvent, render, screen } from "@testing-library/react-native";

import type { Units } from "../units/units";
import { DiaryView } from "./DiaryView";
import type { MemoryDisk } from "./photo/memoryDisk";
import { forgetNutrition } from "./useNutrition";
import { WaterCard } from "./WaterCard";
import { WATER_ON } from "./waterOn";
import { addGlass, forgetWater, saveWaterChoice, WATER_FILE } from "./waterStore";

// «Water» under the meals of the diary (TASK-611): «+ 1 glass», «−», the
// day's total, a bar only with the user's own target.

let mockUnits: Units = "km";

jest.mock("../units/useUnits", () => ({ useUnits: () => mockUnits }));
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("./photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

const DAY = "2026-12-16";

afterEach(async () => {
  await act(async () => {
    forgetWater();
    forgetNutrition();
  });
  disk.files.clear();
  mockUnits = "km";
});

test("a day with no glass shows «—» and no bar, and «−» does nothing", async () => {
  await render(<WaterCard day={DAY} />);
  expect(screen.getByText("Water")).toBeOnTheScreen();
  expect(screen.getByTestId("water-total")).toHaveTextContent("— ›");
  expect(screen.queryByTestId("water-bar", { includeHiddenElements: true })).toBeNull();
  expect(screen.getByTestId("water-less")).toBeDisabled();
});

test("«+ 1 glass» adds 250 ml, «−» takes it away", async () => {
  await render(<WaterCard day={DAY} />);
  await fireEvent.press(screen.getByText("+ 1 glass"));
  await fireEvent.press(screen.getByText("+ 1 glass"));
  expect(screen.getByTestId("water-total")).toHaveTextContent("500 ml ›");
  await fireEvent.press(screen.getByTestId("water-less"));
  expect(screen.getByTestId("water-total")).toHaveTextContent("250 ml ›");
  expect(disk.files.has(`file:///documents/${WATER_FILE}`)).toBe(true);
});

test("the glasses of another day are not this day's", async () => {
  addGlass("2026-12-15", "km");
  await render(<WaterCard day={DAY} />);
  expect(screen.getByTestId("water-total")).toHaveTextContent("— ›");
});

test("with the user's target, «done of target» and a bar", async () => {
  saveWaterChoice(2, 2000);
  addGlass(DAY, "km");
  addGlass(DAY, "km");
  await render(<WaterCard day={DAY} />);
  expect(screen.getByTestId("water-total")).toHaveTextContent("500 of 2000 ml ›");
  expect(
    screen.getByTestId("water-bar-fill", { includeHiddenElements: true }),
  ).toHaveStyle({ width: "25%" });
});

test("with miles, fluid ounces", async () => {
  mockUnits = "mi";
  await render(<WaterCard day={DAY} />);
  await fireEvent.press(screen.getByText("+ 1 glass"));
  await fireEvent.press(screen.getByText("+ 1 glass"));
  expect(screen.getByTestId("water-total")).toHaveTextContent("16 fl oz ›");
  expect(screen.getByTestId("water-more")).toHaveProp(
    "accessibilityLabel",
    "Add a glass of 8 fl oz",
  );
});

test("a screen reader hears the name and the total, and what the buttons do", async () => {
  addGlass(DAY, "km");
  await render(<WaterCard day={DAY} />);
  expect(screen.getByTestId("water-open")).toHaveProp(
    "accessibilityLabel",
    "Water, 250 ml",
  );
  expect(screen.getByTestId("water-less")).toHaveProp(
    "accessibilityLabel",
    "Remove a glass",
  );
});

test("the sheet saves the glass and the target", async () => {
  await render(<WaterCard day={DAY} />);
  await fireEvent.press(screen.getByTestId("water-open"));
  await fireEvent.press(screen.getByTestId("water-glass-4"));
  await fireEvent.changeText(screen.getByTestId("water-target-input"), "1500");
  await fireEvent.press(screen.getByTestId("water-save"));
  await fireEvent.press(screen.getByText("+ 1 glass"));
  expect(screen.getByTestId("water-total")).toHaveTextContent("500 of 1500 ml ›");
});

test("off, the diary is as it was: no water", async () => {
  expect(WATER_ON).toBe(false);
  addGlass(DAY, "km");
  await render(<DiaryView today={DAY} />);
  expect(screen.getByTestId("meal-lunch")).toBeOnTheScreen();
  expect(screen.queryByTestId("water-card")).toBeNull();
  expect(screen.queryByText("Water")).toBeNull();
  expect(screen.queryByText("+ 1 glass")).toBeNull();
});
