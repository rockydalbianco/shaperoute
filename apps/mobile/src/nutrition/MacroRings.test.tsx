import { render, screen } from "@testing-library/react-native";

import { color } from "../theme/tokens";
import { MacroRings } from "./MacroRings";
import { perServing, recipePortions } from "./recipeMath";
import { recipeOf } from "./recipes";

// The rings stand still, as with «Reduce Motion»: the numbers are there at
// once. What moves is tried in Ring.test.tsx and CountUp.test.tsx.
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

const HIDDEN = { includeHiddenElements: true };

/** Pasta with tomato sauce: 463 kcal a serving, 17 g of protein, 74 g of
 * carbohydrates, 12 g of fat (the numbers the user read). */
const PASTA = perServing(recipePortions(recipeOf("pasta-tomato")!), 2);

test("a serving's calories and its three rings, each with name and grams", async () => {
  await render(<MacroRings numbers={PASTA} />);
  expect(screen.getByText("Per serving (est.)")).toBeOnTheScreen();
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent("463");
  expect(screen.getByLabelText("463 kcal")).toBeOnTheScreen();
  // 17, 74 and 12 grams give 68, 296 and 108 kcal of 472.
  expect(screen.getByLabelText("Carbs, 74 g · 63% of the energy")).toBeOnTheScreen();
  expect(screen.getByLabelText("Fat, 12 g · 23% of the energy")).toBeOnTheScreen();
  expect(screen.getByLabelText("Protein, 17 g · 14% of the energy")).toBeOnTheScreen();
  // The colour is never the only sign.
  expect(screen.getByTestId("recipe-macro-carbs")).toHaveTextContent("63%Carbs74 g");
});

test("the rings are carbs, fat, protein, in the colours of the diary's bars", async () => {
  await render(<MacroRings numbers={PASTA} />);
  for (const kind of ["carbs", "fat", "protein"] as const) {
    // A ring is a picture: screen readers are given the label beside it.
    expect(screen.queryByTestId(`recipe-macro-${kind}-ring`)).toBeNull();
    expect(screen.getByTestId(`recipe-macro-${kind}-ring`, HIDDEN)).toBeTruthy();
  }
  const all = JSON.stringify(screen.toJSON());
  for (const kind of ["carbs", "fat", "protein"] as const) {
    expect(all).toContain(color[kind]);
  }
  expect(all.indexOf(color.carbs)).toBeLessThan(all.indexOf(color.fat));
  expect(all.indexOf(color.fat)).toBeLessThan(all.indexOf(color.protein));
});

test("a recipe with no ingredient left has a dash and no ring", async () => {
  await render(<MacroRings numbers={null} />);
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent("—");
  expect(screen.queryByTestId("recipe-macro-carbs")).toBeNull();
});

test("foods written with their calories alone give the calories and no ring", async () => {
  await render(<MacroRings numbers={{ kcal: 250, macros: null }} />);
  expect(screen.getByTestId("recipe-kcal")).toHaveTextContent("250");
  expect(screen.queryByTestId("recipe-macro-fat")).toBeNull();
});
