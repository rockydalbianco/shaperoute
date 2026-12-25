import { fireEvent, render, screen } from "@testing-library/react-native";
import { useEffect } from "react";
import { Animated, StyleSheet, Text } from "react-native";

import { motion } from "../theme/tokens";
import { Tap } from "./Tap";
import { useReduceMotion } from "./useReduceMotion";

// In its own file: after the animated presses of `Tap.test.tsx`, the next
// async render in the same file does not commit (a quirk of the renderer),
// and these tests are about «Reduce Motion» anyway.
jest.mock("./useReduceMotion");
jest.mocked(useReduceMotion).mockReturnValue(true);

test("when the phone's answer comes, the control is not rebuilt (TASK-535 part F)", async () => {
  let mounts = 0;
  function Inside() {
    useEffect(() => {
      mounts += 1;
    }, []);
    return <Text>Go</Text>;
  }
  jest.mocked(useReduceMotion).mockReturnValue(false);
  const view = await render(
    <Tap testID="tap">
      <Inside />
    </Tap>,
  );
  jest.mocked(useReduceMotion).mockReturnValue(true);
  await view.rerender(
    <Tap testID="tap">
      <Inside />
    </Tap>,
  );
  expect(mounts).toBe(1);
});

test("with «Reduce Motion» on, nothing is animated: it only dims while held", async () => {
  const timing = jest.spyOn(Animated, "timing");
  const spring = jest.spyOn(Animated, "spring");
  const onPressIn = jest.fn();
  const onPress = jest.fn();
  await render(
    <Tap testID="tap" onPressIn={onPressIn} onPress={onPress}>
      <Text>Go</Text>
    </Tap>,
  );
  const look = () =>
    StyleSheet.flatten(screen.getByTestId("tap").props.style) as {
      opacity?: number;
      transform?: unknown;
    };
  const tap = screen.getByTestId("tap");
  await fireEvent(tap, "pressIn");
  // Dimmed at once, never smaller.
  expect(look().opacity).toBe(motion.pressOpacity);
  expect(look().transform).toBeUndefined();
  await fireEvent(tap, "pressOut");
  expect(look().opacity).toBe(1);
  await fireEvent.press(tap);
  expect(onPressIn).toHaveBeenCalledTimes(1);
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(timing).not.toHaveBeenCalled();
  expect(spring).not.toHaveBeenCalled();
});

test.each([
  ["a number", { opacity: 0.4 }, 0.4],
  ["an animated value", { opacity: new Animated.Value(0.5) }, 0.5],
])(
  "with «Reduce Motion» on, the caller's own light is kept too: %s (TASK-675)",
  async (_, style, own) => {
    await render(
      <Tap testID="tap" style={style}>
        <Text>Go</Text>
      </Tap>,
    );
    const light = () =>
      (StyleSheet.flatten(screen.getByTestId("tap").props.style) as { opacity: number })
        .opacity;
    expect(light()).toBeCloseTo(own, 5);
    await fireEvent(screen.getByTestId("tap"), "pressIn");
    expect(light()).toBeCloseTo(own * motion.pressOpacity, 5);
    await fireEvent(screen.getByTestId("tap"), "pressOut");
    expect(light()).toBeCloseTo(own, 5);
  },
);
