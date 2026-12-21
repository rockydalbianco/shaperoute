import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { runAnimationsOnJs } from "../ui/animationsOnJs.testing";
import { useReduceMotion } from "../ui/useReduceMotion";
import { DrawHero, fitLines, HERO_DRAW_MS, shownKindOf } from "./DrawHero";
import type { ImageState } from "./useImageOutline";

// The large card at the top of «Draw» (TASK-523 part D, the user's choice
// of 2026-12-02).

jest.mock("../ui/useReduceMotion");
const reduceMotion = jest.mocked(useReduceMotion);

const IDLE: ImageState = { status: "none" };
const TRACED = {
  status: "traced",
  picture: { uri: "file:///cat.jpg", width: 10, height: 10 },
  outline: {
    points: [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ],
    image_points: [],
    aspect: 1,
    strokes: [
      [
        [0, -1],
        [0, 1],
      ],
    ],
  },
} as unknown as ImageState;

const props = {
  kind: "shape" as const,
  activity: "running" as const,
  shape: "heart" as const,
  wordText: "",
  image: IDLE,
  distanceM: 5000,
};

const hidden = { includeHiddenElements: true };
const sides = () => screen.queryAllByTestId("draw-hero-side", hidden);
const opacityOf = (index: number) =>
  StyleSheet.flatten(sides()[index].props.style).opacity as unknown as number;

beforeEach(() => {
  jest.useFakeTimers();
  runAnimationsOnJs();
  reduceMotion.mockReturnValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("a shape: drawn in the colour of «Draw» on its veil, with its name and size", async () => {
  await render(<DrawHero {...props} />);
  expect(screen.getByText("Heart")).toBeOnTheScreen();
  expect(screen.getByTestId("draw-hero-facts")).toHaveTextContent(
    /^≈ \d+\.\d × \d+\.\d km$/,
  );
  expect(sides().length).toBeGreaterThan(10);
  expect(StyleSheet.flatten(sides()[0].props.style).backgroundColor).toBe(
    color.section.draw,
  );
  // A picture with words, read once.
  expect(screen.getByRole("image").props.accessibilityLabel).toMatch(
    /^heart, about .* on the map$/,
  );
});

test("the pen draws it, and draws it again when the shape changes, not the distance", async () => {
  await render(<DrawHero {...props} />);
  const last = sides().length - 1;
  expect(opacityOf(last)).toBe(0);
  await act(() => jest.advanceTimersByTime(HERO_DRAW_MS + 100));
  expect(opacityOf(last)).toBe(1);
  await screen.rerender(<DrawHero {...props} distanceM={8000} />);
  expect(opacityOf(sides().length - 1)).toBe(1);
  await screen.rerender(<DrawHero {...props} shape="star" />);
  expect(screen.getByText("Star")).toBeOnTheScreen();
  expect(opacityOf(sides().length - 1)).toBe(0);
});

test("with «Reduce Motion» the drawing is whole at once", async () => {
  reduceMotion.mockReturnValue(true);
  await render(<DrawHero {...props} />);
  expect(opacityOf(sides().length - 1)).toBe(1);
});

test("a word: its letters, big, with the distance", async () => {
  await render(<DrawHero {...props} kind="word" wordText=" ciao " />);
  expect(screen.getByTestId("draw-hero-word", hidden)).toHaveTextContent("CIAO");
  expect(screen.getByTestId("draw-hero-facts", hidden)).toHaveTextContent("5.0 km");
  expect(sides()).toHaveLength(0);
});

test("a picture traced: its outline and its details, with the distance", async () => {
  await render(<DrawHero {...props} kind="image" image={TRACED} />);
  // Four sides of the square and the line down its middle.
  expect(sides()).toHaveLength(5);
  expect(screen.getByTestId("draw-hero-facts", hidden)).toHaveTextContent("5.0 km");
});

test("nothing chosen yet: the heart, without words", async () => {
  await render(<DrawHero {...props} shape={null} />);
  expect(sides().length).toBeGreaterThan(30);
  expect(screen.queryByTestId("draw-hero-facts", hidden)).toBeNull();
  await screen.rerender(<DrawHero {...props} kind="word" wordText="  " />);
  expect(screen.queryByTestId("draw-hero-word", hidden)).toBeNull();
  await screen.rerender(<DrawHero {...props} kind="image" />);
  expect(screen.queryByTestId("draw-hero-facts", hidden)).toBeNull();
});

test("a word chosen for a sport that draws none waits: the shape is shown", () => {
  expect(shownKindOf("word", "running")).toBe("word");
  expect(shownKindOf("word", "paddling")).toBe("shape");
  expect(shownKindOf("image", "paddling")).toBe("shape");
});

test("lines of any frame fit the square, proportions kept and centred", () => {
  expect(
    fitLines([
      [
        [0, 0],
        [2, 1],
      ],
    ]),
  ).toEqual([
    [
      [0, 0.25],
      [1, 0.75],
    ],
  ]);
  // A frame with y up comes out turned.
  expect(
    fitLines(
      [
        [
          [-1, 1],
          [1, -1],
        ],
      ],
      true,
    ),
  ).toEqual([
    [
      [0, 0],
      [1, 1],
    ],
  ]);
});
