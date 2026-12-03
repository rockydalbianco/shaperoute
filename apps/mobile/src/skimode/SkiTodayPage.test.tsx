import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { color } from "../theme/tokens";
import { tintOver } from "../ui/tint";

import { SkiTodayPage } from "./SkiTodayPage";

// «Today», the first page of the ski mode (TASK-429 part A): its title, the
// resort of the day, and «Record your day», which starts the recording the
// app always had.

test("shows «Today», the resort of the day and «Record your day»", async () => {
  await render(<SkiTodayPage onRecord={jest.fn()} resort={<Text>Alpe Bianca</Text>} />);
  expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  expect(screen.getByText("Alpe Bianca")).toBeOnTheScreen();
  expect(screen.getByText("Record your day")).toBeOnTheScreen();
});

test("«Record your day» starts the day", async () => {
  const onRecord = jest.fn();
  await render(<SkiTodayPage onRecord={onRecord} resort={null} />);
  await fireEvent.press(screen.getByRole("button", { name: "Record your day" }));
  expect(onRecord).toHaveBeenCalledTimes(1);
});

// TASK-523 part G5 (ADR-0417): the resort in the snow's ice-blue hero, with
// the sign of skiing in a square filled with it; «Record your day» yellow.

const backgroundOf = (testID: string) =>
  StyleSheet.flatten(
    screen.getByTestId(testID, { includeHiddenElements: true }).props.style,
  ).backgroundColor;

test("the resort in the ice-blue hero, «Record your day» still yellow", async () => {
  await render(<SkiTodayPage onRecord={jest.fn()} resort={<Text>Alpe Bianca</Text>} />);
  expect(backgroundOf("ski-today-hero")).toBe(
    tintOver(color.sport.snow, color.surface),
  );
  expect(backgroundOf("ski-today-square")).toBe(color.sport.snow);
  expect(screen.getByTestId("ski-today-hero")).toContainElement(
    screen.getByText("Alpe Bianca"),
  );
  expect(backgroundOf("ski-record")).toBe(color.accent);
});
