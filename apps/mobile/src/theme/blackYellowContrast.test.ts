/**
 * In the black-and-yellow look every section is the yellow (TASK-666,
 * ADR-0485). It goes where a section's colour went (the hero of a page, its
 * rings, the icons of its cards, a filled square, a veiled counter), so it
 * keeps the rules of ADR-0417 in every tone at every step of brightness.
 * WCAG 2 contrast, from the tokens themselves, with the look on.
 */
import { inkOn, tintOver } from "../ui/tint";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, type Tone, TONES } from "./tone";
import { contrastOf, type Palette, paletteIn } from "./tokens";

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);

function at(tone: Tone, step: number, blackYellow = true): Palette {
  return paletteIn({ ...DEFAULT_TONE, tone, [tone]: step }, blackYellow);
}

const EVERY = TONES.flatMap((tone) =>
  STEPS.map((step) => [tone, step, at(tone, step)] as const),
);

const DARK = EVERY.filter(([tone]) => tone === "dark");

/** Everything that takes the yellow: the five sections and the two hues. */
function yellows(c: Palette): readonly string[] {
  return [...Object.values(c.section), c.hue.orange, c.hue.blue];
}

test.each(EVERY)("%s at step %i: one yellow for every section", (_tone, _step, c) => {
  expect(new Set(yellows(c)).size).toBe(1);
});

test.each(EVERY)(
  "%s at step %i: its shapes read on the page and on the cards",
  (_tone, _step, c) => {
    // An icon, a ring, a square: a graphic needs 3:1.
    for (const yellow of yellows(c)) {
      for (const under of [c.background, c.surface, c.surfaceRaised]) {
        expect(contrastOf(yellow, under)).toBeGreaterThanOrEqual(3);
      }
    }
  },
);

test.each(DARK)(
  "%s at step %i: a group's name reads in the yellow",
  (_tone, _step, c) => {
    // In the dark tone a group's name is written in its colour: the 4.5:1 of
    // words, on the page, on a card and on its own veil.
    for (const yellow of yellows(c)) {
      for (const under of [c.background, c.surface, c.surfaceRaised]) {
        expect(contrastOf(yellow, under)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastOf(yellow, tintOver(yellow, c.surface))).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(inkOn(yellow, c.text, c)).toBe(yellow);
    }
  },
);

test.each(EVERY)("%s at step %i: a ring stands out on its track", (_tone, _step, c) => {
  // The part of a ring not yet filled is `border`.
  for (const yellow of yellows(c)) {
    expect(contrastOf(yellow, c.border)).toBeGreaterThanOrEqual(3);
  }
});

test.each(EVERY)(
  "%s at step %i: on its veil the words and the yellow itself read",
  (_tone, _step, c) => {
    for (const yellow of yellows(c)) {
      for (const under of [c.background, c.surface]) {
        const veil = tintOver(yellow, under);
        expect(contrastOf(c.text, veil)).toBeGreaterThanOrEqual(4.5);
        expect(contrastOf(c.textMuted, veil)).toBeGreaterThanOrEqual(4.5);
        expect(contrastOf(yellow, veil)).toBeGreaterThanOrEqual(3);
      }
    }
  },
);

test.each(EVERY)(
  "%s at step %i: a sign reads on a square filled with it",
  (tone, _step, c) => {
    // The dark of the text on the brand yellow in the dark tone, the page's
    // colour on the ochre in the light one: words, so 4.5:1.
    const sign = tone === "dark" ? c.onAccent : c.background;
    for (const yellow of yellows(c)) {
      expect(contrastOf(sign, yellow)).toBeGreaterThanOrEqual(4.5);
    }
  },
);

test("the brand yellow is not a section's colour on a light page", () => {
  // 1.5:1 on white: neither a word nor a shape. Hence the ochre.
  for (const step of STEPS) {
    const c = at("light", step);
    expect(contrastOf(c.accent, c.background)).toBeLessThan(3);
    expect(c.section.feed).not.toBe(c.accent);
  }
});

test("the light tone at its brightest stays lively", () => {
  // The user's «Sì, più vivi» of 2026-11-27 holds for the ochre too: dark
  // enough for a shape, not as dark as words on a card would ask; the words
  // are in the text's colour there.
  const c = at("light", BRIGHTNESS_STEPS - 1);
  expect(contrastOf(c.section.feed, c.surface)).toBeLessThan(4.5);
  expect(inkOn(c.section.feed, c.text, c)).toBe(c.text);
});

test.each(EVERY)(
  "%s at step %i: a warning, an error and the calories are not the yellow",
  (_tone, _step, c) => {
    for (const yellow of yellows(c)) {
      expect([c.warning, c.error, c.energy]).not.toContain(yellow);
    }
  },
);

test.each(EVERY)("%s at step %i: the heart stays red", (tone, step, c) => {
  expect(c.hue.red).toBe(at(tone, step, false).hue.red);
  expect(yellows(c)).not.toContain(c.hue.red);
});
