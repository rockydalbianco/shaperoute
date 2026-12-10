/**
 * One colour per kind of sport on the Live map (TASK-592 part D, ADR-0456;
 * the user's «Sì, questa», 2026-12-08): a dot and a ring on the map, a sign
 * in the card. They keep a graphic's 3:1 on the map and on the cards in
 * every tone at every step of brightness, no two kinds share a colour, and
 * none is the route's yellow, a warning or an error. WCAG 2 contrast, from
 * the tokens themselves.
 */
import { LIVE_MAP_TONES } from "../liveMap/sportColour";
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

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);

function at(tone: Tone, step: number): Palette {
  return paletteOf({ ...DEFAULT_TONE, tone, [tone]: step });
}

const EVERY = TONES.flatMap((tone) =>
  STEPS.map((step) => [tone, step, at(tone, step)] as const),
);

test("a colour for each kind of sport of the map, and no other", () => {
  for (const [, , c] of EVERY) {
    expect(Object.keys(c.liveMap)).toEqual([...LIVE_MAP_TONES]);
  }
});

test("the hues the app has already, in the dark tone at its darkest", () => {
  const dark = SHADES.dark.darkest;
  expect(dark.liveMap).toEqual({
    foot: dark.section.draw,
    wheels: dark.food,
    water: dark.runDay,
    field: dark.sport.pool,
    snow: dark.sport.snow,
    air: dark.sport.air,
    other: dark.carbs,
  });
});

test.each(EVERY)(
  "%s at step %i: a dot and a ring read on the map and on the cards",
  (_tone, _step, c) => {
    for (const kind of Object.values(c.liveMap)) {
      for (const under of [
        c.map.background,
        c.background,
        c.surface,
        c.surfaceRaised,
      ]) {
        expect(contrast(kind, under)).toBeGreaterThanOrEqual(3);
      }
    }
  },
);

test.each(EVERY)(
  "%s at step %i: no kind is another, the yellow, a warning or an error",
  (_tone, _step, c) => {
    const kinds = Object.values(c.liveMap);
    expect(new Set(kinds).size).toBe(kinds.length);
    for (const kind of kinds) {
      expect([c.accent, c.warning, c.error, c.energy]).not.toContain(kind);
    }
  },
);
