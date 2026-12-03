/**
 * «Feed» in its sand (TASK-523 part F2, the user's choice 20 of
 * 2026-12-02): the «+» and the square of «Plan a live» filled with it, their
 * sign in the page's colour; the group runs and the post's three numbers on
 * its veil, the group run one goes to edged with it. They must read in every
 * tone at every step of brightness.
 */
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { paletteOf } from "../theme/tokens";
import { contrastOf, inkOn, tintOver } from "../ui/tint";

const EVERY = TONES.flatMap((tone) =>
  Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => {
    const palette = paletteOf({ ...DEFAULT_TONE, tone, [tone]: step });
    return [tone, step, palette] as const;
  }),
);

test.each(EVERY)(
  "%s at step %i: the sign on the filled sand (3:1, a shape)",
  (_tone, _step, palette) => {
    const sand = palette.section.feed;
    expect(contrastOf(palette.background, sand)).toBeGreaterThanOrEqual(3);
  },
);

test.each(EVERY)(
  "%s at step %i: the sand stands out of the page, the card and its veil (3:1)",
  (_tone, _step, palette) => {
    const sand = palette.section.feed;
    const veil = tintOver(sand, palette.surface);
    // The «+» on the page; the edge of the group run one goes to on its veil.
    for (const under of [palette.background, palette.surface, veil]) {
      expect(contrastOf(sand, under)).toBeGreaterThanOrEqual(3);
    }
  },
);

test.each(EVERY)(
  "%s at step %i: the words on the sand veil (4.5:1)",
  (_tone, _step, palette) => {
    const veil = tintOver(palette.section.feed, palette.surface);
    // The numbers and their names, the calories in red, «You're going».
    for (const ink of [
      palette.text,
      palette.textMuted,
      palette.energy,
      inkOn(palette.section.feed, palette.text, palette),
    ]) {
      expect(contrastOf(ink, veil)).toBeGreaterThanOrEqual(4.5);
    }
  },
);

test.each(EVERY)(
  "%s at step %i: the red heart of «Like» on the post's card and the page (3:1)",
  (_tone, _step, palette) => {
    for (const under of [palette.surface, palette.background]) {
      expect(contrastOf(palette.hue.red, under)).toBeGreaterThanOrEqual(3);
    }
  },
);
