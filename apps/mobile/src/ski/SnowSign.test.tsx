import { SNOW_TYPES } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { SNOW_SIGN, SNOW_SIGNS, SnowSign } from "./SnowSign";

// The sign in each snow's chip (TASK-523 part G2, the user's «Un segno in
// ogni neve», 2026-12-03).

const hidden = { includeHiddenElements: true };

test("every snow has its own sign and its own way to move", () => {
  const motions = new Set(SNOW_TYPES.map((snow) => SNOW_SIGNS[snow].motion));
  expect(motions.size).toBe(SNOW_TYPES.length);
  const sources = new Set(SNOW_TYPES.map((snow) => SNOW_SIGNS[snow].source));
  expect(sources.size).toBe(SNOW_TYPES.length);
});

test("a picture in the word's colour, hidden from screen readers", async () => {
  await render(<SnowSign snow="powder" tint={color.background} moving />);
  const sign = screen.getByTestId("snow-sign-powder", hidden);
  expect(sign.props.accessibilityElementsHidden).toBe(true);
  expect(StyleSheet.flatten(sign.props.style)).toMatchObject({
    width: SNOW_SIGN,
    height: SNOW_SIGN,
    tintColor: color.background,
  });
});

test("a sign that does not move sits at rest beside its word", async () => {
  await render(<SnowSign snow="heavy" tint={color.text} moving={false} />);
  const style = StyleSheet.flatten(
    screen.getByTestId("snow-sign-heavy", hidden).props.style,
  );
  expect(style.transform).toEqual([{ translateY: 0 }]);
});
