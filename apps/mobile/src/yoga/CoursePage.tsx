import type { StretchSessionActivity } from "@shaperoute/shared-types";
import { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { ExercisePage } from "../stretch/ExercisePage";
import type { Exercise } from "../stretch/exercises";
import { startCategorySession } from "../stretchSport/StretchSessionHost";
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
import {
  finished,
  openDay,
  progressOf,
  startAgain,
  useCourseProgress,
} from "./courseProgress";
import { composeDay, courseByKey, dayKey, daysOf } from "./courses";
import {
  BACK_COURSES,
  courseAbout,
  courseFacts,
  courseName,
  dayTitle,
} from "./courseText";

type Props = {
  /** The course opened, by its key. */
  courseKey: string;
  /** What its sessions are saved as: yoga from the Yoga mode; nothing, so
   * stretching as always, from the stretching home. */
  activity?: StretchSessionActivity;
  onClose: () => void;
};

/** How wide a day's circle is, in points. */
const DAY = 36;

type DayState = "done" | "open" | "closed";

/**
 * A yoga course's page (TASK-531 part C, ADR-0426, the sketch the user
 * approved on 2026-12-02): its name, days and minutes, what it is; how far
 * it has gone, with «A missed day resets nothing»; a circle for each day,
 * done, open or not open yet; and the day chosen, pose by pose, with «Start
 * day N». The open day is chosen first. A day done can be chosen and done
 * again, which changes nothing; a day not open yet cannot. A finished course
 * says so and starts again from day one.
 *
 * «Start» opens the stretching screen on that day's session, saved under the
 * day's routine (`course_toes_d07`); the day is done when that session keeps
 * a pose held to its end (`courseProgress.ts`). A row opens that pose's page.
 */
export function CoursePage({ courseKey, activity, onClose }: Props) {
  const course = courseByKey(courseKey);
  const kept = useCourseProgress();
  const [asked, setAsked] = useState<number | null>(null);
  const [shown, setShown] = useState<Exercise | null>(null);
  if (course === undefined || course.soon) {
    return null;
  }
  const days = daysOf(course);
  const progress = progressOf(course, kept);
  const open = openDay(course, progress);
  const over = finished(course, progress);
  const stateOf = (day: number): DayState =>
    day <= progress.done ? "done" : day === open ? "open" : "closed";
  // The day chosen: the one asked, while it may be; else the open one; else,
  // once finished, the last.
  const day = asked !== null && stateOf(asked) !== "closed" ? asked : (open ?? days);
  const session = composeDay(course, day);
  const tint = color.stretch.body;
  const name = courseName(course);
  const start = () => {
    startCategorySession(
      dayKey(course, day),
      session.choice.minutes,
      session.exercises,
      activity,
    );
    onClose();
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.page} testID="yoga-course-page">
        <View style={styles.bar}>
          <Tap
            style={styles.close}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("Close")}
            testID="yoga-course-close"
          >
            <Text style={styles.closeText}>✕</Text>
          </Tap>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.names}>
            <Text style={[styles.eyebrow, { color: tint }]}>{t("Course")}</Text>
            <Text style={styles.title} accessibilityRole="header">
              {name}
            </Text>
            <Text style={styles.facts}>{courseFacts(course)}</Text>
          </View>
          <Text style={styles.about}>{courseAbout(course)}</Text>
          {BACK_COURSES.includes(course.key) && (
            <Text style={styles.care}>
              {t("This is not medical advice. If your back hurts, see a doctor.")}
            </Text>
          )}

          <View style={styles.box} testID="yoga-course-progress">
            <Text style={styles.boxTitle}>
              {t("{done} of {days} days", { done: progress.done, days })}
            </Text>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { backgroundColor: tint, width: `${(100 * progress.done) / days}%` },
                ]}
              />
            </View>
            <Text style={styles.boxHint}>{t("A missed day resets nothing")}</Text>
          </View>

          {over && (
            <View style={styles.box} testID="yoga-course-done">
              <Text style={styles.boxTitle}>{t("Course done")}</Text>
              <Tap
                style={styles.again}
                onPress={() => {
                  startAgain(course);
                  setAsked(null);
                }}
                accessibilityRole="button"
                testID="yoga-course-again"
              >
                <Text style={styles.againText}>{t("Start again")}</Text>
              </Tap>
            </View>
          )}

          <View style={styles.days} testID="yoga-course-days">
            {Array.from({ length: days }, (_, i) => {
              const one = i + 1;
              const state = stateOf(one);
              const chosen = one === day;
              const label = [
                t("Day {day}", { day: one }),
                state === "done"
                  ? t("Done")
                  : state === "open"
                    ? t("Today")
                    : t("Opens after the day before"),
              ].join(", ");
              return (
                <Tap
                  key={one}
                  style={[
                    styles.day,
                    state === "done" && { backgroundColor: tint, borderColor: tint },
                    state === "open" && { borderColor: tint },
                    chosen && styles.dayChosen,
                  ]}
                  onPress={() => setAsked(one)}
                  disabled={state === "closed"}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{
                    disabled: state === "closed",
                    selected: chosen,
                  }}
                  testID={`yoga-course-day-${one}`}
                >
                  <Text
                    style={[
                      styles.dayText,
                      state === "done" && styles.dayTextDone,
                      state === "open" && { color: tint },
                    ]}
                  >
                    {one}
                  </Text>
                </Tap>
              );
            })}
          </View>
          {open !== null && open < days && (
            <Text style={styles.care}>{t("Opens after the day before")}</Text>
          )}

          <View style={styles.dayHead}>
            <Text
              style={styles.dayTitle}
              accessibilityRole="header"
              testID="yoga-course-day-title"
            >
              {dayTitle(course, day)}
            </Text>
            <Text style={styles.dayMinutes}>
              {t("{minutes} min", { minutes: session.choice.minutes })}
            </Text>
          </View>
          <View style={styles.list}>
            {session.exercises.map((exercise, i) => (
              <Tap
                key={`${exercise.key}-${i}`}
                style={styles.row}
                onPress={() => setShown(exercise)}
                accessibilityRole="button"
                accessibilityLabel={`${i + 1}. ${t(exercise.name)}`}
                testID={`yoga-course-row-${i}`}
              >
                <View style={styles.rail}>
                  <View style={[styles.number, { borderColor: tint }]}>
                    <Text style={[styles.numberText, { color: tint }]}>{i + 1}</Text>
                  </View>
                  {i < session.exercises.length - 1 && <View style={styles.line} />}
                </View>
                <View style={styles.rowWords}>
                  <Text style={styles.rowName}>{t(exercise.name)}</Text>
                  <Text style={styles.rowTime}>
                    {exercise.sides
                      ? t("{seconds} s each side", { seconds: exercise.seconds })
                      : t("{seconds} s", { seconds: exercise.seconds })}
                  </Text>
                </View>
              </Tap>
            ))}
          </View>
          <Text style={styles.stop}>{t("Stop if it hurts.")}</Text>
        </ScrollView>
        <View style={styles.foot}>
          <Tap
            style={styles.start}
            onPress={start}
            accessibilityRole="button"
            accessibilityLabel={`${t("Start day {day}", { day })}, ${name}`}
            testID="yoga-course-start"
          >
            <Text style={styles.startText}>{t("Start day {day}", { day })}</Text>
          </Tap>
        </View>
        {shown !== null && (
          <ExercisePage exercise={shown} tint={tint} onClose={() => setShown(null)} />
        )}
      </View>
    </Modal>
  );
}

