/// <reference types="node" />

import { fireEvent, render, screen } from "@testing-library/react-native";
import { readFileSync } from "fs";
import { join } from "path";
import { StyleSheet } from "react-native";

import { color, MIN_TAP_SIZE } from "../theme/tokens";
import { MarkButton } from "./MarkButton";

const PIN = require("../../assets/ui/icons/map-pin.png");

test("one tap on it, and it says its word to a screen reader", async () => {
  const onPress = jest.fn();
  await render(<MarkButton label="Mark" icon={PIN} onPress={onPress} testID="mark" />);
  const button = screen.getByTestId("mark");
  expect(button.props.accessibilityRole).toBe("button");
  expect(button.props.accessibilityLabel).toBe("Mark");
  expect(screen.getByText("Mark")).toBeTruthy();
  await fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("it is yellow, larger than a finger needs, and grows with its word", async () => {
  await render(
    <MarkButton label="Mark" icon={PIN} onPress={jest.fn()} testID="mark" />,
  );
  const face = StyleSheet.flatten(screen.getByTestId("mark").props.style);
  expect(face.backgroundColor).toBe(color.accent);
  expect(face.minHeight).toBeGreaterThan(MIN_TAP_SIZE);
  expect(face.height).toBeUndefined();
  const word = screen.getByText("Mark");
  expect(StyleSheet.flatten(word.props.style).color).toBe(color.onAccent);
  expect(word.props.numberOfLines).toBeUndefined();
});

test("it names no sport: whoever marks places uses it", () => {
  // The word, the sign and the press come from outside; the code has none.
  const code = readFileSync(join(__dirname, "MarkButton.tsx"), "utf8");
  expect(code).not.toMatch(/fish|catch|canoe|paddl|kayak|\brequire\b|i18n"/i);
});
