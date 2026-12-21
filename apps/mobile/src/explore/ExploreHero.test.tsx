import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { saveLanguageChoice } from "../i18n/language";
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

describe("one drawing, one city (TASK-571 part D2)", () => {
  afterEach(() => saveLanguageChoice("phone"));

  async function line(count: number, cities: number | null): Promise<string> {
    await render(<ExploreHero count={count} cities={cities} fallback={null} />);
    return screen.getByTestId("explore-subtitle").props.accessibilityLabel as string;
  }

  test("a single drawing in a single city, with no «the nearest first»", async () => {
    expect(await line(1, 1)).toBe("1 drawing in 1 city");
    expect(screen.getByTestId("explore-subtitle")).toHaveTextContent(
      "1 drawing in 1 city",
    );
  });

  test("more drawings in a single city say «city»", async () => {
    expect(await line(12, 1)).toBe("12 drawings in 1 city · the nearest first");
  });

  test("a single drawing with no city known", async () => {
    expect(await line(1, null)).toBe("1 drawing");
  });

  test("in Italian too", async () => {
    saveLanguageChoice("it");
    expect(await line(1, 1)).toBe("1 disegno in 1 città");
    expect(await line(12, 1)).toBe("12 disegni in 1 città · prima i più vicini");
    expect(await line(1, null)).toBe("1 disegno");
  });

  test("it counts up from zero into the singular sentence", async () => {
    jest.useFakeTimers();
    runAnimationsOnJs();
    reduceMotion.mockReturnValue(false);
    await render(<ExploreHero count={1} cities={1} fallback={null} />);
    await act(() => jest.advanceTimersByTime(5000));
    expect(screen.getByTestId("explore-subtitle")).toHaveTextContent(
      "1 drawing in 1 city",
    );
  });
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
