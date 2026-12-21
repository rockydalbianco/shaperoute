import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { useChoices } from "../stretch/stretchChoices";
import { StretchWeek } from "../stretch/StretchWeek";
import { useOpenedDay } from "../stretch/useOpenedDay";
import { startCategorySession } from "../stretchSport/StretchSessionHost";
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
import { YOGA_CLASSES_ON } from "./classes/classesOn";
import { YourClass } from "./classes/YourClass";
import { CoursePage } from "./CoursePage";
import {
  coursesInProgress,
  openDay,
  progressOf,
  useCourseProgress,
} from "./courseProgress";
import { type Course, daysOf } from "./courses";
import { courseName } from "./courseText";
import { PracticePage } from "./PracticePage";
import {
  composePractice,
  firstMinutes,
  GROUP_TINT,
  suggestedPractice,
} from "./practices";
import { practiceName, sessionLine } from "./practiceText";
import { lastSessionLine, useYogaWeek, YOGA } from "./useYogaWeek";

type Props = {
  /** The moment the page is asked for; now, unless a test says. */
  now?: Date;
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
};

/**
 * «Today», the first page of the Yoga mode (TASK-531 part B3, ADR-0426, the
 * sketch the user approved on 2026-12-02): this week from Monday, the
 * practice suggested for this time of the day with «Start», and the last
 * session. Signed out, the suggestion alone: the week and the last session
 * come from one's own activities. Over the suggestion, the course moved
 * last and not finished, «Your course», with its open day; a touch opens
 * its page (TASK-531 part C). With the live classes on, the nearest
 * class booked, «Your class» (TASK-548 part B, ADR-0432).
 */
export function YogaToday({ now, fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  const choices = useChoices();
  // The suggestion of the moment the page was opened: it does not change
  // under the finger at eleven o'clock sharp, only on coming back to the
  // app on another day (TASK-571 part B).
  const opened = useOpenedDay(now);
  const [open, setOpen] = useState<string | null>(null);
  const [course, setCourse] = useState<string | null>(null);
  const kept = useCourseProgress();
  const mine = coursesInProgress(kept)[0];
  const week = useYogaWeek(opened, fetchFn);
  const practice = suggestedPractice(opened);
  const routine = composePractice(
    practice,
    choices[practice.key]?.minutes ?? firstMinutes(practice),
  );
  const name = practiceName(practice.key) ?? "";
  const tint = color.stretch[GROUP_TINT[practice.group]];
  const last = week?.lastSession ?? null;
  return (
    <View style={[styles.page, underHeader]} testID="yoga-today">
      <ScrollView
        {...headerScroll}
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      >
        <View style={styles.names}>
          <Text style={styles.sport}>{t("Yoga")}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t("Today")}
          </Text>
        </View>
        {week !== null && (
          <StretchWeek
            week={week}
            today={(opened.getDay() + 6) % 7}
            tint={color.accent}
          />
        )}

        {YOGA_CLASSES_ON && <YourClass fetchFn={fetchFn} />}

        {mine !== undefined && (
          <Tap
            style={[styles.card, styles.course]}
            onPress={() => setCourse(mine.key)}
            accessibilityRole="button"
            accessibilityLabel={`${t("Your course")}: ${courseName(mine)}, ${courseDayLine(mine, kept)}`}
            testID="yoga-your-course"
          >
            <Text style={[styles.over, { color: color.stretch.body }]}>
              {t("Your course")}
            </Text>
            <Text style={styles.name}>{courseName(mine)}</Text>
            <Text style={styles.muted}>{courseDayLine(mine, kept)}</Text>
          </Tap>
        )}

        <View style={styles.card} testID="yoga-suggested">
          <Tap
            style={styles.words}
            onPress={() => setOpen(practice.key)}
            accessibilityRole="button"
            accessibilityLabel={`${t("Suggested")}: ${name}, ${sessionLine(practice, routine)}`}
            testID="yoga-suggested-see"
          >
            <Text style={[styles.over, { color: tint }]}>{t("Suggested")}</Text>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.muted}>{sessionLine(practice, routine)}</Text>
          </Tap>
          <Tap
            style={styles.start}
            onPress={() =>
              startCategorySession(
                practice.key,
                routine.choice.minutes,
                routine.exercises,
                YOGA,
              )
            }
            accessibilityRole="button"
            accessibilityLabel={`${t("Start")}, ${name}`}
            testID="yoga-suggested-start"
          >
            <Text style={styles.startText}>{t("Start")}</Text>
          </Tap>
        </View>

        {last !== null && (
          <View style={styles.last} testID="yoga-last">
            <Text style={styles.lastTitle} accessibilityRole="header">
              {t("Last session")}
            </Text>
            <View style={styles.lastRow}>
              <Text style={styles.lastLine}>{lastSessionLine(last, opened)}</Text>
            </View>
          </View>
        )}
      </ScrollView>
      {open !== null && (
        <PracticePage key={open} practiceKey={open} onClose={() => setOpen(null)} />
      )}
      {course !== null && (
        <CoursePage
          key={course}
          courseKey={course}
          activity={YOGA}
          onClose={() => setCourse(null)}
        />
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
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  // The course's words one under the other, the whole card one button.
  course: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: space.xs,
  },
  words: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    gap: space.xs,
  },
  over: {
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
  // Outlined in the brand's yellow, as in the sketch: the page's one action.
  start: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.accent,
  },
  startText: {
    color: color.accent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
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
