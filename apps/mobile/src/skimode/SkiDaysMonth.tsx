import type { SkiSeasonDay } from "@shaperoute/shared-types";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { WEEKDAYS } from "../activities/calendarText";
import { shiftMonth } from "../api/gymLeaderboard";
import { localDay } from "../api/skiSeasonDays";
import { monthGrid } from "../gym/GymCalendar";
import { monthLabel } from "../gym/Leaderboard";
import { t } from "../i18n";
import { color, font, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { dayTitle } from "./SkiDayRow";

/** The month (YYYY-MM) of the latest day, or of `today`. */
export function startMonth(days: readonly SkiSeasonDay[], today: Date): string {
  const latest = days[0]?.started_at;
  return (
    latest === undefined ? localDay(today.toISOString()) : localDay(latest)
  ).slice(0, 7);
}

type Props = {
  days: readonly SkiSeasonDay[];
  /** The season's first and last day, YYYY-MM-DD: the months to go through. */
  from: string;
  to: string;
  onOpen: (day: SkiSeasonDay) => void;
  today?: Date;
};

/**
 * «Month» in «Days» (TASK-549 part D, ADR-0433): the grid of a month of the
 * season, as the calendar of activities (TASK-462), the days on the snow
 * filled with its colour; a touch opens the day (the first, on a day of
 * two). «‹» and «›» go through the season's months only.
 */
export function SkiDaysMonth({ days, from, to, onOpen, today = new Date() }: Props) {
  const [month, setMonth] = useState(() => {
    const start = startMonth(days, today);
    return start < from.slice(0, 7) || start > to.slice(0, 7) ? to.slice(0, 7) : start;
  });
  const before = shiftMonth(month, -1);
  const after = shiftMonth(month, 1);
  const first = before < from.slice(0, 7);
  const last = after > to.slice(0, 7);
  const ofDay = new Map<number, SkiSeasonDay>();
  // The days come the latest first: the earliest of a date is kept.
  for (const day of days) {
    const local = localDay(day.started_at);
    if (local.slice(0, 7) === month) {
      ofDay.set(Number(local.slice(8, 10)), day);
    }
  }
  return (
    <View style={styles.box} testID="ski-days-month">
      <View style={styles.months}>
        <Pressable
          style={[styles.arrow, first && styles.hidden]}
          disabled={first}
          onPress={() => setMonth(before)}
          accessibilityRole="button"
          accessibilityLabel={monthLabel(before)}
          accessibilityElementsHidden={first}
          testID="ski-month-before"
        >
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <Text style={styles.month} testID="ski-month-name">
          {monthLabel(month)}
        </Text>
        <Pressable
          style={[styles.arrow, last && styles.hidden]}
          disabled={last}
          onPress={() => setMonth(after)}
          accessibilityRole="button"
          accessibilityLabel={monthLabel(after)}
          accessibilityElementsHidden={last}
          testID="ski-month-after"
        >
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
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
          {row.map((date, cell) => {
            const day = date === null ? undefined : ofDay.get(date);
            if (date === null || day === undefined) {
              return (
                <View key={`empty-${cell}`} style={styles.cell}>
                  <Text style={styles.dayText}>{date ?? ""}</Text>
                </View>
              );
            }
            return (
              <Pressable
                key={date}
                style={[styles.cell, styles.skied]}
                onPress={() => onOpen(day)}
                accessibilityRole="button"
                accessibilityLabel={dayTitle(day)}
                testID={`ski-month-day-${date}`}
              >
                <Text style={styles.skiedText}>{date}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      {ofDay.size === 0 && (
        <Text style={styles.none} testID="ski-month-none">
          {t("No days on the snow this month.")}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
  },
  months: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  arrow: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowText: {
    ...font.heading,
    color: color.text,
  },
  hidden: {
    opacity: 0,
  },
  month: {
    ...font.heading,
    color: color.text,
  },
  week: {
    flexDirection: "row",
  },
  weekday: {
    ...font.small,
    flex: 1,
    textAlign: "center",
    color: color.textMuted,
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    margin: space.xs / 2,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  skied: {
    backgroundColor: color.sport.snow,
  },
  dayText: {
    ...font.body,
    color: color.textMuted,
  },
  // On the snow's colour, the page's: as the sign in its square.
  skiedText: {
    ...font.body,
    color: color.background,
  },
  none: {
    ...font.body,
    color: color.textMuted,
  },
});
