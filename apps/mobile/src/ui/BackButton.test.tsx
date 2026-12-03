import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, MIN_TAP_SIZE } from "../theme/tokens";
import { BACK_SIGN_SIDE, BackButton } from "./BackButton";

// The way back of a page opened over another (TASK-540 part A, O22).

// A picture is hidden from screen readers, and so from the plain queries.
const sign = () => screen.getByTestId("back-sign", { includeHiddenElements: true });

test("it is a button a screen reader calls «Back», with no word on screen", async () => {
  await render(<BackButton onPress={() => {}} testID="back" />);
  expect(screen.getByRole("button", { name: "Back" })).toBeOnTheScreen();
  expect(screen.queryByText("Back")).toBeNull();
  expect(screen.queryByText("‹")).toBeNull();
});

test("it is 44 points to touch and the chevron is in the text colour", async () => {
  await render(<BackButton onPress={() => {}} testID="back" />);
  expect(StyleSheet.flatten(screen.getByTestId("back").props.style)).toMatchObject({
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
  });
  expect(StyleSheet.flatten(sign().props.style)).toMatchObject({
    width: BACK_SIGN_SIDE,
    height: BACK_SIGN_SIDE,
    tintColor: color.text,
  });
});

test("a touch goes back", async () => {
  const back = jest.fn();
  await render(<BackButton onPress={back} />);
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(back).toHaveBeenCalledTimes(1);
});
