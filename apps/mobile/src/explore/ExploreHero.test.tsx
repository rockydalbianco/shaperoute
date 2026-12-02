import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { DEFAULT_TONE } from "../theme/tone";
import { color, paletteOf } from "../theme/tokens";
import { runAnimationsOnJs } from "../ui/animationsOnJs.testing";
import { tintOver } from "../ui/tint";
import { useReduceMotion } from "../ui/useReduceMotion";
import { ExploreHero, figureCasing, STAR, WAVE } from "./ExploreHero";

// The large card at the top of «Explore» (TASK-523 part F1, the user's
// choice of 2026-12-02).

jest.mock("../ui/useReduceMotion");
const reduceMotion = jest.mocked(useReduceMotion);

beforeEach(() => {
  reduceMotion.mockReturnValue(true);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("the page's name and the catalog's numbers on the cyan veil", async () => {
  await render(<ExploreHero count={128} cities={14} fallback={null} />);
  expect(screen.getByTestId("explore-title")).toHaveTextContent("Explore");
  const line = screen.getByTestId("explore-subtitle");
  expect(line).toHaveTextContent("128 drawings in 14 cities · the nearest first");
  // Screen readers hear the sentence once, never the numbers on the way.
  expect(line.props.accessibilityLabel).toBe(
    "128 drawings in 14 cities · the nearest first",
  );
  const card = StyleSheet.flatten(screen.getByTestId("explore-hero").props.style);
  expect(card.backgroundColor).toBe(tintOver(color.section.explore, color.surface));
});

test("the numbers count up from zero when they come", async () => {
  jest.useFakeTimers();
  runAnimationsOnJs();
  reduceMotion.mockReturnValue(false);
  await render(<ExploreHero count={128} cities={14} fallback={null} />);
  expect(screen.getByTestId("explore-subtitle")).toHaveTextContent(
    "0 drawings in 0 cities · the nearest first",
  );
  await act(() => jest.advanceTimersByTime(5000));
  expect(screen.getByTestId("explore-subtitle")).toHaveTextContent(
    "128 drawings in 14 cities · the nearest first",
  );
});

test("without the cities, the count alone; without the catalog, the start", async () => {
  await render(
    <ExploreHero
      count={9}
      cities={null}
      fallback="Starting within 5 km of your start"
    />,
  );
  expect(screen.getByTestId("explore-subtitle")).toHaveTextContent(
    "9 drawings · the nearest first",
  );
  await screen.rerender(
    <ExploreHero
      count={null}
      cities={null}
      fallback="Starting within 5 km of your start"
    />,
  );
  expect(screen.getByTestId("explore-subtitle")).toHaveTextContent(
    "Starting within 5 km of your start",
  );
  await screen.rerender(<ExploreHero count={null} cities={null} fallback={null} />);
  expect(screen.queryByTestId("explore-subtitle")).toBeNull();
  expect(screen.getByTestId("explore-title")).toBeOnTheScreen();
});

test("three figures in the route's yellow, a picture screen readers pass by", async () => {
  await render(<ExploreHero count={1} cities={1} fallback={null} />);
  const figures = screen.getByTestId("explore-hero-figures", {
    includeHiddenElements: true,
  });
  expect(figures.props.accessibilityElementsHidden).toBe(true);
  expect(figures.props.importantForAccessibility).toBe("no-hide-descendants");
  for (const name of ["heart", "star", "wave"]) {
    expect(
      screen.getByTestId(`explore-hero-${name}`, { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  }
});

test("the star and the wave stay inside their square", async () => {
  for (const outline of [STAR, WAVE]) {
    for (const [x, y] of outline) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(1);
    }
  }
  expect(STAR[0]).toEqual(STAR[STAR.length - 1]);
});

test("the yellow alone in the dark tone; on a dark line where it would not read", async () => {
  expect(figureCasing(paletteOf({ ...DEFAULT_TONE, tone: "dark" }))).toBeNull();
  const light = paletteOf({ ...DEFAULT_TONE, tone: "light" });
  expect(figureCasing(light)).toBe(light.onAccent);
});
