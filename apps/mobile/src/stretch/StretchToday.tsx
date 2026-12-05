import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
  tracking,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { CoursePage } from "../yoga/CoursePage";
import {
  coursesInProgress,
  openDay,
  progressOf,
  useCourseProgress,
} from "../yoga/courseProgress";
import { type Course, daysOf } from "../yoga/courses";
import { courseName } from "../yoga/courseText";
import { lastSessionLine } from "../yoga/useYogaWeek";
import { StretchHome } from "./StretchHome";

type Props = {
  /** The moment the page is asked for; now, unless a test says. */
  now?: Date;
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
};

/**
 * «Today», the first page of the Stretching mode (TASK-526 part B,
 * ADR-0421; the user's choices of 2026-11-29 and 2026-12-05): this week
 * from Monday, the routine for this moment with «Start», «My routines»
 * and the last session — the first half of the stretching home. Over the
 * routine, the stretching course moved last and not finished, «Your
 * course», with its open day; a touch opens its page. Signed out, the
 * routine and «My routines» alone: the week and the last session come
 * from one's own activities.
 */
export function StretchToday({ now, fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  // The routine of the moment the page was opened: it does not change
  // under the finger at ten o'clock sharp.
  const [opened] = useState(() => now ?? new Date());
  const [course, setCourse] = useState<string | null>(null);
  const kept = useCourseProgress();
  // Only the four courses that are stretching too (TASK-531 part C).
  const mine = coursesInProgress(kept).find((one) => one.alsoStretching);
  return (
    <View style={[styles.page, underHeader]} testID="stretch-today-page">
      <ScrollView
        {...headerScroll}
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      >
        <View style={styles.names}>
          <Text style={styles.sport}>{t("Stretching")}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t("Today")}
          </Text>
        </View>
        <StretchHome
          part="today"
          now={opened}
          fetchFn={fetchFn}
          over={
            mine !== undefined && (
              <Tap
                style={styles.card}
                onPress={() => setCourse(mine.key)}
                accessibilityRole="button"
                accessibilityLabel={`${t("Your course")}: ${courseName(mine)}, ${courseDayLine(mine, kept)}`}
                testID="stretch-your-course"
              >
                <Text style={styles.over}>{t("Your course")}</Text>
                <Text style={styles.name}>{courseName(mine)}</Text>
                <Text style={styles.muted}>{courseDayLine(mine, kept)}</Text>
              </Tap>
            )
          }
          under={(week) => {
            const last = week?.lastSession ?? null;
            return (
              last !== null && (
                <View style={styles.last} testID="stretch-last">
                  <Text style={styles.lastTitle} accessibilityRole="header">
                    {t("Last session")}
                  </Text>
                  <View style={styles.lastRow}>
                    <Text style={styles.lastLine}>{lastSessionLine(last, opened)}</Text>
                  </View>
                </View>
              )
            );
          }}
        />
      </ScrollView>
      {course !== null && (
        <CoursePage key={course} courseKey={course} onClose={() => setCourse(null)} />
      )}
    </View>
  );
}

/** «Day 4 of 14»: the open day of a course in progress. */
function courseDayLine(course: Course, kept: Parameters<typeof progressOf>[1]): string {
  const days = daysOf(course);
  return t("Day {day} of {days}", {
    day: openDay(course, progressOf(course, kept)) ?? days,
    days,
  });
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  content: {
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  names: {
    gap: space.xs / 2,
  },
  sport: {
    color: color.textMuted,
    fontSize: fontSize.small,
    letterSpacing: tracking.label / 3,
    textTransform: "uppercase",
  },
  title: {
    ...font.title,
    color: color.text,
  },
  // The course's words one under the other, the whole card one button.
  card: {
    gap: space.xs,
    minHeight: MIN_TAP_SIZE,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  over: {
    color: color.stretch.body,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.label / 2,
    textTransform: "uppercase",
  },
  name: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  last: {
    gap: space.sm,
  },
  lastTitle: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    paddingHorizontal: space.xs,
  },
  lastRow: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  lastLine: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
