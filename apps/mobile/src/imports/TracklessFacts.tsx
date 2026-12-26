import type { RunActivity } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { startedLabel } from "../activities/activityText";
import { t } from "../i18n";
import { kmLabel } from "../navigation/freeRun";
import { durationText } from "../route/runTime";
import { SportIcon } from "../sportSigns/SportIcon";
import { POOL_ICON } from "../sportSigns/sportIcons";
import { profileOf } from "../sports";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";

/** The side of the sport's sign. */
const SIGN = 28;

/** What the tile says of a workout of Apple Health with no route. */
export type TracklessWorkout = {
  /** The sport it is added as. */
  sport: RunActivity;
  /** The app or the watch that wrote it, as Health names it; null for
   * none. */
  sourceName: string | null;
  startMs: number;
  endMs: number;
  /** Its distance in metres; null for none. */
  metres: number | null;
  /** Its active energy in kilocalories; null for none. */
  kcal: number | null;
};

/** "Gym · Apple Watch", "Gym". */
export function tracklessTitle(workout: TracklessWorkout): string {
  const sport = t(profileOf(workout.sport).name);
  return workout.sourceName === null ? sport : `${sport} · ${workout.sourceName}`;
}

/** "45 min", "45 min · 1.20 km", "45 min · 1.20 km · 310 kcal": the time
 * always, the distance and the calories only when Health has them. */
export function tracklessFigures(workout: TracklessWorkout): string {
  const seconds = Math.max(0, Math.round((workout.endMs - workout.startMs) / 1000));
  const parts = [durationText(seconds)];
  if (workout.metres !== null && workout.metres > 0) {
    parts.push(kmLabel(workout.metres));
  }
  if (workout.kcal !== null && workout.kcal > 0) {
    parts.push(`${Math.round(workout.kcal)} kcal`);
  }
  return parts.join(" · ");
}

/**
 * The tile over the form of a workout of Apple Health with no route
 * (TASK-672, the user's choice 2 of 2026-12-22), where a file has the
 * drawing of its track: the sport's sign and name with the app that wrote
 * it, the day and the hour it began, how long it lasted, and its distance
 * and calories when Health has them. Nothing of it can be changed here.
 */
export function TracklessFacts({ workout }: { workout: TracklessWorkout }) {
  return (
    <View style={styles.tile} testID="trackless-facts">
      <SportIcon
        activity={workout.sport}
        source={workout.sport === "swimming" ? POOL_ICON : undefined}
        size={SIGN}
      />
      <View style={styles.lines}>
        <Text style={styles.title}>{tracklessTitle(workout)}</Text>
        <Text style={styles.detail}>
          {startedLabel(new Date(workout.startMs).toISOString())}
        </Text>
        <Text style={styles.detail}>{tracklessFigures(workout)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  lines: {
    flex: 1,
    gap: 2,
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
});
