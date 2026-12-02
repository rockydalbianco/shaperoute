import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, type Palette, paletteOf } from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { contrastOf, tintOver } from "../ui/tint";
import { DrawKinds, inkOnFilled } from "./DrawKinds";

// «WHAT YOU DRAW» as four cards (TASK-523 part D, the user's choice of
// 2026-12-02).

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);
const EVERY = TONES.flatMap((tone) =>
  STEPS.map(
    (step) =>
      [
        tone,
        step,
        paletteOf({ ...DEFAULT_TONE, tone, [tone]: step }) as Palette,
      ] as const,
  ),
);

const FOUR = [
  { value: "freehand", label: "Freehand" },
  { value: "shape", label: "Shape" },
  { value: "word", label: "Word" },
  { value: "image", label: "Image" },
] as const;

const look = (testID: string) =>
  StyleSheet.flatten(
    screen.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );

test("one card a choice, in order, each a button read by its name", async () => {
  await render(<DrawKinds options={[...FOUR]} value="shape" onChange={jest.fn()} />);
  expect(screen.getAllByRole("button").map((card) => card.props.testID)).toEqual([
    "draw-kind-freehand",
    "draw-kind-shape",
    "draw-kind-word",
    "draw-kind-image",
  ]);
  expect(screen.getByRole("button", { name: "Word" })).toBeOnTheScreen();
  // No label of its own: the word's field below is called «Word» already.
  expect(screen.queryByLabelText("Word")).toBeNull();
});

test("the one chosen is said selected, has the colour's border and its square filled", async () => {
  await render(<DrawKinds options={[...FOUR]} value="word" onChange={jest.fn()} />);
  expect(screen.getByRole("button", { name: "Word" })).toBeSelected();
  expect(screen.getByRole("button", { name: "Shape" })).not.toBeSelected();
  expect(look("draw-kind-word")).toMatchObject({
    borderWidth: 2,
    borderColor: color.section.draw,
    backgroundColor: tintOver(color.section.draw, color.surface),
  });
  expect(look("draw-kind-shape")).toMatchObject({
    borderColor: color.border,
    backgroundColor: color.surface,
  });
  expect(look("draw-kind-word-filled")).toMatchObject({
    backgroundColor: color.section.draw,
  });
  expect(
    screen.queryByTestId("draw-kind-shape-filled", { includeHiddenElements: true }),
  ).toBeNull();
});

test("a tap gives the choice, «Freehand» too", async () => {
  const onChange = jest.fn();
  await render(<DrawKinds options={[...FOUR]} value="shape" onChange={onChange} />);
  await fireEvent.press(screen.getByRole("button", { name: "Image" }));
  await fireEvent.press(screen.getByRole("button", { name: "Freehand" }));
  expect(onChange.mock.calls).toEqual([["image"], ["freehand"]]);
});

test("a sport with fewer choices shows only its cards", async () => {
  await render(
    <DrawKinds options={[FOUR[0], FOUR[1]]} value="shape" onChange={jest.fn()} />,
  );
  expect(screen.getAllByRole("button")).toHaveLength(2);
  expect(screen.queryByRole("button", { name: "Word" })).toBeNull();
});

test.each(EVERY)(
  "%s tone, step %i: the sign on the filled square keeps 4.5:1, so does a step's number",
  (_tone, _step, palette) => {
    const draw = palette.section.draw;
    expect(contrastOf(inkOnFilled(draw, palette), draw)).toBeGreaterThanOrEqual(4.5);
    // The sign on the veil, unchosen: the colour as a shape, 3:1.
    expect(contrastOf(draw, tintOver(draw, palette.surface))).toBeGreaterThanOrEqual(3);
  },
);
