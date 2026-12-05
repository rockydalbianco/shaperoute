import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";

import { MY_RECIPE, type MyRecipe, newMyRecipe } from "./myRecipes";
import { StepsStep } from "./StepsStep";

// How the dish is made (TASK-564 part B): free text, a field a step.

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

/** The recipe as the step last gave it. */
let now: MyRecipe;

function Harness({ start }: { start: MyRecipe }) {
  const [recipe, setRecipe] = useState(start);
  return (
    <StepsStep
      recipe={recipe}
      onChange={(next) => {
        now = next;
        setRecipe(next);
      }}
    />
  );
}

async function show(steps: readonly string[] = []) {
  now = { ...newMyRecipe("mine-1", "en"), steps };
  await render(<Harness start={now} />);
}

test("the first field is there before anything is written", async () => {
  await show();
  expect(
    screen.getByText("One action per step, in the order you do them."),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText("Step 1")).toBeOnTheScreen();
  expect(screen.getByPlaceholderText("Write what to do")).toBeOnTheScreen();
  // One step alone is not moved or removed.
  expect(screen.queryByTestId("wizard-step-0-remove")).toBeNull();
  expect(now.steps).toEqual([]);
  await fireEvent.changeText(
    screen.getByTestId("wizard-step-0-input"),
    "Boil the water.",
  );
  expect(now.steps).toEqual(["Boil the water."]);
});

test("steps are added, each with its number", async () => {
  await show(["Boil the water."]);
  await fireEvent.press(screen.getByTestId("wizard-add-step"));
  expect(screen.getByLabelText("Step 2")).toBeOnTheScreen();
  await fireEvent.changeText(
    screen.getByTestId("wizard-step-1-input"),
    "Add the pasta.",
  );
  expect(now.steps).toEqual(["Boil the water.", "Add the pasta."]);
});

test("a step moves up or down, and the ends stay where they are", async () => {
  await show(["One.", "Two.", "Three."]);
  expect(screen.getByTestId("wizard-step-0-up")).toBeDisabled();
  expect(screen.getByTestId("wizard-step-2-down")).toBeDisabled();
  await fireEvent.press(screen.getByTestId("wizard-step-2-up"));
  expect(now.steps).toEqual(["One.", "Three.", "Two."]);
  await fireEvent.press(screen.getByTestId("wizard-step-0-down"));
  expect(now.steps).toEqual(["Three.", "One.", "Two."]);
});

test("a step is removed", async () => {
  await show(["One.", "Two."]);
  await fireEvent.press(screen.getByTestId("wizard-step-0-remove"));
  expect(now.steps).toEqual(["Two."]);
  expect(screen.getByTestId("wizard-step-0-input")).toHaveDisplayValue("Two.");
});

test("a recipe has no more steps than its most", async () => {
  await show(Array.from({ length: MY_RECIPE.stepsMax }, (_, at) => `Step ${at}.`));
  expect(screen.queryByTestId("wizard-add-step")).toBeNull();
});
