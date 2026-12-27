import { isOffered } from "../health/workoutRoutes";
import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { startedLabel } from "../activities/activityText";
import type { HealthRoutes, RouteWorkout } from "../health/workoutRoutes";
import { t } from "../i18n";
import { kmLabel } from "../navigation/freeRun";
import { profileOf } from "../sports";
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

/** "Run · COROS", "COROS": the sport when MuW has it, and the app that
 * wrote it. */
function titleOf(workout: RouteWorkout): string {
  const sport = workout.sport === null ? null : t(profileOf(workout.sport).name);
  return [sport, workout.sourceName].filter((part) => part !== null).join(" · ");
}

/** "Sat 6 Dec · 08:00 · 8.20 km". */
function detailOf(workout: RouteWorkout): string {
  const when = startedLabel(new Date(workout.startMs).toISOString());
  return workout.metres === null || workout.metres <= 0
    ? when
    : `${when} · ${kmLabel(workout.metres)}`;
}

/**
 * The list of «From Apple Health» (TASK-598 part A, ex TASK-312 D;
 * ADR-0464): the latest workouts other apps saved in Apple Health. The ones
 * with a route are picked with a tap; the ones without stay in the list, in
 * grey, with «No route in Apple Health» (the user's choice of 2026-11-23):
 * Garmin Connect saves its workouts there without one. Opening it asks
 * once for the permission to read workouts and routes.
 */
export function HealthWorkoutList({ routes, onPick, nowMs = Date.now }: Props) {
  const [listing, setListing] = useState<Listing>({ kind: "loading" });
  // The workout whose route is being read, and those found without one.
  const [reading, setReading] = useState<string | null>(null);
  const [noRoute, setNoRoute] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        await routes.ask();
        const workouts = await routes.workouts(nowMs());
        if (live) {
          setListing({
            kind: "listed",
            workouts: workouts.filter((workout) => isOffered(workout)),
          });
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

  async function pick(id: string) {
    setReading(id);
    try {
      const track = await routes.track(id);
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
          {ROUTES_ONLY
            ? t("No walk, run, ride or paddle from other apps in Apple Health.")
            : t("No workouts from other apps in Apple Health.")}
        </Text>
      )}
      {listing.workouts.map((workout) => {
        const routed = workout.hasRoute && !noRoute.has(workout.id);
        const busy = reading === workout.id;
        const disabled = !routed || reading !== null;
        return (
          <Tap
            key={workout.id}
            style={styles.row}
            onPress={() => void pick(workout.id)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ disabled, busy }}
            testID={`health-workout-${workout.id}`}
          >
            <Text style={[styles.title, !routed && styles.grey]}>
              {busy ? t("Loading…") : titleOf(workout)}
            </Text>
            <Text style={[styles.detail, !routed && styles.grey]}>
              {detailOf(workout)}
            </Text>
            {!routed && (
              <Text style={styles.detail}>{t("No route in Apple Health")}</Text>
            )}
          </Tap>
        );
      })}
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
    gap: space.sm,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    gap: 2,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  // On the workout's own words, not on the row: the line under them says why
  // it cannot be picked, and stays easy to read (TASK-675).
  grey: {
    opacity: 0.5,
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
