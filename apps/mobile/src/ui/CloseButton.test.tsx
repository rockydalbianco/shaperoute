import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, MIN_TAP_SIZE, radius } from "../theme/tokens";
import { CloseButton, PLAY_SIGN, ROUND_SIGN, RoundIconButton } from "./CloseButton";

// The ✕ of what comes up from below, and the round sign buttons
// (TASK-540 part A, O22).

// A picture is hidden from screen readers, and so from the plain queries.
const sign = (id: string) =>
  screen.getByTestId(`${id}-sign`, { includeHiddenElements: true });

test("the ✕ is a round 44-point button a screen reader calls «Close»", async () => {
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
