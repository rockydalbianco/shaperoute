import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";

import { food, PASTA, plate } from "../day/day.testing";
import { EditPortion } from "./EditPortion";

// A food touched in the new «Diary» (TASK-694 part A2): the page of «Add
// food» on its grams, or on the numbers of a «Quick add».

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

async function show(fields: Partial<ComponentProps<typeof EditPortion>> = {}) {
  const calls = { onPortion: jest.fn(), onRemove: jest.fn(), onClose: jest.fn() };
  await render(
    <EditPortion
      visible
      meal="lunch"
      portion={food(PASTA, 180)}
      language="en"
      {...calls}
      {...fields}
    />,
  );
  return calls;
}

test("a food opens on its grams, to save or to remove", async () => {
  const { onPortion, onRemove } = await show();
  const grams = screen.getByTestId("add-food-grams-input");
  expect(grams).toHaveDisplayValue("180");
  await fireEvent.changeText(grams, "90");
  await fireEvent.press(screen.getByRole("button", { name: "Save" }));
  expect(onPortion).toHaveBeenCalledWith(food(PASTA, 90));
  await fireEvent.press(screen.getByRole("button", { name: "Remove" }));
  expect(onRemove).toHaveBeenCalledTimes(1);
});

test("a «Quick add» opens on its numbers, with no grams", async () => {
  const { onPortion } = await show({ portion: plate("Pizza out", 900) });
  expect(screen.queryByTestId("add-food-grams-input")).toBeNull();
  await fireEvent.changeText(screen.getByTestId("quick-add-kcal"), "850");
  await fireEvent.press(screen.getByTestId("quick-add-confirm"));
  expect(onPortion).toHaveBeenCalledWith(plate("Pizza out", 850));
});

test("the diary is what it goes back to: «✕», and no «‹»", async () => {
  const { onClose } = await show();
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  await fireEvent(screen.getByTestId("edit-portion"), "requestClose");
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("closed, or with no food any more, there is nothing", async () => {
  await show({ visible: false });
  expect(screen.queryByTestId("edit-portion")).toBeNull();
  await show({ portion: null });
  expect(screen.queryByTestId("edit-portion")).toBeNull();
});
