import { Platform, TurboModuleRegistry } from "react-native";
import type { Activity } from "@shaperoute/shared-types";

import type { FilePoint, FileTrack } from "../imports/fileTrack";
import { positionOf } from "../imports/fileTrack";
import { type KitWorkout, WORKOUT_TYPE, workoutFrom } from "./energyReader";
import { healthSeconds, lapLengthM } from "./tracklessRead";
import { HEALTH_TRACKLESS_ON } from "./tracklessWorkouts";

type AppleLibrary = typeof import("@kingstinct/react-native-healthkit");

/**
 * «From Apple Health» (TASK-598 part A, ex TASK-312 D; ADR-0464,
 * docs/IMPORTAZIONI.md §7): the workouts other apps saved in Apple Health,
 * an Apple Watch's, a Coros' or a Suunto's, with their routes, read on the
 * phone to be added as a past activity, as a file is.
 *
 * Nothing is kept or sent here: a route becomes the points of a file
 * (`FileTrack`), and only the workout the person picks and saves reaches the
 * server, by the way of every imported run (`source: "file"`).
 *
 * The permission text of the builds out since 1.2.0 already names «your
 * workouts from other apps with their routes» (`app.json`), so reading
 * needs no new build: only the privacy line of part 0, which turns
 * `HEALTH_ROUTES_ON` on.
 *
 * Apple Health never says whether reading was refused: a refused permission
 * reads as no workouts, or as workouts with no route.
 */

/** Whether the app may read workouts and their routes. Typed as a boolean,
 * not as the `true` it is, so that turning it off again still compiles.
 * On since the privacy line of «From Apple Health» is in the app and on the
 * site (TASK-598 part 0, §4; #2238, the site copied on 2026-12-08), with
 * the user's yes of 2026-12-10. */
export const HEALTH_ROUTES_ON: boolean = true;

export const ROUTE_TYPE = "HKWorkoutRouteTypeIdentifier";

/** What the reader asks to read, and nothing else. */
export const ROUTE_READ_TYPES = [WORKOUT_TYPE, ROUTE_TYPE] as const;

/** The most workouts the list shows, the latest first. */
export const MOST_WORKOUTS = 30;

/** MuW's own bundle, and its Apple Watch app's under it: what MuW wrote is
 * already one of its activities. */
export const MUW_BUNDLE = "com.lppl1316.sgrava";

/** A point of a route as the library gives it: what the reader uses. */
export type KitRouteLocation = {
  readonly latitude: number;
  readonly longitude: number;
  readonly altitude: number;
  readonly horizontalAccuracy: number;
  readonly date: Date;
};

/** A workout with the library's own reading of its route. */
export type KitRouteWorkout = KitWorkout & {
  /** How long it lasted, its pauses left out (TASK-672 part A2). */
  readonly duration?: { readonly unit: string; readonly quantity: number };
  getWorkoutRoutes(): Promise<
    readonly { readonly locations: readonly KitRouteLocation[] }[]
  >;
};

/** What MuW uses of `@kingstinct/react-native-healthkit` to read routes. */
export type RouteKitModule = {
  isHealthDataAvailable(): boolean;
  requestAuthorization(request: {
    toRead: readonly (typeof ROUTE_READ_TYPES)[number][];
  }): Promise<boolean>;
  queryWorkoutSamples(options: {
    filter: { date: { startDate: Date; endDate: Date } };
    limit: number;
    ascending: boolean;
  }): Promise<readonly KitRouteWorkout[]>;
};

