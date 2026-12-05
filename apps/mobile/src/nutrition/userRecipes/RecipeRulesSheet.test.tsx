import { fireEvent, render, screen } from "@testing-library/react-native";

import { RECIPE_RULES, RecipeRulesSheet } from "./RecipeRulesSheet";

// The rules of the members' recipes (TASK-564 part C1, the user's choice
// 5): four, in the words approved on 2026-12-05.

test("the four rules, who sees the recipe, and that MuW can hide it", async () => {
  await render(
    <RecipeRulesSheet
      busy={false}
      problem={null}
      onAgree={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  expect(RECIPE_RULES).toEqual([
    "Publish only recipes and photos that are yours.",
    "Nothing copied from websites or books.",
    "Nothing offensive.",
    "No health or diet promises.",
  ]);
  expect(screen.getByRole("header", { name: "Before you publish" })).toBeOnTheScreen();
  RECIPE_RULES.forEach((rule, index) => {
    expect(screen.getByTestId(`recipe-rule-${index}`)).toHaveTextContent(`•${rule}`);
  });
  expect(
    screen.getByText("Everyone who uses MuW will see your recipe, with your name."),
  ).toBeOnTheScreen();
  expect(screen.getByText("MuW can hide a recipe that is reported.")).toBeOnTheScreen();
  expect(screen.queryByTestId("rules-problem")).toBeNull();
});

test("«I agree» and «Cancel» answer; while it goes neither can be pressed again", async () => {
  const onAgree = jest.fn();
  const onCancel = jest.fn();
  const view = await render(
    <RecipeRulesSheet
      busy={false}
      problem={null}
      onAgree={onAgree}
      onCancel={onCancel}
    />,
  );
  await fireEvent.press(screen.getByTestId("rules-agree"));
  await fireEvent.press(screen.getByTestId("rules-cancel"));
  expect(onAgree).toHaveBeenCalledTimes(1);
  expect(onCancel).toHaveBeenCalledTimes(1);
  await view.rerender(
    <RecipeRulesSheet busy problem={null} onAgree={onAgree} onCancel={onCancel} />,
  );
  expect(screen.getByTestId("rules-agree")).toBeDisabled();
  expect(screen.getByTestId("rules-agree")).toBeBusy();
  expect(screen.getByTestId("rules-cancel")).toBeDisabled();
});

test("why «I agree» did not go is said as an alert", async () => {
  await render(
    <RecipeRulesSheet
      busy={false}
      problem="No connection. Try again when you are online."
      onAgree={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "No connection. Try again when you are online.",
  );
});
