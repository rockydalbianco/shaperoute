/**
 * The green of «Messages» (TASK-523 part F3a, the user's choice 21): one's
 * own bubbles, «Send» and «New message» are filled with it, their words, the
 * time and the pencil in the page's colour. They must read in every tone at
 * every step of brightness.
 */
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { paletteOf } from "../theme/tokens";
import { contrastOf } from "../ui/tint";

const EVERY = TONES.flatMap((tone) =>
  Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => {
    const palette = paletteOf({ ...DEFAULT_TONE, tone, [tone]: step });
    return [tone, step, palette] as const;
  }),
);

test.each(EVERY)(
  "%s at step %i: the words on the green (4.5:1)",
  (_tone, _step, palette) => {
    // The bubble's words and time, «Send», «New message» and its pencil.
    expect(
      contrastOf(palette.background, palette.section.messages),
    ).toBeGreaterThanOrEqual(4.5);
  },
);

test.each(EVERY)(
  "%s at step %i: the green stands out of the page (3:1)",
  (_tone, _step, palette) => {
    // A bubble, «Send» and «New message» are shapes on the page.
    expect(
      contrastOf(palette.section.messages, palette.background),
    ).toBeGreaterThanOrEqual(3);
  },
);
