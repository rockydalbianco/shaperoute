/**
 * One colour per sport (TASK-523 part G, ADR-0417; the user's «Un colore per
 * sport» and «Sì, vanno bene», 2026-12-02): ice blue for the snow, teal for
 * the pool, indigo for flying. They go where a section's colour goes, the
 * hero, a ring, a filled square, a veiled tile, so they keep its rules in
 * every tone at every step of brightness. WCAG 2 contrast, from the tokens
 * themselves.
 */
import { BRIGHTNESS_STEPS, DEFAULT_TONE, type Tone, TONES } from "./tone";
import { type Palette, paletteOf, SHADES } from "./tokens";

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

function sports(c: Palette): readonly string[] {
  return Object.values(c.sport);
}

test("three sports with a colour: snow, pool, air", () => {
  for (const [, , c] of EVERY) {
    expect(Object.keys(c.sport)).toEqual(["snow", "pool", "air"]);
  }
});

test("the values the user approved on the sketch", () => {
  // «Sì, vanno bene» (2026-12-02): the dark tone at its darkest and the light
  // tone at its brightest, as on the board «Un colore per sport».
  expect(SHADES.dark.darkest.sport).toEqual({
    snow: "#6CB4FF",
    pool: "#3DD6C3",
    air: "#8F8CFF",
  });
  expect(SHADES.light.brightest.sport).toEqual({
    snow: "#1A70D6",
    pool: "#00877A",
    air: "#6A62EC",
  });
});

test.each(EVERY)(
  "%s at step %i: a sport's shapes read on the page, the cards, a ring's track and its veil",
  (_tone, _step, c) => {
    // A hero, a ring, a filled square: a graphic needs 3:1. A square's sign
    // is drawn in `background`, so this is also the sign on its square.
    for (const sport of sports(c)) {
      for (const under of [
        c.background,
        c.surface,
        c.surfaceRaised,
        c.border,
        veil(sport, c.surface),
      ]) {
        expect(contrast(sport, under)).toBeGreaterThanOrEqual(3);
      }
    }
  },
);

test.each(EVERY.filter(([tone]) => tone === "dark"))(
  "%s at step %i: a word or a number written in a sport's colour reads (AA)",
  (_tone, _step, c) => {
    // In the dark tone a ring's word and a tile's number are in their
    // colour: the 4.5:1 of words. The light tone writes them in the text's
    // colour (`ui/tint`, `inkOn`).
    for (const sport of sports(c)) {
      for (const under of [c.background, c.surface, c.surfaceRaised]) {
        expect(contrast(sport, under)).toBeGreaterThanOrEqual(4.5);
      }
    }
  },
);

test.each(EVERY)(
  "%s at step %i: no sport is another, a section, a hue, the yellow, a warning, an error or the calories",
  (_tone, _step, c) => {
    expect(new Set(sports(c)).size).toBe(3);
    for (const sport of sports(c)) {
      expect([
        c.accent,
        c.warning,
        c.error,
        c.energy,
        ...Object.values(c.section),
        ...Object.values(c.hue),
      ]).not.toContain(sport);
    }
  },
);
