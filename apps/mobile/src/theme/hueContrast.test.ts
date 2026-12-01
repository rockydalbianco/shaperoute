/**
 * Three more hues, as the icons of the iPhone's «Settings» (TASK-523 part E,
 * ADR-0417; the user's «Sì, rosso arancio blu», 2026-12-01). They go where a
 * section's colour goes, a filled square or a veiled counter, so they keep
 * its rules in every tone at every step of brightness. WCAG 2 contrast, from
 * the tokens themselves.
 */
import { BRIGHTNESS_STEPS, DEFAULT_TONE, type Tone, TONES } from "./tone";
import { type Palette, paletteOf } from "./tokens";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** The veil of `ui/tint` (12 % of the colour over the card), written again. */
function veil(colour: string, under: string): string {
  const channel = (at: number) =>
    Math.round(
      parseInt(colour.slice(at, at + 2), 16) * 0.12 +
        parseInt(under.slice(at, at + 2), 16) * 0.88,
    )
      .toString(16)
      .padStart(2, "0");
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);

function at(tone: Tone, step: number): Palette {
  return paletteOf({ ...DEFAULT_TONE, tone, [tone]: step });
}

const EVERY = TONES.flatMap((tone) =>
  STEPS.map((step) => [tone, step, at(tone, step)] as const),
);

function hues(c: Palette): readonly string[] {
  return Object.values(c.hue);
}

test("three hues: red, orange, blue", () => {
  for (const [, , c] of EVERY) {
    expect(Object.keys(c.hue)).toEqual(["red", "orange", "blue"]);
  }
});

test.each(EVERY)(
  "%s at step %i: a hue's shapes read on the page, the cards, a ring's track and its veil",
  (_tone, _step, c) => {
    // A filled square, an icon: a graphic needs 3:1. A square's sign is drawn
    // in `background`, so this is also the sign on its square.
    for (const hue of hues(c)) {
      for (const under of [
        c.background,
        c.surface,
        c.surfaceRaised,
        c.border,
        veil(hue, c.surface),
      ]) {
        expect(contrast(hue, under)).toBeGreaterThanOrEqual(3);
      }
    }
  },
);

test.each(EVERY.filter(([tone]) => tone === "dark"))(
  "%s at step %i: a number written in its hue reads (AA)",
  (_tone, _step, c) => {
    // In the dark tone a counter's number is in its colour, on its veil: the
    // 4.5:1 of words. The light tone writes it in the text's colour.
    for (const hue of hues(c)) {
      for (const under of [
        c.background,
        c.surface,
        c.surfaceRaised,
        veil(hue, c.surface),
      ]) {
        expect(contrast(hue, under)).toBeGreaterThanOrEqual(4.5);
      }
    }
  },
);

test.each(EVERY)(
  "%s at step %i: no hue is a section, the yellow, a warning, an error or the calories",
  (_tone, _step, c) => {
    expect(new Set(hues(c)).size).toBe(3);
    for (const hue of hues(c)) {
      expect([
        c.accent,
        c.warning,
        c.error,
        c.energy,
        ...Object.values(c.section),
      ]).not.toContain(hue);
    }
  },
);
