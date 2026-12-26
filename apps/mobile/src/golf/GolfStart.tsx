import type { GolfHoleCount } from "@shaperoute/shared-types/src/golf";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { Chip } from "../match/MatchStart";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import type { GolfSearch, GolfStartDone } from "./golfCourseSearch";
import { HOLE_COUNT_LABELS } from "./golfText";
import { isNineHoles } from "./greenDistance";

/**
 * Before the first stroke (TASK-552 part C4, ADR-0436, part 0 choice 8),
 * over the recording just started: 9 or 18 holes, and the course found in
 * OpenStreetMap near the player (golfCourseSearch.ts), or none. While it is
 * searched the sheet says so, and an answer that did not come is not «No
 * course found nearby» (part C11). The round may start all the same: the
 * course is taken when the answer comes, or the par is set by hand. On a
 * course of nine holes 9 is chosen, until the player says otherwise.
 */

type Props = {
  search: GolfSearch;
  onDone: GolfStartDone;
};

export function GolfStart({ search, onDone }: Props) {
  const [byHand, setByHand] = useState<GolfHoleCount | null>(null);
  const { state, courses, retry } = search;
  const [chosen, setChosen] = useState<string | null>(null);
  // The nearest course is chosen until the player says otherwise.
  const course = courses.find((one) => one.id === chosen) ?? courses[0] ?? null;
  const holes = byHand ?? (isNineHoles(course) ? 9 : 18);
  return (
    <View style={styles.box} testID="golf-start">
      <View style={styles.chips}>
        {([9, 18] as const).map((count) => (
          <Chip
            key={count}
            label={t(HOLE_COUNT_LABELS[count])}
            on={holes === count}
            onPress={() => setByHand(count)}
          />
        ))}
      </View>
      {state === "searching" && (
        <Text style={styles.muted} testID="golf-searching">
          {t("Searching…")}
        </Text>
      )}
      {state === "failed" && (
        <View style={styles.failed} testID="golf-search-failed">
          <Text style={styles.muted}>{t("The search did not answer. Try again.")}</Text>
          <Chip label={t("Try again")} on={false} onPress={retry} />
        </View>
      )}
      {state === "done" && courses.length === 0 && (
        <Text style={styles.muted} testID="golf-no-course">
          {t("No course found nearby")}
        </Text>
      )}
      {courses.length > 0 && (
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
        onPress={() => onDone(holes, course, byHand !== null)}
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
  // One under the other: side by side, a long language in large text left
  // the sentence a column a few letters wide.
  failed: {
    alignItems: "flex-start",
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
