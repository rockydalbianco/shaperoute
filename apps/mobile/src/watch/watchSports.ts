import type { RunActivity } from "@shaperoute/shared-types";

import { followedWith } from "../routesOnly/followedAs";
import { KEPT_ACTIVITIES } from "../routesOnly/routePosts";
import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import { SPORT_PROFILES, type SportProfile } from "../sports";
import {
  countsWaves,
  inKnots,
  inNauticalMiles,
  isWaterSport,
} from "../water/waterSport";

/**
 * The sports of the Apple Watch (TASK-370 part A1, ADR-0314), read from the
 * app's registry (src/sports/), so a new sport does not forget the watch.
 * The watch reads them from
 * targets/watch/Core/Sources/WatchCore/Resources/sports.json: a test keeps
 * that file equal to this table, and `apps/mobile/scripts/watch-sports.sh`
 * writes it again. Pure: no native code.
 */

/** The version of sports.json, which the watch checks (WatchSports.swift). */
export const WATCH_SPORTS_VERSION = 1;

/** Where sports.json is, from apps/mobile. */
export const WATCH_SPORTS_FILE =
  "targets/watch/Core/Sources/WatchCore/Resources/sports.json";

/** How the pace is written on the watch, as in the app: per km (or mile),
 * per 500 m on the water, per 100 m swimming. */
export type WatchPace = "km" | "paddle" | "swim";

/** Speeds in place of a pace, on the water (TASK-533 part F, ADR-0428): in
 * knots always, under sail, on a windsurf and with a kite; in km/h or mph,
 * as «Settings» says, surfing. */
export type WatchSpeed = "knots" | "units";

export interface WatchSport {
  activity: RunActivity;
  /** In English, as the app names it; the watch translates it. */
  name: string;
  emoji: string;
  /** HKWorkoutActivityType, Apple's own number. */
  appleWorkout: number;
  pace: WatchPace;
  onWater: boolean;
  /** The app draws routes for it, so the watch can follow one; false, it
   * only records. */
  guided: boolean;
  /** Outdoors with the watch's GPS; false indoors. */
  gps: boolean;
  /** Offered on the watch. */
  onWatch: boolean;
  /** Its speeds in place of `pace` (TASK-533 part F); null, the pace.
   * These three come last and are new: a watch built before part F reads
   * sports.json all the same, its decoder leaving out keys it does not
   * know, so the file keeps its version. */
  speed: WatchSpeed | null;
  /** Its distance in nautical miles: a boat's (the user's choice 2). */
  nauticalMiles: boolean;
  /** It counts its waves, from the watch's own GPS (the user's choice 3). */
  waves: boolean;
  /** False: it starts on the watch only along a route (MuW for routes only,
   * TASK-726). Written only then: missing, as in a table of before, it may
   * start without one. */
  free?: false;
  /** The other sports whose routes it follows: in MuW for routes only a walk
   * those of a hike, a ride those of an MTB. Written only where there are. */
  follows?: readonly RunActivity[];
}

/** What the registry does not say: the sports done indoors, with no GPS. */
const INDOORS: ReadonlySet<RunActivity> = new Set<RunActivity>([
  "gym",
  // A stretching session (TASK-475).
  "stretching",
  // A yoga session (TASK-531).
  "yoga",
  // A pilates session (TASK-676).
  "pilates",
]);

/** The sports the watch does not offer yet: the open-water swim until it is
 * tried in the water with the watch (TASK-370 part C, spring 2027). A
 * paragliding flight is on since TASK-305 part R4, for its live heart rate:
 * Apple's `.other` (3000), the watch's usual numbers; the altitude and the
 * vario stay on the phone. */
const NOT_ON_WATCH: ReadonlySet<RunActivity> = new Set<RunActivity>([
  "swimming",
  // A day of mountaineering, until a watch build knows it (TASK-463).
  "alpinism",
  // A stretching session: its routines are the phone's (TASK-475).
  "stretching",
  // A yoga session: its poses are the phone's (TASK-531).
  "yoga",
  // A pilates session: its exercises are the phone's (TASK-676).
  "pilates",
  // The field sports, until a watch build knows them (TASK-552 part F).
  // Golf is the last: the other five are on since part F6, with their match.
  "golf",
  // The e-bike, until a watch build knows it (TASK-605, at the native cut).
  "e_biking",
]);

export function watchSportOf(profile: SportProfile): WatchSport {
  // MuW for routes only: its four sports, no other.
  const onWatch =
    !NOT_ON_WATCH.has(profile.activity) &&
    (!ROUTES_ONLY || KEPT_ACTIVITIES.includes(profile.activity));
  const follows = followedWith(profile.activity);
  return {
    activity: profile.activity,
    name: profile.name,
    emoji: profile.emoji,
    appleWorkout: profile.appleWorkout,
    pace: profile.pace ?? "km",
    onWater: profile.onWater === true,
    guided: profile.drawKm !== undefined,
    gps: !INDOORS.has(profile.activity),
    onWatch,
    speed: !isWaterSport(profile.activity)
      ? null
      : inKnots(profile.activity)
        ? "knots"
        : "units",
    nauticalMiles: inNauticalMiles(profile.activity),
    waves: countsWaves(profile.activity),
    ...(onWatch && ROUTES_ONLY && profile.activity !== "running"
      ? { free: false }
      : {}),
    ...(follows.length > 0 ? { follows } : {}),
  };
}

/** Every sport of the app, in its order; the ones off on the watch too. */
export const WATCH_SPORTS: readonly WatchSport[] = SPORT_PROFILES.map(watchSportOf);

/** sports.json as the watch reads it, and as Prettier writes it: a short list
 * (`follows`) on one line. */
export function watchSportsJson(sports: readonly WatchSport[] = WATCH_SPORTS): string {
  const json = JSON.stringify({ version: WATCH_SPORTS_VERSION, sports }, null, 2);
  return `${json.replace(/\[\s+("[^[\]{}]*")\s+\]/g, (_, items: string) => {
    return `[${items.split(/,\s+/).join(", ")}]`;
  })}\n`;
}