const NUMBER = 28;

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    paddingTop: space.xxl * 1.5,
    paddingHorizontal: space.lg,
    alignItems: "flex-end",
  },
  close: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  closeText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.xl,
  },
  names: {
    gap: space.xs / 2,
  },
  eyebrow: {
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: tracking.label,
    textTransform: "uppercase",
  },
  title: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.title,
  },
  facts: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  about: {
    color: color.text,
    fontSize: fontSize.body,
  },
  care: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  box: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  boxTitle: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  boxHint: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  track: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: color.border,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.pill,
  },
  again: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  againText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  days: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  // The circle is drawn inside a tap area as tall as the rules ask.
  day: {
    width: Math.max(DAY, MIN_TAP_SIZE),
    height: Math.max(DAY, MIN_TAP_SIZE),
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: color.border,
  },
  dayChosen: {
    borderColor: color.text,
  },
  dayText: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
  dayTextDone: {
    color: color.onAccent,
  },
  dayHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.sm,
    marginTop: space.sm,
  },
  dayTitle: {
    flexShrink: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.heading,
  },
  dayMinutes: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  list: {
    marginTop: space.xs,
  },
  row: {
    flexDirection: "row",
    gap: space.md,
    minHeight: NUMBER + space.lg,
  },
  rail: {
    width: NUMBER,
    alignItems: "center",
  },
  number: {
    width: NUMBER,
    height: NUMBER,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 2,
    backgroundColor: color.background,
  },
  numberText: {
    fontSize: fontSize.detail,
    fontWeight: fontWeight.bold,
  },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: color.border,
  },
  rowWords: {
    flex: 1,
    gap: space.xs / 2,
    paddingBottom: space.md,
  },
  rowName: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  rowTime: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  stop: {
    color: color.textFaint,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  foot: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xxl,
    backgroundColor: color.background,
  },
  start: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  startText: {
    color: color.onAccent,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
});
