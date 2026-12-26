import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { startedLabel } from "../activities/activityText";
import { tracklessKey } from "../health/tracklessWorkouts";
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
import { pickOf, tracklessReason } from "./healthTrackless";
import { tracklessReasonText } from "./tracklessReasonText";

/** The workouts with no route, addable (TASK-672 part A2). */
export type TracklessRows = {
  /** Whether the activity of this key is among those the phone knows. */
  added: (key: string) => boolean;
  /** Whether it is the account's already, asked by its key alone. */
  alreadyKept: (key: string) => Promise<boolean>;
  /** The workout picked, to its form. */
  onPick: (workout: RouteWorkout) => void;
};

type Props = {
  routes: HealthRoutes;
  /** The route of the workout picked, as the points of a file. */
  onPick: (track: FileTrack) => void;
  /** With it, a workout with no route that MuW can add is picked too
   * (TASK-672 part A2); without, the list is as it always was. */
  trackless?: TracklessRows;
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
export function HealthWorkoutList({
  routes,
  onPick,
  trackless,
  nowMs = Date.now,
}: Props) {
  const [listing, setListing] = useState<Listing>({ kind: "loading" });
  // The workout whose route is being read, and those found without one.
  const [reading, setReading] = useState<string | null>(null);
  const [noRoute, setNoRoute] = useState<ReadonlySet<string>>(new Set());
  // Those the API said are the account's already (TASK-672 part A2).
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [now] = useState(nowMs);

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

  /** A workout with no route, to its form; one added already says so. */
  async function pickTrackless(workout: RouteWorkout, key: string) {
    if (trackless === undefined) {
      return;
    }
    setReading(workout.id);
    try {
      if (await trackless.alreadyKept(key)) {
        setKept((before) => new Set(before).add(workout.id));
        return;
      }
      trackless.onPick(workout);
    } catch {
      trackless.onPick(workout);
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
      {listing.workouts.map((workout) => {
        const routed = workout.hasRoute && !noRoute.has(workout.id);
        const busy = reading === workout.id;
        // The same workout is always the same activity (the user's choice
        // 5): one added without its route stays «Already added» when Health
        // gets a route for it later.
        const key = trackless === undefined ? null : tracklessKey(workout.id);
        const added =
          trackless !== undefined &&
          key !== null &&
          (kept.has(workout.id) || trackless.added(key));
        const reason =
          trackless === undefined || routed
            ? null
            : tracklessReason(pickOf(workout), now);
        const addable = trackless !== undefined && !routed && !added && reason === null;
        const grey = added || (!routed && !addable);
        const disabled = grey || reading !== null;
        return (
          <Tap
            key={workout.id}
            style={styles.row}
            onPress={() =>
              void (addable && key !== null
                ? pickTrackless(workout, key)
                : pick(workout.id))
            }
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ disabled, busy }}
            testID={`health-workout-${workout.id}`}
          >
            <Text style={[styles.title, grey && styles.grey]}>
              {busy ? t("Loading…") : titleOf(workout)}
            </Text>
            <Text style={[styles.detail, grey && styles.grey]}>
              {detailOf(workout)}
            </Text>
            {added ? (
              <Text style={styles.detail}>{t("Already added")}</Text>
            ) : (
              grey && (
                <Text style={styles.detail}>
                  {reason === null
                    ? t("No route in Apple Health")
                    : tracklessReasonText(reason)}
                </Text>
              )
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
