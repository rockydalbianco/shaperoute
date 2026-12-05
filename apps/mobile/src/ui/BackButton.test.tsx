import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, glass, MIN_TAP_SIZE, radius } from "../theme/tokens";
import { BACK_SIGN_SIDE, BackButton } from "./BackButton";
import { nativeGlassAvailable } from "./NativeGlass";
import { useGlassMode } from "./useGlassMode";

// The way back of a page opened over another (TASK-540 part A, O22); its
// circle of glass (TASK-561, ADR-0441, direction B).

jest.mock("./useGlassMode", () => ({
  ...jest.requireActual("./useGlassMode"),
  useGlassMode: jest.fn(),
}));
jest.mock("./NativeGlass", () => ({
  ...jest.requireActual("./NativeGlass"),
  nativeGlassAvailable: jest.fn(),
}));

/** The phone: its glass mode, and whether the app can draw the real glass. */
function phone(mode: "glass" | "solid" | "contrast", realGlass: boolean) {
  jest.mocked(useGlassMode).mockReturnValue(mode);
  jest.mocked(nativeGlassAvailable).mockReturnValue(realGlass);
}

beforeEach(() => phone("glass", false));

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

test("with «Reduce Transparency» it is the bare chevron, as before", async () => {
  phone("solid", false);
  await render(<BackButton onPress={() => {}} testID="back" />);
  const face = StyleSheet.flatten(screen.getByTestId("back").props.style);
  expect(face).toMatchObject({ alignItems: "flex-start" });
  expect(face.backgroundColor).toBeUndefined();
  expect(screen.getByRole("button", { name: "Back" })).toBeOnTheScreen();
});

test("on the glass it is a circle of glass around the chevron", async () => {
  await render(<BackButton onPress={() => {}} testID="back" />);
  expect(StyleSheet.flatten(screen.getByTestId("back").props.style)).toMatchObject({
    borderRadius: radius.pill,
    backgroundColor: glass.fill,
    borderColor: color.borderStrong,
  });
});

test("where the phone draws the real glass, the circle is made of it", async () => {
  phone("glass", true);
  const back = jest.fn();
  await render(<BackButton onPress={back} testID="back" />);
  expect(
    screen.getByTestId("back-glass", { includeHiddenElements: true }),
  ).toBeTruthy();
  expect(StyleSheet.flatten(sign().props.style)).toMatchObject({
    tintColor: color.text,
  });
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(back).toHaveBeenCalledTimes(1);
});
