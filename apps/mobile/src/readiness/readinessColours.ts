import { color, type Palette } from "../theme/tokens";
import { contrastOf, INK_CONTRAST, tintOver } from "../ui/tint";
import type { ReadinessWord, ReasonKey } from "./readinessScore";

/**
 * The colours of «Ready today?» (TASK-603 part B2, ADR-0470; the user's «più
 * colori stile Apple e più premium», 2026-12-10), from `color.readiness`:
 * one per word, one per signal, and the ring's track and the veils made
 * from them. Never the only sign: the word and each signal's name are
 * written beside their colour.
 */

/** How much of the word's colour is in the card's veil: as a section's. */
export const CARD_VEIL = 0.12;
/** How much of a colour is in a ring's track and a chosen face's ground. */
export const TRACK_SHARE = 0.22;

export function wordColour(word: ReadinessWord, palette: Palette = color): string {
  return palette.readiness[word];
}

/** Each signal's colour: the two of sleep share one, as the heart's two. */
export function signalColour(key: ReasonKey, palette: Palette = color): string {
  switch (key) {
    case "sleep":
    case "sleepWeek":
      return palette.readiness.sleep;
    case "hrv":
    case "restingHr":
      return palette.readiness.heart;
    case "load":
    case "hardDays":
      return palette.readiness.load;
    case "energy":
      return palette.readiness.food;
    case "feeling":
      return palette.readiness.feeling;
  }
}

/** Each signal's sign, drawn with a character in its coloured square. */
export function signalSign(key: ReasonKey): string {
  switch (key) {
    case "sleep":
      return "🌙";
    case "sleepWeek":
      return "🛏️";
    case "hrv":
      return "💓";
    case "restingHr":
      return "❤️";
    case "load":
      return "📈";
    case "hardDays":
      return "🔥";
    case "energy":
      return "🍽️";
    case "feeling":
      return "🙂";
  }
}

/** The ring's track and a chosen face's ground: the colour, dimmed. */
export function trackOf(colour: string, palette: Palette = color): string {
  return tintOver(colour, palette.surface, TRACK_SHARE);
}

/** The card's face: the word's colour as a veil over a card. */
export function cardVeilOf(colour: string, palette: Palette = color): string {
  return tintOver(colour, palette.surface, CARD_VEIL);
}

/**
 * The colour to write a word in: `colour` where it reads as words on the
 * page, on a card and on the card's veil; the text's colour where it does
 * not (the light tone).
 */
export function inkOf(colour: string, palette: Palette = color): string {
  const reads = [
    palette.background,
    palette.surface,
    cardVeilOf(colour, palette),
  ].every((under) => contrastOf(colour, under) >= INK_CONTRAST);
  return reads ? colour : palette.text;
}
