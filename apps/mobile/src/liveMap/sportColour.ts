import { RUN_ACTIVITIES, type RunActivity } from "@shaperoute/shared-types";

import { ALL_SPORTS, runActivityOf } from "../settings/sport";
import { familyOf } from "../settings/sportFamilies";

/**
 * One colour per kind of sport on the Live map (TASK-592 part D, ADR-0456;
 * the look the user chose on 2026-12-08): a dot, its zone and its label
 * take the colour of what the person is doing. The kinds are the families
 * of the sport menu, with the air apart: on foot, on wheels, on the water,
 * on the field, on the snow, in the air, the rest.
 *
 * No colour is written here: who draws gives one for each kind, from the
 * theme (`theme/tokens.ts`), and the yellow stays the route's.
 */
export const LIVE_MAP_TONES = [
  "foot",
  "wheels",
  "water",
  "field",
  "snow",
  "air",
  "other",
] as const;
export type LiveMapTone = (typeof LIVE_MAP_TONES)[number];

/** A colour of the theme for each kind. */
export type LiveMapColours = { readonly [T in LiveMapTone]: string };

/** The kind of each activity, from the sport that records it: a sport
 * added to the menu has its kind here with no line more. The first sport
 * of an activity says its kind. */
const TONE_OF: ReadonlyMap<RunActivity, LiveMapTone> = ALL_SPORTS.reduce(
  (kinds, sport) => {
    const activity = runActivityOf(sport.id);
    if (!kinds.has(activity)) {
      kinds.set(activity, sport.id === "paragliding" ? "air" : familyOf(sport.id));
    }
    return kinds;
  },
  new Map<RunActivity, LiveMapTone>(),
);

/** An activity no sport of the menu records (a swim in a pool is saved by
 * its own screen) is with the rest. */
export function toneOf(activity: RunActivity): LiveMapTone {
  return TONE_OF.get(activity) ?? "other";
}

/** The colour of who is doing `activity`. */
export function sportColour(colours: LiveMapColours, activity: RunActivity): string {
  return colours[toneOf(activity)];
}

/** Every activity with its kind, for who draws them all at once. */
export const TONES: { readonly [A in RunActivity]: LiveMapTone } = Object.fromEntries(
  RUN_ACTIVITIES.map((activity) => [activity, toneOf(activity)]),
) as { readonly [A in RunActivity]: LiveMapTone };
