/**
 * The fish a catch can be (TASK-693, ADR-0501; the user's «Sì, va bene» of
 * 2026-12-23), as codes in the order they are offered. Any other fish is
 * written by hand (`Catch.otherFish`). Codes are kept on the phone: one may
 * be added, none renamed. Their names come with the texts.
 */
export const FISH = [
  "brown_trout",
  "rainbow_trout",
  "marble_trout",
  "lake_brown_trout",
  "char",
  "whitefish",
  "pike",
  "perch",
  "largemouth_bass",
  "carp",
  "tench",
  "chub",
  "rudd",
  "eel",
  "wels_catfish",
] as const;

export type Fish = (typeof FISH)[number];