/** A workout of another app, as the list shows it. */
export type RouteWorkout = {
  id: string;
  startMs: number;
  endMs: number;
  /** Its distance in metres; null for none. */
  metres: number | null;
  /** The app that wrote it, as Health names it; null for none. */
  sourceName: string | null;
  /** The sport it says, among MuW's sports with a track; null for the
   * others (the form starts from the sport of «Settings»). */
  sport: Activity | null;
  /** Whether Apple Health has a route for it. */
  hasRoute: boolean;
  /** HKWorkoutActivityType as Health says it, and its active energy in
   * kilocalories (null for none): what adding a workout with no route needs
   * (TASK-672). Only while `HEALTH_TRACKLESS_ON` is on. */
  activityType?: number;
  kcal?: number | null;
  /** The seconds Health says it lasted, its pauses left out, and the pool
   * of a swim in metres (null for none): part A2, with the same switch. */
  durationS?: number | null;
  poolLengthM?: number | null;
};

export type HealthRoutes = {
  /** Opens the phone's sheet for reading workouts and routes; it resolves
   * when the sheet goes, whatever was answered. */
  ask: () => Promise<void>;
  /** The latest workouts of other apps, at most MOST_WORKOUTS, with
   * whether each has a route; with `sinceMs`, only those that started
   * after it (the card of the Feed, TASK-598 part F). */
  workouts: (nowMs: number, sinceMs?: number) => Promise<RouteWorkout[]>;
  /** The route of one of them as the points of a file; null when it has
   * none. */
  track: (id: string) => Promise<FileTrack | null>;
};

/** How many workouts one question to Apple Health asks for. */
export const WORKOUTS_PAGE = MOST_WORKOUTS * 2;

/** The most questions one listing asks: past this, MuW's own workouts fill
 * the phone's history and the list stops (TASK-598 part F). */
export const MOST_PAGES = 5;

/** How many listed workouts are kept with their track, to open: those of
 * the list on the screen, which the Feed's card mostly shares, with some
 * room. Each is up to thousands of points, kept while the app is open (the
 * review of #2270, S3). */
export const MOST_KEPT = 40;

/** HKWorkoutActivityType, Apple's own numbers, of the sports whose track
 * MuW draws; the others are none of MuW's. */
const SPORTS: Readonly<Record<number, Activity>> = {
  37: "running",
  13: "cycling",
  52: "walking",
  24: "hiking",
  31: "paddling",
  46: "swimming",
  70: "wheelchair",
  71: "wheelchair",
};

export function sportOfWorkout(activityType: number): Activity | null {
  return SPORTS[activityType] ?? null;
}

/** What MuW wrote itself, from the phone or the watch. */
export function isMuw(bundleId: string | null): boolean {
  return bundleId === MUW_BUNDLE || (bundleId?.startsWith(`${MUW_BUNDLE}.`) ?? false);
}

/** The points of all the route's pieces, in time order, as the points of a
 * file: a point with no fix (a negative accuracy) has no position. */
export function routePoints(
  routes: readonly { readonly locations: readonly KitRouteLocation[] }[],
): FilePoint[] {
  const points: FilePoint[] = [];
  for (const route of routes) {
    for (const location of route.locations) {
      const timeMs = location.date.getTime();
      points.push({
        point:
          location.horizontalAccuracy < 0
            ? null
            : positionOf(location.latitude, location.longitude),
        timeMs: Number.isNaN(timeMs) ? null : timeMs,
      });
    }
  }
  return points.sort((a, b) => (a.timeMs ?? 0) - (b.timeMs ?? 0));
}

/** Apple Health as a reader of the workouts of other apps and their
 * routes. */
