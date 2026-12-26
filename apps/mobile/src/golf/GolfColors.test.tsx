import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { contrastOf, paletteIn } from "../theme/tokens";
import { golfColours, golfColoursIn, golfResultOf, GolfResultBar } from "./GolfColors";

// The colours of golf's results (TASK-552 part C9).

const PALETTES = TONES.flatMap((tone) =>
  Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step).flatMap((step) =>
    [false, true].map(
      (look) =>
        [
          tone,
          step,
          look,
          paletteIn({ ...DEFAULT_TONE, tone, [tone]: step }, look),
        ] as const,
    ),
  ),
);

test("the result of a hole, from its strokes and its par", () => {
  expect(golfResultOf(2, 4)).toBe("birdie");
  expect(golfResultOf(3, 4)).toBe("birdie");
  expect(golfResultOf(4, 4)).toBe("par");
  expect(golfResultOf(5, 4)).toBe("bogey");
  expect(golfResultOf(6, 4)).toBe("double");
  expect(golfResultOf(9, 4)).toBe("double");
  expect(golfResultOf(0, 4)).toBeNull();
  expect(golfResultOf(4, null)).toBeNull();
});

test.each(PALETTES)(
  "%s at step %i, black and yellow %s: four colours, each read as words",
  (_tone, _step, _look, palette) => {
    const colours = Object.values(golfColoursIn(palette));
    expect(new Set(colours).size).toBe(4);
    for (const colour of colours) {
      // On the page (and as the ground of a hole's strokes) and on a card.
      expect(contrastOf(colour, palette.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(colour, palette.surface)).toBeGreaterThanOrEqual(4.5);
    }
  },
);

const styleOf = (key: string) =>
  StyleSheet.flatten(
    screen.getByTestId(`golf-bar-${key}`, { includeHiddenElements: true }).props.style,
  );

test("the bar has a piece a result, as long as its share", async () => {
  await render(<GolfResultBar birdies={1} pars={3} bogeys={0} played={9} />);
  expect(styleOf("birdie")).toMatchObject({
    flex: 1,
    backgroundColor: golfColours.birdie,
  });
  expect(styleOf("par")).toMatchObject({ flex: 3, backgroundColor: golfColours.par });
  expect(styleOf("other")).toMatchObject({ flex: 5 });
  const hidden = { includeHiddenElements: true };
  expect(screen.queryByTestId("golf-bar-bogey", hidden)).toBeNull();
  expect(screen.queryByTestId("golf-bar-double", hidden)).toBeNull();
});

test("no bar before the first hole", async () => {
  await render(<GolfResultBar birdies={0} pars={0} bogeys={0} />);
  expect(screen.queryByTestId("golf-bar", { includeHiddenElements: true })).toBeNull();
});
