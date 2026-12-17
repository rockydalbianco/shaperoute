import type { LatLon } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { dayLabel } from "../activities/activityText";
import { RunDrawing } from "../activities/RunDrawing";
import type { HealthRoutes, RouteWorkout } from "../health/workoutRoutes";
import { t } from "../i18n";
import { kmLabel } from "../navigation/freeRun";
import { durationText } from "../route/runTime";
import { profileOf } from "../sports";
import { SportIcon } from "../sportSigns/SportIcon";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import type { FileTrack } from "./fileTrack";

type Props = {
  routes: HealthRoutes;
  /** The route of the workout picked, as the points of a file. */
  onPick: (track: FileTrack) => void;
  /** «Now», for the tests. */
  nowMs?: () => number;
};

type Listing =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "listed"; workouts: RouteWorkout[] };

/** The side of a row's sport sign and of its little map, in points. */
const ICON = 24;
export const MAP_SIDE = 56;
/** How many rows, from the top, get a little map: about what the screen
 * shows when the list opens and a little more (TASK-621 part B). */
export const MAPPED_ROWS = 8;

// --- The routes read for the little maps (TASK-621 part B) ---
//
// The same reading as a tap on a row, with the conditions of the
// Coordinatore (2026-12-17): one at a time, only for the rows at the top,
// kept in memory for the session (never on disk), so going back and forth
// does not read again; a route that fails or is not there leaves the row
// without a map, and says nothing.

const routesRead = new Map<string, FileTrack | null>();
let queue: Promise<unknown> = Promise.resolve();

/** Reads the route of `id` after any reading already going: never two at
 * once. A route read once in the session is not read again. */
function readRoute(routes: HealthRoutes, id: string): Promise<FileTrack | null> {
  if (routesRead.has(id)) {
    return Promise.resolve(routesRead.get(id) ?? null);
  }
  const reading = queue.then(async () => {
    if (routesRead.has(id)) {
      return routesRead.get(id) ?? null;
    }
    const track = await routes.track(id);
    routesRead.set(id, track);
    return track;
  });
  queue = reading.catch(() => undefined);
  return reading;
}

/** Forgets the routes read: for the tests. */
export function forgetHealthRoutesRead(): void {
  routesRead.clear();
  queue = Promise.resolve();
}

/** "Run · COROS", "COROS": the sport when MuW has it, and the app that
 * wrote it. */
function titleOf(workout: RouteWorkout): string {
  const sport = workout.sport === null ? null : t(profileOf(workout.sport).name);
  return [sport, workout.sourceName].filter((part) => part !== null).join(" · ");
}

function two(n: number): string {
  return String(n).padStart(2, "0");
}

/** "08:00 · 8.20 km · 40 min": the hour, the distance when known, and how
 * long it lasted. */
function detailOf(workout: RouteWorkout): string {
  const start = new Date(workout.startMs);
  const parts = [`${two(start.getHours())}:${two(start.getMinutes())}`];
  if (workout.metres !== null && workout.metres > 0) {
    parts.push(kmLabel(workout.metres));
  }
  const seconds = Math.round((workout.endMs - workout.startMs) / 1000);
  if (seconds > 0) {
    parts.push(durationText(seconds));
  }
  return parts.join(" · ");
}

/** The workouts in the order given, under the day each started. */
function byDay(workouts: RouteWorkout[]): { day: string; workouts: RouteWorkout[] }[] {
  const days: { day: string; workouts: RouteWorkout[] }[] = [];
  for (const workout of workouts) {
    const day = dayLabel(new Date(workout.startMs).toISOString());
    const last = days[days.length - 1];
    if (last !== undefined && last.day === day) {
      last.workouts.push(workout);
    } else {
      days.push({ day, workouts: [workout] });
    }
  }
  return days;
}

/**
 * The list of «From Apple Health» (TASK-598 part A, ex TASK-312 D;
 * ADR-0464): the latest workouts other apps saved in Apple Health. The ones
 * with a route are picked with a tap; the ones without stay in the list, in
 * grey, with «No route in Apple Health» (the user's choice of 2026-11-23):
 * Garmin Connect saves its workouts there without one. Opening it asks
 * once for the permission to read workouts and routes.
 *
 * Under the day each started, with the sport's sign, the hour, distance
 * and time, and a little map of the route on the rows at the top
 * (TASK-621 part B, the user's «Sì, va bene» of 2026-12-17).
 */
