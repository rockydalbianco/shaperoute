import { type Palette, paletteOf } from "../../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../../theme/tone";
import { contrastOf, INK_CONTRAST } from "../../ui/tint";
import { photoLookOf } from "./photoStyles";

// The colours of «Add from a photo» (TASK-489 part M): tokens and their
// veils only, and every word on a veil reads, in every tone at every step.

const EVERY: Palette[] = TONES.flatMap((tone) =>
  Array.from({ length: BRIGHTNESS_STEPS }, (_, step) =>
    paletteOf({ ...DEFAULT_TONE, tone, [tone]: step }),
  ),
);

test("the words on the feature's veils read as words in every tone", () => {
  for (const palette of EVERY) {
    const look = photoLookOf(palette);
    expect(contrastOf(look.ink, look.veil)).toBeGreaterThanOrEqual(INK_CONTRAST);
    expect(contrastOf(look.dangerInk, look.dangerVeil)).toBeGreaterThanOrEqual(
      INK_CONTRAST,
    );
    // The text and the secondary text, on the green and on the warning.
    for (const veil of [look.veil, look.warnVeil]) {
      expect(contrastOf(palette.text, veil)).toBeGreaterThanOrEqual(INK_CONTRAST);
      expect(contrastOf(palette.textMuted, veil)).toBeGreaterThanOrEqual(INK_CONTRAST);
    }
  }
});

test("the green that edges a button or a photo shows on a card and on its veil", () => {
  for (const palette of EVERY) {
    const look = photoLookOf(palette);
    for (const under of [palette.surface, look.veil]) {
      expect(contrastOf(look.colour, under)).toBeGreaterThanOrEqual(3);
    }
    expect(contrastOf(look.danger, look.dangerVeil)).toBeGreaterThanOrEqual(3);
  }
});

test("the words are the colour's where it reads, the text's where it does not", () => {
  for (const palette of EVERY) {
    const look = photoLookOf(palette);
    expect([palette.food, palette.text]).toContain(look.ink);
    expect([palette.error, palette.text]).toContain(look.dangerInk);
  }
});
