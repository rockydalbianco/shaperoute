/**
 * The colours of «Ready today?» (TASK-603 part B2, ADR-0470; the user's «più
 * colori stile Apple e più premium», 2026-12-10): one per word, one per
 * signal. They go on a ring, its track, a card's veil, a chip, a square and
 * a bar, so they keep a section's rules in every tone at every step of
 * brightness; and the words written on their veils keep 4.5:1. WCAG 2
 * contrast, from the tokens themselves.
 */
import {
  cardVeilOf,
  inkOf,
  signalColour,
  trackOf,
  wordColour,
} from "../readiness/readinessColours";
import type { ReasonKey } from "../readiness/readinessScore";
import { contrastOf, tintOver } from "../ui/tint";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, type Tone, TONES } from "./tone";
import { type Palette, paletteOf } from "./tokens";

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);

function at(tone: Tone, step: number): Palette {
  return paletteOf({ ...DEFAULT_TONE, tone, [tone]: step });
}

const EVERY = TONES.flatMap((tone) =>
  STEPS.map((step) => [tone, step, at(tone, step)] as const),
);

const REASONS: readonly ReasonKey[] = [
  "sleep",
  "sleepWeek",
  "hrv",
  "restingHr",
  "load",
  "hardDays",
  "energy",
  "feeling",
];

test("three words and five signals have a colour", () => {
  for (const [, , c] of EVERY) {
    expect(Object.keys(c.readiness)).toEqual([
      "train",
      "easy",
      "rest",
      "sleep",
      "heart",
      "load",
      "food",
      "feeling",
    ]);
  }
});

test("each word has its own colour, and none is the route's yellow", () => {
  for (const [, , c] of EVERY) {
    const words = [c.readiness.train, c.readiness.easy, c.readiness.rest];
    expect(new Set(words).size).toBe(3);
    expect(Object.values(c.readiness)).not.toContain(c.accent);
  }
});

test.each(EVERY)(
  "%s at step %i: each colour's shapes read on the page, the cards, a track and its veils",
  (_tone, _step, c) => {
    for (const hue of Object.values(c.readiness)) {
      for (const under of [
        c.background,
        c.surface,
        c.surfaceRaised,
        c.border,
        tintOver(hue, c.surface),
        trackOf(hue, c),
      ]) {
        expect(contrastOf(hue, under)).toBeGreaterThanOrEqual(3);
      }
    }
  },
);

test.each(EVERY.filter(([tone]) => tone === "dark"))(
  "%s at step %i: in the dark tone each colour reads as words",
  (_tone, _step, c) => {
    for (const hue of Object.values(c.readiness)) {
      for (const under of [c.background, c.surface, c.surfaceRaised]) {
        expect(contrastOf(hue, under)).toBeGreaterThanOrEqual(4.5);
      }
    }
  },
);

test.each(EVERY)(
  "%s at step %i: the words on a card's veil and on a chip keep 4.5:1",
  (_tone, _step, c) => {
    for (const word of ["train", "easy", "rest"] as const) {
      const veil = cardVeilOf(wordColour(word, c), c);
      expect(contrastOf(c.text, veil)).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(c.textMuted, veil)).toBeGreaterThanOrEqual(4.5);
      const ink = inkOf(wordColour(word, c), c);
      expect(contrastOf(ink, veil)).toBeGreaterThanOrEqual(4.5);
    }
    for (const key of REASONS) {
      expect(
        contrastOf(c.text, trackOf(signalColour(key, c), c)),
      ).toBeGreaterThanOrEqual(4.5);
    }
  },
);
