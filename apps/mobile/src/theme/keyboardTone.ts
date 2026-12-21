import { tone } from "./tokens";
import type { Tone } from "./tone";

/** The keyboard of the phone (iOS) in the tone chosen in «Settings». */
export function keyboardToneOf(chosen: Tone): "dark" | "light" {
  return chosen === "dark" ? "dark" : "light";
}

/**
 * The keyboard's look, as the status bar's (`statusBarStyle` in `tokens.ts`,
 * TASK-540, U11): dark on the dark tone, light on the light one. Before, every
 * field asked for the dark keyboard, and the light tone opened it under a
 * light page. Read once as the app loads, as the tone is.
 */
export const keyboardTone: "dark" | "light" = keyboardToneOf(tone.tone);
