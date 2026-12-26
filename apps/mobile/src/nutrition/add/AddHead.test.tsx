import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { DAY_SHRINK } from "../day/dayLook";
import { AddHead } from "./AddHead";

// The meals under the title of the new «Add food» (TASK-694, rule 8) on
// every phone; what choosing one does is in AddFoodPage.test.tsx.

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

afterEach(() => {
  mockWindow.fontScale = 1;
});

async function choose() {
  await render(<AddHead meal="dinner" onMeal={jest.fn()} onClose={jest.fn()} />);
  await fireEvent.press(screen.getByRole("button", { name: "Add to dinner" }));
}

function dinner() {
  return screen.getByRole("radio", { name: "Dinner" });
}

test("a meal is never broken in two: its name gets smaller", async () => {
  await choose();
  const name = screen.getByText("Dinner");
  expect(name).toHaveProp("numberOfLines", 1);
  expect(name).toHaveProp("adjustsFontSizeToFit", true);
  expect(name).toHaveProp("minimumFontScale", DAY_SHRINK);
  expect(StyleSheet.flatten(name.props.style).lineHeight).toBeUndefined();
  expect(StyleSheet.flatten(dinner().props.style).flexBasis).toBe("47%");
});

test("with a large text each has a line of its own", async () => {
  mockWindow.fontScale = 1.6;
  await choose();
  expect(StyleSheet.flatten(dinner().props.style).flexBasis).toBe("100%");
});
