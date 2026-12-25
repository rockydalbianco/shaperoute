import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A match of ice hockey, saved without a track nor metres (TASK-692 part A,
 * ADR-0505): it is played on a rink indoors, with the phone on the bench.
 * Hidden, «Soon» until part F: its pages are part B's. No energy worked out
 * here: most of a match is spent on the bench, so its calories are the
 * watch's alone (the user's choice 1).
 */
export const ICE_HOCKEY: SportProfile = {
  activity: "ice_hockey",
  name: tLater("Ice hockey"),
  emoji: "🏒",
  // `.hockey`.
  appleWorkout: 25,
  // EXERCISE_TYPE_ICE_HOCKEY.
  healthConnect: 38,
  // Never a run without a route: a match has its own pages.
  freeRunAs: undefined,
};