export function HealthWorkoutList({ routes, onPick, nowMs = Date.now }: Props) {
  const [listing, setListing] = useState<Listing>({ kind: "loading" });
  // The workout whose route is being read, and those found without one.
  const [reading, setReading] = useState<string | null>(null);
  const [noRoute, setNoRoute] = useState<ReadonlySet<string>>(new Set());
  // The little maps read so far.
  const [maps, setMaps] = useState<ReadonlyMap<string, readonly LatLon[]>>(new Map());

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        await routes.ask();
        const workouts = await routes.workouts(nowMs());
        if (live) {
          setListing({ kind: "listed", workouts });
        }
      } catch {
        if (live) {
          setListing({ kind: "failed" });
        }
      }
    })();
    return () => {
      live = false;
    };
    // Once, when the list opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The little maps, one route at a time, from the top.
  useEffect(() => {
    if (listing.kind !== "listed") {
      return;
    }
    let live = true;
    const wanted = listing.workouts
      .filter((workout) => workout.hasRoute)
      .slice(0, MAPPED_ROWS);
    void (async () => {
      for (const workout of wanted) {
        let track: FileTrack | null = null;
        try {
          track = await readRoute(routes, workout.id);
        } catch {
          track = null;
        }
        if (!live) {
          return;
        }
        const line = (track?.points ?? [])
          .map((p) => p.point)
          .filter((point): point is LatLon => point !== null);
        if (line.length > 1) {
          setMaps((before) => new Map(before).set(workout.id, line));
        }
      }
    })();
    return () => {
      live = false;
    };
    // The routes reader is the same for the list's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing]);

  async function pick(id: string) {
    setReading(id);
    try {
      const track = await readRoute(routes, id);
      if (track === null) {
        setNoRoute((before) => new Set(before).add(id));
        return;
      }
      onPick(track);
    } catch {
      setNoRoute((before) => new Set(before).add(id));
    } finally {
      setReading(null);
    }
  }

  if (listing.kind === "loading") {
    return <Text style={styles.help}>{t("Loading…")}</Text>;
  }
  if (listing.kind === "failed") {
    return (
      <Text style={styles.problem} accessibilityRole="alert">
        {t("Something went wrong.")}
      </Text>
    );
  }
  return (
    <View style={styles.list} testID="health-workouts">
      {listing.workouts.length === 0 && (
        <Text style={styles.help}>
          {t("No workouts from other apps in Apple Health.")}
        </Text>
      )}
      {byDay(listing.workouts).map(({ day, workouts }) => (
        <View key={day} style={styles.day}>
          <Text style={styles.dayLabel} accessibilityRole="header">
            {day}
          </Text>
          {workouts.map((workout) => {
            const routed = workout.hasRoute && !noRoute.has(workout.id);
            const busy = reading === workout.id;
            const disabled = !routed || reading !== null;
            const line = routed ? maps.get(workout.id) : undefined;
            return (
              <Tap
                key={workout.id}
                style={[styles.row, !routed && styles.grey]}
                onPress={() => void pick(workout.id)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityState={{ disabled, busy }}
                testID={`health-workout-${workout.id}`}
              >
                <SportIcon
                  activity={workout.sport ?? undefined}
                  size={ICON}
                  tint={color.textMuted}
                />
                <View style={styles.words}>
                  <Text style={styles.title}>
                    {busy ? t("Loading…") : titleOf(workout)}
                  </Text>
                  <Text style={styles.detail}>{detailOf(workout)}</Text>
                  {!routed && (
                    <Text style={styles.detail}>{t("No route in Apple Health")}</Text>
                  )}
                </View>
                {line !== undefined && (
                  <View style={styles.map} testID={`health-map-${workout.id}`}>
                    <RunDrawing
                      route={null}
                      track={[...line]}
                      width={MAP_SIDE}
                      height={MAP_SIDE}
                    />
                  </View>
                )}
              </Tap>
            );
          })}
        </View>
      ))}
      <Text style={styles.help}>
        {t(
          "Missing a workout? In the Health app, allow MuW to read workouts and workout routes.",
        )}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: space.md,
  },
  day: {
    gap: space.sm,
  },
  dayLabel: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  // Not the colour alone: the line under it says why.
  grey: {
    opacity: 0.5,
  },
  words: {
    flex: 1,
    gap: 2,
  },
  map: {
    width: MAP_SIDE,
    height: MAP_SIDE,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: color.surfaceRaised,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  detail: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  help: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
});
