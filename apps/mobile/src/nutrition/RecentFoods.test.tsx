import { fireEvent, render, screen } from "@testing-library/react-native";

import type { Food } from "./foods";
import { RecentFoods } from "./RecentFoods";

const BANANA: Food = {
  key: "usda-2",
  name: "Bananas, raw",
  kcalPer100g: 89,
  proteinPer100g: null,
  carbsPer100g: null,
  fatPer100g: null,
  source: "table",
};

test("nothing recent shows nothing, not even the title", async () => {
  await render(<RecentFoods portions={[]} language="en" onPortion={jest.fn()} />);
  expect(screen.queryByTestId("add-food-recent")).toBeNull();
  expect(screen.queryByText("Recent")).toBeNull();
});

test("a recent food shows its grams and the calories of that portion", async () => {
  await render(
    <RecentFoods
      portions={[{ food: BANANA, grams: 120 }]}
      language="en"
      onPortion={jest.fn()}
    />,
  );
  expect(screen.getByRole("header", { name: "Recent" })).toBeOnTheScreen();
  expect(screen.getByTestId("add-food-recent-usda-2")).toHaveTextContent(
    "Bananas, raw · 120 g107 kcal",
  );
  expect(screen.getByLabelText("Add Bananas, raw, 120 g, 107 kcal")).toBeOnTheScreen();
});

test("one touch gives the portion with the grams of the last time", async () => {
  const onPortion = jest.fn();
  await render(
    <RecentFoods
      portions={[{ food: BANANA, grams: 120 }]}
      language="en"
      onPortion={onPortion}
    />,
  );
  await fireEvent.press(screen.getByTestId("add-food-recent-usda-2"));
  expect(onPortion).toHaveBeenCalledWith({ food: BANANA, grams: 120 });
});

test("a «Quick add» shows its name and calories, no grams (TASK-629)", async () => {
  const pizza: Food = {
    ...BANANA,
    key: "quick:pizza",
    name: "Pizza",
    kcalPer100g: 850,
    source: "quick",
  };
  await render(
    <RecentFoods
      portions={[{ food: pizza, grams: 100 }]}
      language="en"
      onPortion={jest.fn()}
    />,
  );
  expect(screen.getByTestId("add-food-recent-quick:pizza")).toHaveTextContent(
    "Pizza850 kcal",
  );
  expect(screen.getByLabelText("Add Pizza, 850 kcal")).toBeOnTheScreen();
});
