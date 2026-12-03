import type { StretchSessionActivity } from "@shaperoute/shared-types";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { exerciseByKey } from "../stretch/allExercises";
import { PoseFigure } from "../stretch/CategoryTile";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
  tracking,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { CoursePage } from "./CoursePage";
import {
  coursesInProgress,
  openDay,
  progressOf,
  useCourseProgress,
} from "./courseProgress";
import { type Course, COURSES, daysOf } from "./courses";
import { courseLine, courseName } from "./courseText";

/** How tall the figure of a course's row is, in points. */
const FIGURE = 44;

type Props = {
  /** The courses listed: all nine on «Practice»; the four of stretching on
   * the stretching home. */
  courses?: readonly Course[];
  /** What their sessions are saved as (`CoursePage`). */
  activity?: StretchSessionActivity;
};

function Figure({ course }: { course: Course }) {
  const face = exerciseByKey(course.face);
  return (
    <View style={styles.stage}>
      {face !== undefined && <PoseFigure exercise={face} height={FIGURE} />}
    </View>
  );
}

/**
 * «Courses» (TASK-531 part C, ADR-0426, the sketch the user approved on
 * 2026-12-02): first the courses begun and not finished, «In progress», the
 * one moved last first, each with its open day and how far it has gone; then
 * «All courses», each with its days and minutes. «Sun salutation» says
 * «Soon» and opens nothing until the flows (part D). A touch opens the
 * course's page over the page.
 *
 * A part of a page, not a page: «Practice» puts it under its selector, and
 * the stretching home its four courses.
 */
export function CoursesPage({ courses = COURSES, activity }: Props) {
  const kept = useCourseProgress();
  const [open, setOpen] = useState<string | null>(null);
  const begun = coursesInProgress(kept).filter((course) => courses.includes(course));
  const tint = color.stretch.body;
  return (
    <View style={styles.part} testID="yoga-courses">
      {begun.length > 0 && (
        <View style={styles.group} testID="yoga-courses-begun">
          <Text style={styles.groupName} accessibilityRole="header">
            {t("In progress")}
          </Text>
          {begun.map((course) => {
            const progress = progressOf(course, kept);
            const days = daysOf(course);
            const line = t("Day {day} of {days}", {
              day: openDay(course, progress) ?? days,
              days,
            });
            return (
              <Tap
                key={course.key}
                style={styles.card}
                onPress={() => setOpen(course.key)}
                accessibilityRole="button"
                accessibilityLabel={`${courseName(course)}, ${line}`}
                testID={`yoga-course-begun-${course.key}`}
              >
                <Figure course={course} />
                <View style={styles.words}>
                  <Text style={styles.name}>{courseName(course)}</Text>
                  <Text style={[styles.line, { color: tint }]}>{line}</Text>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: tint,
                          width: `${(100 * progress.done) / days}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              </Tap>
            );
          })}
        </View>
      )}

      <View style={styles.group} testID="yoga-courses-all">
        <View style={styles.groupTitle}>
          <Text style={styles.groupName} accessibilityRole="header">
            {t("All courses")}
          </Text>
          <Text style={styles.groupHint}>{courses.length}</Text>
        </View>
        {courses.map((course) =>
          course.soon ? (
            <View
              key={course.key}
              style={[styles.card, styles.soon]}
              accessible
              accessibilityLabel={`${courseName(course)}, ${courseLine(course)}, ${t("Soon")}`}
              testID={`yoga-course-${course.key}`}
            >
              <Figure course={course} />
              <View style={styles.words}>
                <Text style={styles.name}>{courseName(course)}</Text>
                <Text style={styles.line}>{courseLine(course)}</Text>
              </View>
              <Text style={styles.soonText}>{t("Soon")}</Text>
            </View>
          ) : (
            <Tap
              key={course.key}
              style={styles.card}
              onPress={() => setOpen(course.key)}
              accessibilityRole="button"
              accessibilityLabel={`${courseName(course)}, ${courseLine(course)}`}
              testID={`yoga-course-${course.key}`}
            >
              <Figure course={course} />
              <View style={styles.words}>
                <Text style={styles.name}>{courseName(course)}</Text>
                <Text style={styles.line}>{courseLine(course)}</Text>
              </View>
            </Tap>
          ),
        )}
      </View>
      {open !== null && (
        <CoursePage
          key={open}
          courseKey={open}
          activity={activity}
          onClose={() => setOpen(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  part: {
    gap: space.xl,
  },
  group: {
    gap: space.sm,
  },
  groupTitle: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.sm,
  },
  groupName: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.heading,
  },
  groupHint: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  card: {
    minHeight: MIN_TAP_SIZE + space.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  soon: {
    opacity: 0.7,
  },
  stage: {
    width: FIGURE + space.md,
    height: FIGURE + space.xs,
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  words: {
    flex: 1,
    gap: space.xs / 2,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  line: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  track: {
    height: 4,
    marginTop: space.xs,
    borderRadius: radius.pill,
    backgroundColor: color.border,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.pill,
  },
  soonText: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
});
