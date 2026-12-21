import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { COUNT_MS } from "../nutrition/CountUp";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { color, paletteOf } from "../theme/tokens";
import { contrastOf, tintOver } from "../ui/tint";
import { useReduceMotion } from "../ui/useReduceMotion";
import { distanceCount, EndHero, EndSquare, endColourOf } from "./EndHero";

// The card at the top of the end of an activity (TASK-523 part G1,
// ADR-0417): the sport's colour, its sign, the number that counts and,
// where there is one, its ring.

jest.mock("../ui/useReduceMotion");
const reduceMotion = jest.mocked(useReduceMotion);

beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion.mockReturnValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const hidden = { includeHiddenElements: true };

test("the number counts up to the distance and stops at the distance itself", async () => {
  const distance = distanceCount(4007.4, "km");
  await render(
    <EndHero
      colour={color.section.draw}
      activity="running"
      count={distance.count}
      format={distance.format}
      unit="km"
      label="Distance: 4.01 km"
    />,
  );
  expect(screen.getByTestId("end-hero-number", hidden)).toHaveTextContent("0.00");
  await act(() => jest.advanceTimersByTimeAsync(COUNT_MS + 100));
  expect(screen.getByTestId("end-hero-number", hidden)).toHaveTextContent("4.01");
  // Screen readers are told it once, whole, never the numbers on the way.
  expect(screen.getByLabelText("Distance: 4.01 km")).toBeOnTheScreen();
  expect(screen.getByText("km", hidden)).toBeTruthy();
});

test("with Reduce Motion the number is there at once", async () => {
  reduceMotion.mockReturnValue(true);
  const distance = distanceCount(4210, "mi");
  await render(
    <EndHero
      colour={color.section.draw}
      count={distance.count}
      format={distance.format}
      unit="mi"
      label="Distance: 2.62 mi"
    />,
  );
  expect(screen.getByTestId("end-hero-number", hidden)).toHaveTextContent("2.62");
});

test("the hero is the sport's colour, its square filled with it", async () => {
  await render(
    <EndHero
      colour={color.section.draw}
      activity="cycling"
      count={10}
      format={String}
      label="10"
    />,
  );
  expect(StyleSheet.flatten(screen.getByTestId("end-hero").props.style)).toMatchObject({
    backgroundColor: tintOver(color.section.draw, color.surface),
  });
  expect(
    StyleSheet.flatten(screen.getByTestId("end-hero-square", hidden).props.style),
  ).toMatchObject({ backgroundColor: color.section.draw });
  expect(
    StyleSheet.flatten(screen.getByTestId("end-hero-square-sign", hidden).props.style),
  ).toMatchObject({ tintColor: color.background });
});

test("a line under the number, and no ring unless given", async () => {
  await render(
    <EndHero
      colour={color.section.draw}
      count={4}
      format={String}
      label="Distance: 4.01 km"
      under="20 min"
    />,
  );
  expect(screen.getByText("20 min")).toBeOnTheScreen();
  expect(screen.queryByTestId("end-hero-ring", hidden)).toBeNull();
});

test("the ring, with its word, says one sentence to screen readers", async () => {
  reduceMotion.mockReturnValue(true);
  await render(
    <EndHero
      colour={color.section.draw}
      count={4}
      format={String}
      label="4"
      ring={{
        share: 0.59,
        value: 59,
        format: (value) => `${value}%`,
        word: "Skied",
        label: "Skied: 59%",
      }}
    />,
  );
  expect(screen.getByLabelText("Skied: 59%")).toBeOnTheScreen();
  expect(screen.getByTestId("end-hero-ring-value", hidden)).toHaveTextContent("59%");
  expect(screen.getByText("Skied", hidden)).toBeTruthy();
  expect(screen.queryByText("Skied")).toBeNull();
});

test("a square without a colour is neutral", async () => {
  await render(<EndSquare activity="running" testID="square" />);
  expect(
    StyleSheet.flatten(screen.getByTestId("square", hidden).props.style),
  ).toMatchObject({ backgroundColor: color.surfaceRaised });
  expect(
    StyleSheet.flatten(screen.getByTestId("square-sign", hidden).props.style),
  ).toMatchObject({ tintColor: color.text });
});

test("the road is apricot, the snow ice blue; the air waits for its own", () => {
  for (const activity of [
    "running",
    "walking",
    "cycling",
    "paddling",
    "swimming",
    "alpinism",
  ] as const) {
    expect(endColourOf(activity)).toBe(color.section.draw);
  }
  expect(endColourOf(undefined)).toBe(color.section.draw);
  for (const activity of [
    "skiing",
    "xc_skiing",
    "ski_touring",
    "snowshoeing",
  ] as const) {
    expect(endColourOf(activity)).toBe(color.sport.snow);
  }
  expect(endColourOf("paragliding")).toBe(color.sport.air);
});

test("a distance is written as the end writes it, never past it", () => {
  const { count, format } = distanceCount(4004.6, "km");
  expect(count).toBe(4005);
  // The rounded metres would say 4.01; the distance says 4.00.
  expect(format(count)).toBe("4.00");
  expect(format(2000)).toBe("2.00");
  expect(distanceCount(-3, "km").count).toBe(0);
});

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);
const EVERY = TONES.flatMap((tone) =>
  STEPS.map(
    (step) => [tone, step, paletteOf({ ...DEFAULT_TONE, tone, [tone]: step })] as const,
  ),
);

test.each(EVERY)(
  "%s at step %i: the numbers read on the veiled tiles and the square on the hero",
  (_tone, _step, c) => {
    const draw = c.section.draw;
    // A tile of the end: the veil over the page's colour, in the sheet.
    const tile = tintOver(draw, c.background);
    expect(contrastOf(c.text, tile)).toBeGreaterThanOrEqual(4.5);
    expect(contrastOf(c.textMuted, tile)).toBeGreaterThanOrEqual(4.5);
    expect(contrastOf(c.energy, tile)).toBeGreaterThanOrEqual(4.5);
    // The filled square on the hero's veil and the sign on it: shapes.
    const hero = tintOver(draw, c.surface);
    expect(contrastOf(draw, hero)).toBeGreaterThanOrEqual(3);
    expect(contrastOf(c.background, draw)).toBeGreaterThanOrEqual(3);
    // The folded strip: the veil over the sheet.
    expect(contrastOf(c.text, hero)).toBeGreaterThanOrEqual(4.5);
    expect(contrastOf(c.textMuted, hero)).toBeGreaterThanOrEqual(4.5);
  },
);