export function appleHealthRoutes(kit: RouteKitModule): HealthRoutes {
  // The workouts listed, with their track (TASK-598 part F). A route is
  // read from Apple Health once while the app is open: the one picked
  // opens without reading it again, and a later listing (the Feed's card,
  // each time the app comes back) reuses it. One with no route yet is read
  // again: a watch may write its route after the workout. A later listing
  // adds to them and never empties them, so a list on the screen still
  // opens what it shows while the card looks; the oldest go past
  // MOST_KEPT.
  const listed = new Map<string, { track: FileTrack | null }>();
  const keep = (id: string, track: FileTrack | null) => {
    listed.delete(id);
    listed.set(id, { track });
    while (listed.size > MOST_KEPT) {
      const oldest = listed.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      listed.delete(oldest);
    }
  };
  const trackOf = async (found: KitRouteWorkout): Promise<FileTrack | null> => {
    let routes: Awaited<ReturnType<KitRouteWorkout["getWorkoutRoutes"]>>;
    try {
      routes = await found.getWorkoutRoutes();
    } catch {
      return null;
    }
    if (!routes.some((route) => route.locations.length >= 2)) {
      return null;
    }
    const points = routePoints(routes);
    return points.length < 2
      ? null
      : { points, sport: sportOfWorkout(found.workoutActivityType) };
  };
  return {
    ask: async () => {
      await kit.requestAuthorization({ toRead: [...ROUTE_READ_TYPES] });
    },
    workouts: async (nowMs, sinceMs) => {
      const shown: RouteWorkout[] = [];
      const seen = new Set<string>();
      let before = nowMs;
      // Page after page, the latest first, until MOST_WORKOUTS of other
      // apps: MuW's own are left out after each question, so a person who
      // records much with MuW still sees a COROS' (TASK-598 part F).
      for (let page = 0; page < MOST_PAGES && shown.length < MOST_WORKOUTS; page += 1) {
        const found = await kit.queryWorkoutSamples({
          filter: {
            date: { startDate: new Date(sinceMs ?? 0), endDate: new Date(before) },
          },
          limit: WORKOUTS_PAGE,
          ascending: false,
        });
        let oldest = before;
        for (const kitWorkout of found) {
          const workout = workoutFrom(kitWorkout);
          if (workout === null) {
            continue;
          }
          oldest = Math.min(oldest, workout.startMs);
          if (
            seen.has(workout.id) ||
            isMuw(workout.sourceBundleId) ||
            (sinceMs !== undefined && workout.startMs <= sinceMs)
          ) {
            continue;
          }
          seen.add(workout.id);
          if (shown.length === MOST_WORKOUTS) {
            break;
          }
          // One at a time: a route is thousands of points.
          const track = listed.get(workout.id)?.track ?? (await trackOf(kitWorkout));
          keep(workout.id, track);
          shown.push({
            id: workout.id,
            startMs: workout.startMs,
            endMs: workout.endMs,
            metres: workout.metres,
            sourceName: workout.sourceName,
            sport: sportOfWorkout(workout.activityType),
            hasRoute: track !== null,
            ...(HEALTH_TRACKLESS_ON
              ? {
                  activityType: workout.activityType,
                  kcal: workout.kcal,
                  durationS: healthSeconds(kitWorkout.duration),
                  poolLengthM: lapLengthM(kitWorkout.metadata),
                }
              : {}),
          });
        }
        // The last page, or one that does not go further back.
        if (found.length < WORKOUTS_PAGE || oldest >= before) {
          break;
        }
        // The next question ends where this one did; the ones on its edge
        // come again and are passed over as seen.
        before = oldest;
      }
      return shown;
    },
    track: async (id) => listed.get(id)?.track ?? null,
  };
}

/** Apple Health's reader of routes, where the build has the library's
 * native code (as `healthModules.ts`); null in Expo Go and without it. */
function appleRoutes(): HealthRoutes | null {
  if (Platform.OS !== "ios" || TurboModuleRegistry.get("NitroModules") === null) {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const library = require("@kingstinct/react-native-healthkit") as AppleLibrary;
    if (!library.isHealthDataAvailable()) {
      return null;
    }
    // What MuW uses of it, checked against the library's own types.
    const kit: RouteKitModule = library;
    return appleHealthRoutes(kit);
  } catch {
    return null;
  }
}

let shared: HealthRoutes | null | undefined;

/** The phone's reader of workouts and routes; null while
 * `HEALTH_ROUTES_ON` is off, on Android (part D) and without the library. */
export function healthRoutes(): HealthRoutes | null {
  if (!HEALTH_ROUTES_ON) {
    return null;
  }
  if (shared === undefined) {
    shared = appleRoutes();
  }
  return shared;
}
