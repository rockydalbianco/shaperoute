import { fireEvent, render, screen } from "@testing-library/react-native";

import { GRAMS } from "./plan";
import { tableFood } from "./recipeMath";
import { gramsStep, RecipeIngredient, steppedGrams } from "./RecipeIngredient";

/** «Pasta, dry» of USDA's table. */
const PASTA = tableFood("usda-169736")!;

test("a step is a gram for a pinch, five for a handful, ten for the rest", () => {
  expect(gramsStep(5)).toBe(1);
  expect(gramsStep(19)).toBe(1);
  expect(gramsStep(20)).toBe(5);
  expect(gramsStep(99)).toBe(5);
  expect(gramsStep(100)).toBe(10);
});

test("down and up are each other's way back, within what a portion weighs", () => {
  expect(steppedGrams(160, true)).toBe(170);
  expect(steppedGrams(170, false)).toBe(160);
  expect(steppedGrams(100, false)).toBe(95);
  expect(steppedGrams(95, true)).toBe(100);
  expect(steppedGrams(20, false)).toBe(19);
  expect(steppedGrams(GRAMS.min, false)).toBe(GRAMS.min);
  expect(steppedGrams(GRAMS.max, true)).toBe(GRAMS.max);
});

async function row(grams: number, removable = true) {
  const onGrams = jest.fn();
  const onRemove = jest.fn();
  await render(
    <RecipeIngredient
      portion={{ food: PASTA, grams }}
      index={0}
      language="en"
      onGrams={onGrams}
      onRemove={removable ? onRemove : undefined}
    />,
  );
  return { onGrams, onRemove };
}

test("the row says the food and its grams, and «−» and «+» move them", async () => {
  const { onGrams } = await row(160);
  expect(screen.getByLabelText("Pasta, dry, 160 g")).toBeOnTheScreen();
  expect(screen.getByTestId("recipe-ingredient-0-grams")).toHaveTextContent("160 g");
  await fireEvent.press(screen.getByLabelText("More Pasta, dry"));
  expect(onGrams).toHaveBeenLastCalledWith(170);
  await fireEvent.press(screen.getByLabelText("Less Pasta, dry"));
  expect(onGrams).toHaveBeenLastCalledWith(150);
});

test("at a gram there is no less", async () => {
  await row(GRAMS.min);
  expect(screen.getByTestId("recipe-ingredient-0-less")).toBeDisabled();
});

test("touched, it opens «Grams» on what it weighs; «Save» gives the new grams", async () => {
  const { onGrams } = await row(160);
  expect(screen.queryByTestId("recipe-ingredient-0-edit")).toBeNull();
  await fireEvent.press(screen.getByTestId("recipe-ingredient-0-name"));
  expect(screen.getByTestId("recipe-ingredient-0-input").props.value).toBe("160");
  await fireEvent.changeText(screen.getByTestId("recipe-ingredient-0-input"), "125");
  await fireEvent.press(screen.getByRole("button", { name: "Save" }));
  expect(onGrams).toHaveBeenCalledWith(125);
  expect(screen.queryByTestId("recipe-ingredient-0-edit")).toBeNull();
});

test("grams that are not a weight cannot be saved", async () => {
  const { onGrams } = await row(160);
  await fireEvent.press(screen.getByTestId("recipe-ingredient-0-name"));
  await fireEvent.changeText(screen.getByTestId("recipe-ingredient-0-input"), "0");
  expect(screen.getByTestId("recipe-ingredient-0-save")).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("recipe-ingredient-0-input"), "");
  expect(screen.getByTestId("recipe-ingredient-0-save")).toBeDisabled();
  expect(onGrams).not.toHaveBeenCalled();
});

test("«Remove» takes it out; the last ingredient of a recipe has none", async () => {
  const { onRemove } = await row(160);
  await fireEvent.press(screen.getByTestId("recipe-ingredient-0-name"));
  await fireEvent.press(screen.getByRole("button", { name: "Remove" }));
  expect(onRemove).toHaveBeenCalledTimes(1);
  await screen.unmount();
  await row(160, false);
  await fireEvent.press(screen.getByTestId("recipe-ingredient-0-name"));
  expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
});
