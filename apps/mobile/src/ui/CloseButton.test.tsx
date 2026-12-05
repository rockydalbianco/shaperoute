import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, glass, MIN_TAP_SIZE, radius } from "../theme/tokens";
import { CloseButton, PLAY_SIGN, ROUND_SIGN, RoundIconButton } from "./CloseButton";
import { nativeGlassAvailable } from "./NativeGlass";
import { useGlassMode } from "./useGlassMode";

// The ✕ of what comes up from below, and the round sign buttons
// (TASK-540 part A, O22); their glass (TASK-561, ADR-0441, direction B).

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

beforeEach(() => phone("solid", false));

const faceOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

// A picture is hidden from screen readers, and so from the plain queries.
const sign = (id: string) =>
  screen.getByTestId(`${id}-sign`, { includeHiddenElements: true });

test("the ✕ is a round 44-point button a screen reader calls «Close»", async () => {
  // «Reduce Transparency»: the raised surface, flat, as before.
  await render(<CloseButton onPress={() => {}} testID="close" />);
  expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  expect(screen.queryByText("✕")).toBeNull();
  expect(StyleSheet.flatten(screen.getByTestId("close").props.style)).toMatchObject({
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  });
  expect(StyleSheet.flatten(sign("close").props.style)).toMatchObject({
    width: ROUND_SIGN,
    height: ROUND_SIGN,
    tintColor: color.text,
  });
});

test("a touch closes", async () => {
  const close = jest.fn();
  await render(<CloseButton onPress={close} />);
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(close).toHaveBeenCalledTimes(1);
});

test("a round button says its action and shows the sign it is given", async () => {
  const play = jest.fn();
  await render(
    <RoundIconButton sign={PLAY_SIGN} label="Play" onPress={play} testID="play" />,
  );
  expect(sign("play").props.source).toBe(PLAY_SIGN);
  await fireEvent.press(screen.getByRole("button", { name: "Play" }));
  expect(play).toHaveBeenCalledTimes(1);
});

test("on a phone without the real glass the ✕ is a circle of veiled glass", async () => {
  phone("glass", false);
  await render(<CloseButton onPress={() => {}} testID="close" />);
  expect(faceOf("close")).toMatchObject({
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    backgroundColor: glass.fill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  });
  expect(faceOf("close").boxShadow).toEqual(expect.any(Array));
  expect(
    screen.queryByTestId("close-glass", { includeHiddenElements: true }),
  ).toBeNull();
});

test("where the phone draws the real glass, the ✕ is made of it", async () => {
  phone("glass", true);
  await render(<CloseButton onPress={() => {}} testID="close" />);
  // Nothing opaque under the glass, and the glass fills the circle.
  expect(faceOf("close")).toMatchObject({
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    backgroundColor: "transparent",
  });
  const piece = screen.getByTestId("close-glass", { includeHiddenElements: true });
  expect(StyleSheet.flatten(piece.props.style)).toMatchObject({
    position: "absolute",
    top: 0,
    left: 0,
  });
  // The sign stays in the full text colour on the real glass.
  expect(StyleSheet.flatten(sign("close").props.style)).toMatchObject({
    tintColor: color.text,
  });
  expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
});

test("with «Increase Contrast» the ✕ stays flat even where the real glass is", async () => {
  phone("contrast", true);
  await render(<CloseButton onPress={() => {}} testID="close" />);
  expect(faceOf("close")).toMatchObject({ backgroundColor: color.surfaceRaised });
  expect(faceOf("close").boxShadow).toBeUndefined();
  expect(
    screen.queryByTestId("close-glass", { includeHiddenElements: true }),
  ).toBeNull();
});

test("a touch on the real glass still closes", async () => {
  phone("glass", true);
  const close = jest.fn();
  await render(<CloseButton onPress={close} />);
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(close).toHaveBeenCalledTimes(1);
});
