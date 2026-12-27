import { useCallback, useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBody } from "../body/useBody";
import { t } from "../i18n";
import { useLiveShareNumbers } from "../liveShare/useLiveShareNumbers";
import { clockLabel } from "../navigation/freeRun";
import { useRunAwake } from "../navigation/useRunAwake";
import { SportIcon } from "../sportSigns/SportIcon";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { gymLiveStats } from "./gymLive";
import { useRestAlert } from "./restAlert";
import { restClock, restLeftMs, restOver } from "./restTimer";
import { useNow } from "./useNow";
import { useWorkout } from "./useWorkout";
import {
  restoreWorkout,
  useWorkoutMinimized,
  workoutGoesOn,
} from "./useWorkoutMinimized";
import {
  activeMs,
  isPaused,
  nextSetNumber,
  stillAsking,
  waitingForFirst,
  type Workout,
} from "./workout";
import { entryName, nextLabel } from "./WorkoutScreen";

/**
 * The bar of a workout made small (TASK-633, ADR-0479), over every page of
 * the app under the safe area, short of the two buttons at the top right:
 * the exercise under way with its set, the time (through a rest, «Rest» and
 * its countdown) and «Paused». A touch brings the
 * workout back. What the workout's screen did while it lasted goes on from
 * here: the rest's alert, the screen kept on through a rest, the numbers of
 * the live link. When an answer is needed (a rest over, «Still training?»)
 * the workout comes back by itself; its end does too (`isMinimized`).
 * `nowMs` is for the tests.
 */
export function WorkoutBar({ nowMs }: { nowMs?: number } = {}) {
  const { workout } = useWorkout();
  const small = useWorkoutMinimized(workout);
  if (workout === null || !small) {
    return null;
  }
  return <Bar workout={workout} fixed={nowMs} />;
}

function Bar({ workout, fixed }: { workout: Workout; fixed?: number }) {
  const insets = useSafeAreaInsets();
  const body = useBody();
  const nowMs = useNow(true, fixed);
  const paused = isPaused(workout);
  const rest =
    workout.rest !== null && !restOver(workout.rest, nowMs) ? workout.rest : null;
  useRestAlert(rest, nextLabel(workout));
  useRunAwake(rest !== null);
  const liveNumbers = useCallback(
    (atMs: number) => gymLiveStats(workout, atMs, body, entryName, null),
    [workout, body],
  );
  useLiveShareNumbers("gym", liveNumbers, paused, workoutGoesOn);

  // An answer is needed: the workout comes back by itself.
  const resting = rest !== null;
  const asking = stillAsking(workout, nowMs);
  const rested = useRef(resting);
  useEffect(() => {
    if ((rested.current && !resting) || asking) {
      restoreWorkout();
    }
    rested.current = resting;
  }, [resting, asking]);

  const current = workout.current;
  const time =
    rest !== null
      ? restClock(restLeftMs(rest, nowMs))
      : clockLabel(waitingForFirst(workout) ? 0 : activeMs(workout, nowMs));
  return (
    <View
      style={[styles.place, { top: insets.top + space.xs }]}
      pointerEvents="box-none"
    >
      <Pressable
        style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
        onPress={restoreWorkout}
        accessibilityRole="button"
        accessibilityLabel={t("Back to workout")}
        testID="gym-workout-bar"
      >
        <SportIcon activity="gym" size={fontSize.small} tint={color.onAccent} />
        <Text
          style={[styles.words, styles.what]}
          numberOfLines={1}
          testID="gym-bar-what"
        >
          {current === null
            ? t("Gym")
            : `${entryName(current)} · ${t("Set {n}", {
                n: String(nextSetNumber(workout)),
              })}`}
        </Text>
        {paused && (
          <Text style={styles.words} testID="gym-bar-paused">
            {t("Paused")}
          </Text>
        )}
        {rest !== null && (
          <Text style={styles.words} testID="gym-bar-resting">
            {t("Rest")}
          </Text>
        )}
        <Text
          style={[styles.words, styles.time]}
          accessibilityRole="timer"
          testID={rest !== null ? "gym-bar-rest" : "gym-bar-clock"}
        >
          {time}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // Short of the page's two buttons at the top right («Messages» and the
  // sport): they stay in reach while the workout is small.
  place: {
    position: "absolute",
    left: space.md,
    right: space.lg + 2 * MIN_TAP_SIZE + space.sm,
    alignItems: "center",
  },
  bar: {
    alignSelf: "stretch",
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  pressed: {
    opacity: 0.85,
  },
  words: {
    color: color.onAccent,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  what: {
    flex: 1,
  },
  time: {
    fontVariant: ["tabular-nums"],
  },
});
