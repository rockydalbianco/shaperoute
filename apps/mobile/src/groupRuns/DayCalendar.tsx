import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { monthOf, WEEKDAYS } from "../activities/calendarText";
import { shiftMonth } from "../api/gymLeaderboard";
import { monthGrid } from "../gym/GymCalendar";
import { calendarDayLabel } from "../activities/calendarDay";
import { monthLabel } from "../gym/Leaderboard";
import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { dayOpen, earliestStart, lastStart, sameDay } from "./dayTime";

type Props = {
  /** The start chosen: its day is marked. */
  at: Date;
  now: Date;
  /** A day open, at midnight on the phone's clock. */
  onPick: (day: Date) => void;
  testID?: string;
};

/**
 * The month calendar of a group run's day (TASK-537, the user's choice U4):
 * made here, as the calendars of the gym and of the outings, no new
 * dependency. A grid from Monday, «‹ ›» for the months between the first
 * start and the last, the days a run may not start dimmed and closed; the
 * time stays on its −/+.
 */
export function DayCalendar({ at, now, onPick, testID = "day-calendar" }: Props) {
  const [month, setMonth] = useState(() => monthOf(at));
  const first = monthOf(earliestStart(now));
  const last = monthOf(lastStart(now));
  const before = shiftMonth(month, -1);
  const after = shiftMonth(month, 1);
  const hasBefore = before >= first;
  const hasAfter = after <= last;
  const today = new Date(now);
  const [year, number] = month.split("-").map(Number);

  return (
    <View style={styles.box} testID={testID}>
      <View style={styles.months}>
        <Tap
          style={[styles.arrow, !hasBefore && styles.hidden]}
          onPress={() => setMonth(before)}
          disabled={!hasBefore}
          accessibilityRole="button"
          accessibilityLabel={monthLabel(before)}
          accessibilityState={{ disabled: !hasBefore }}
          accessibilityElementsHidden={!hasBefore}
          importantForAccessibility={hasBefore ? "auto" : "no-hide-descendants"}
          testID={`${testID}-before`}
        >
          <Text style={styles.arrowText}>‹</Text>
        </Tap>
        <Text style={styles.month} accessibilityRole="header">
          {monthLabel(month)}
        </Text>
        <Tap
          style={[styles.arrow, !hasAfter && styles.hidden]}
          onPress={() => setMonth(after)}
          disabled={!hasAfter}
          accessibilityRole="button"
          accessibilityLabel={monthLabel(after)}
          accessibilityState={{ disabled: !hasAfter }}
          accessibilityElementsHidden={!hasAfter}
          importantForAccessibility={hasAfter ? "auto" : "no-hide-descendants"}
          testID={`${testID}-after`}
        >
          <Text style={styles.arrowText}>›</Text>
        </Tap>
      </View>
      <View style={styles.week}>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={styles.weekday} importantForAccessibility="no">
            {t(day)}
          </Text>
        ))}
      </View>
      {monthGrid(month).map((row, index) => (
        <View key={index} style={styles.week}>
          {row.map((day, cell) => {
            if (day === null) {
              return <View key={`empty-${cell}`} style={styles.cell} />;
            }
            const date = new Date(year, number - 1, day);
            const open = dayOpen(date, now);
            const chosen = sameDay(date, at);
            return (
              <Tap
                key={day}
                style={[
                  styles.cell,
                  sameDay(date, today) && styles.today,
                  chosen && styles.chosen,
                ]}
                onPress={() => onPick(date)}
                disabled={!open}
                accessibilityRole="button"
                accessibilityLabel={calendarDayLabel(day, month)}
                accessibilityState={{ selected: chosen, disabled: !open }}
                testID={`${testID}-day-${day}`}
              >
                <Text
                  style={[
                    styles.dayText,
                    !open && styles.closedText,
                    chosen && styles.chosenText,
                  ]}
                >
                  {day}
                </Text>
              </Tap>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// As the calendar of the gym (GymCalendar.tsx).
const styles = StyleSheet.create({
  box: {
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  months: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  arrow: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowText: {
    color: color.text,
    fontSize: fontSize.title,
  },
  hidden: {
    opacity: 0,
  },
  month: {
    flex: 1,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  week: {
    flexDirection: "row",
    gap: space.xs,
  },
  weekday: {
    flex: 1,
    textAlign: "center",
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  cell: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  today: {
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  chosen: {
    backgroundColor: color.text,
  },
  dayText: {
    color: color.text,
    fontSize: fontSize.body,
    fontVariant: ["tabular-nums"],
  },
  closedText: {
    color: color.textFaint,
  },
  chosenText: {
    color: color.background,
  },
});
