/**
 * «Explore» in its cyan (TASK-523 part F1, the user's choice of
 * 2026-12-02): the city chosen is a chip filled with it, «Ask for a route»
 * a square filled with it, their words and signs in the page's dark or
 * light. They must read in every tone at every step of brightness.
 */
import { inkOnFilled } from "../route/DrawKinds";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { paletteOf } from "../theme/tokens";
import { contrastOf, tintOver } from "../ui/tint";

const EVERY = TONES.flatMap((tone) =>
  Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => {
    const palette = paletteOf({ ...DEFAULT_TONE, tone, [tone]: step });
    return [tone, step, palette] as const;
  }),
);

test.each(EVERY)(
  "%s at step %i: the chosen city's name reads on the cyan (4.5:1)",
  (_tone, _step, palette) => {
    const cyan = palette.section.explore;
    expect(contrastOf(inkOnFilled(cyan, palette), cyan)).toBeGreaterThanOrEqual(4.5);
  },
);

test.each(EVERY)(
  "%s at step %i: the cyan stands out of the card and the field as a shape (3:1)",
  (_tone, _step, palette) => {
    const cyan = palette.section.explore;
    // `border` too: the ring of the «match» capsule fills over its line.
    for (const under of [palette.surface, palette.background, palette.border]) {
      expect(contrastOf(cyan, under)).toBeGreaterThanOrEqual(3);
    }
    // The card at the top: its words on the veil.
    const veil = tintOver(cyan, palette.surface);
    expect(contrastOf(palette.text, veil)).toBeGreaterThanOrEqual(4.5);
    expect(contrastOf(palette.textMuted, veil)).toBeGreaterThanOrEqual(4.5);
  },
);
