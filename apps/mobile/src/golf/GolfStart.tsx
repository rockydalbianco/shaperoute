import type { LatLon } from "@shaperoute/shared-types";
import type { GolfCourse, GolfHoleCount } from "@shaperoute/shared-types/src/golf";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { coursesFound, fetchGolfCourses } from "../api/golfCourses";
import { t } from "../i18n";
import { Chip } from "../match/MatchStart";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { HOLE_COUNT_LABELS } from "./golfText";

/**
 * Before the first stroke (TASK-552 part C4, ADR-0436, part 0 choice 8),
 * over the recording just started: 9 or 18 holes, and the course found in
 * OpenStreetMap near the player, or none. The courses are asked once, when
 * the recording has its first fix, with the point rounded
 * (api/golfCourses.ts); with no answer the round starts without a course
 * and the par is set by hand.
 */

/** The courses near `position`, asked once it is known; [] for none. */
export function useGolfCoursesNear(
  position: LatLon | null,
  fetchFn?: typeof fetch,
): GolfCourse[] | null {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [courses, setCourses] = useState<GolfCourse[] | null>(null);
  // Asked once, at the first fix: not again at every fix after it.
  const [point, setPoint] = useState<LatLon | null>(null);
  if (point === null && position !== null) {
    setPoint(position);
  }
  useEffect(() => {
    if (point === null) {
      return;
    }
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchGolfCourses(apiUrl, token, point, { fetchFn }).then((outcome) => {
      if (live) {
        setCourses(coursesFound(outcome));
      }
    });
    return () => {
      live = false;
    };
  }, [point, apiUrl, token, fetchFn]);
  // Signed out, nothing to ask: no course.
  return point !== null && (apiUrl === null || token === null) ? [] : courses;
}

type Props = {
  position: LatLon | null;
  onDone: (holesCount: GolfHoleCount, course: GolfCourse | null) => void;
  fetchFn?: typeof fetch;
};

export function GolfStart({ position, onDone, fetchFn }: Props) {
  const [holes, setHoles] = useState<GolfHoleCount>(18);
  const courses = useGolfCoursesNear(position, fetchFn);
  const [chosen, setChosen] = useState<string | null>(null);
  // The nearest course is chosen until the player says otherwise.
  const course =
    courses === null
      ? null
      : chosen === "none"
        ? null
        : (courses.find((one) => one.id === chosen) ?? courses[0] ?? null);
  return (
    <View style={styles.box} testID="golf-start">
      <View style={styles.chips}>
        {([9, 18] as const).map((count) => (
          <Chip
            key={count}
            label={t(HOLE_COUNT_LABELS[count])}
            on={holes === count}
            onPress={() => setHoles(count)}
          />
        ))}
      </View>
      {courses !== null && courses.length === 0 && (
        <Text style={styles.muted} testID="golf-no-course">
          {t("No course found nearby")}
        </Text>
      )}
      {courses !== null && courses.length > 0 && (
        <View style={styles.chips}>
          {courses.map((one) => (
            <Chip
              key={one.id}
              label={one.name ?? t("Golf")}
              on={course?.id === one.id}
              onPress={() => setChosen(one.id)}
            />
          ))}
        </View>
      )}
      <Pressable
        style={styles.done}
        accessibilityRole="button"
        onPress={() => onDone(holes, course)}
      >
        <Text style={styles.doneText}>{t("Done")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  done: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  doneText: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
