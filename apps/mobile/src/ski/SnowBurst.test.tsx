import { SNOW_TYPES } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { color } from "../theme/tokens";
import { SNOW_PARTICLES, SnowBurst } from "./SnowBurst";

// Each snow its own little animation as it is chosen (TASK-523 part G2,
// the user's «Una per neve», 2026-12-03).

afterEach(() => {
  jest.restoreAllMocks();
});

const hidden = { includeHiddenElements: true };

test("every snow has its own particles", () => {
  for (const snow of SNOW_TYPES) {
    expect(SNOW_PARTICLES[snow].length).toBeGreaterThan(0);
  }
  // Powder puffs up, spring and heavy fall, groomed slides by.
  expect(SNOW_PARTICLES.powder.every((p) => p.toY < p.fromY)).toBe(true);
  expect(SNOW_PARTICLES.spring.every((p) => p.falls && p.toY > p.fromY)).toBe(true);
  expect(SNOW_PARTICLES.heavy.every((p) => p.falls && p.toY > p.fromY)).toBe(true);
  expect(
    SNOW_PARTICLES.groomed.every((p) => p.toX > p.fromX && p.toY === p.fromY),
  ).toBe(true);
  expect(SNOW_PARTICLES.icy.every((p) => p.pulse === true)).toBe(true);
});

test("a picture in the sport's colour, hidden from screen readers and touches", async () => {
  await render(<SnowBurst snow="powder" colour={color.sport.snow} />);
  const layer = screen.getByTestId("snow-burst-powder", hidden);
  expect(layer.props.pointerEvents).toBe("none");
  expect(layer.props.accessibilityElementsHidden).toBe(true);
  expect(layer.children).toHaveLength(SNOW_PARTICLES.powder.length);
});

test("with «Reduce Motion», nothing", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  await render(<SnowBurst snow="heavy" colour={color.sport.snow} />);
  await act(async () => {});
  expect(screen.queryByTestId("snow-burst-heavy", hidden)).toBeNull();
});
