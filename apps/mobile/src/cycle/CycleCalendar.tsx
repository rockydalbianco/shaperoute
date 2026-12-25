import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import type { LocalDay } from "../nutrition/localDay";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import type { CycleLog } from "./cycleLog";
import {
  dayMarks,
  type DayMarks,
  type Month,
  monthOf,
  monthRows,
  shiftMonth,
} from "./cycleMonth";
import {
  ESTIMATED,
  ESTIMATED_FERTILE,
  ESTIMATED_OVULATION,
  fullDayWords,
  monthWords,
  NEXT_PERIOD,
  PHASE_NAMES,
  WEEK,
} from "./cycleTexts";
import type { CycleEstimates } from "./estimates";

/** How many months after this one the calendar goes: the next period is
 * estimated there at most. */
export const MONTHS_AHEAD = 2;

/** The one sign a day shows, the first that applies: what she wrote comes
 * before any estimate. */
export type DaySign = "period" | "ovulation" | "nextPeriod" | "fertile";

export function signOf(marks: DayMarks): DaySign | null {
  if (marks.period) {
    return "period";
  }
  if (marks.ovulation) {
    return "ovulation";
  }
  if (marks.nextPeriod) {
    return "nextPeriod";
  }
  return marks.fertile ? "fertile" : null;
}

/** What a day is, in words, for who does not see its sign: every estimate
 * says it is one. */
function signWords(marks: DayMarks): string[] {
  return [
    marks.period ? t(PHASE_NAMES.period) : null,
    marks.nextPeriod ? `${t(NEXT_PERIOD)}, ${t(ESTIMATED)}` : null,
    marks.ovulation ? t(ESTIMATED_OVULATION) : null,
    marks.fertile ? t(ESTIMATED_FERTILE) : null,
  ].filter((words): words is string => words !== null);
}

type Props = {
  log: CycleLog;
  estimates: CycleEstimates;
  /** The day the phone's calendar shows. */
  today: LocalDay;
  /** The day whose sheet is open. */
  chosen: LocalDay | null;
  /** A day up to today was touched: its sheet opens. */
  onDay: (day: LocalDay) => void;
  /** For the tests: the month it opens on, instead of this one. */
  month?: Month;
};

/**
 * The calendar of «My cycle» (TASK-673 part A2, ADR-0491; the user's
 * choices 5 and 5b): a month in a grid from Monday, «‹ ›» for the months. A
 * full dot on the days of a period she marked; an empty one where the next
 * period is estimated, a diamond on the estimated ovulation and a line on
 * the estimated fertile days, each only when `estimates.ts` gives it. The
 * sign is never the colour alone: the shapes differ, the key under the grid
 * names them and each day says what it is to a screen reader. A day up to
 * today opens its sheet; the days to come only show.
 */
export function CycleCalendar({
  log,
  estimates,
  today,
  chosen,
  onDay,
  month: first,
}: Props) {
  const [month, setMonth] = useState(first ?? monthOf(today));
  const before = shiftMonth(month, -1);
  const after = shiftMonth(month, 1);
  const isLast = month >= shiftMonth(monthOf(today), MONTHS_AHEAD);
  const key: { sign: DaySign; words: string; estimated: boolean }[] = [
    { sign: "period", words: t(PHASE_NAMES.period), estimated: false },
  ];
  if (estimates.next.kind !== "none") {
    key.push({ sign: "nextPeriod", words: t(NEXT_PERIOD), estimated: true });
  }
  if (estimates.ovulation !== null) {
    key.push({ sign: "ovulation", words: t(ESTIMATED_OVULATION), estimated: false });
  }
  if (estimates.fertile !== null) {
    key.push({ sign: "fertile", words: t(ESTIMATED_FERTILE), estimated: false });
  }
  return (
    <View style={styles.calendar} testID="cycle-calendar">
      <View style={styles.months}>
        <Tap
          style={styles.arrow}
          onPress={() => setMonth(before)}
          accessibilityRole="button"
          accessibilityLabel={monthWords(before)}
          testID="cycle-month-before"
        >
          <Text style={styles.arrowText}>‹</Text>
        </Tap>
        <Text style={styles.month} accessibilityRole="header" testID="cycle-month">
          {monthWords(month)}
        </Text>
        <Tap
          style={[styles.arrow, isLast && styles.hidden]}
          disabled={isLast}
          onPress={() => setMonth(after)}
          accessibilityRole="button"
          accessibilityLabel={monthWords(after)}
          accessibilityElementsHidden={isLast}
          importantForAccessibility={isLast ? "no-hide-descendants" : "auto"}
          testID="cycle-month-after"
        >
          <Text style={styles.arrowText}>›</Text>
        </Tap>
      </View>
      <View style={styles.week}>
        {WEEK.map((day) => (
          <Text key={day} style={styles.weekday} importantForAccessibility="no">
            {t(day)}
          </Text>
        ))}
      </View>
      {monthRows(month).map((row, index) => (
        <View key={index} style={styles.week}>
          {row.map((day, cell) => {
            if (day === null) {
              return <View key={`empty-${cell}`} style={styles.cell} />;
            }
            const marks = dayMarks(log, estimates, day);
            const sign = signOf(marks);
            const label = [
              fullDayWords(day),
              ...(day === today ? [t("Today")] : []),
              ...signWords(marks),
            ].join(", ");
            const inside = (
              <>
                <Text style={styles.dayText}>{Number(day.slice(8))}</Text>
                <View style={styles.signRow}>
                  {sign !== null && (
                    <Sign sign={sign} testID={`cycle-${sign}-${day}`} />
                  )}
                </View>
              </>
            );
            // The days to come are not written yet: they only show.
            if (day > today) {
              return (
                <View
                  key={day}
                  style={[styles.cell, styles.later]}
                  accessible
                  accessibilityRole="text"
                  accessibilityLabel={label}
                  testID={`cycle-day-${day}`}
                >
                  {inside}
                </View>
              );
            }
            return (
              <Tap
                key={day}
                style={[
                  styles.cell,
                  day === today && styles.today,
                  day === chosen && styles.chosen,
                ]}
                onPress={() => onDay(day)}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: day === chosen }}
                testID={`cycle-day-${day}`}
              >
                {inside}
              </Tap>
            );
          })}
        </View>
      ))}
      <View style={styles.key} testID="cycle-key">
        {key.map(({ sign, words, estimated }) => (
          <View key={sign} style={styles.keyRow}>
            <View style={styles.signRow}>
              <Sign sign={sign} />
            </View>
            <Text style={styles.keyText}>
              {estimated ? `${words} · ${t(ESTIMATED)}` : words}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** A day's sign, drawn: not read, the day's own label says it. */
function Sign({ sign, testID }: { sign: DaySign; testID?: string }) {
  return (
    <View
      style={styles[sign]}
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}

/** The side of a sign, in points. */
const SIGN = 8;

const styles = StyleSheet.create({
  calendar: {
    gap: space.xs,
  },
  months: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  arrow: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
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
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  week: {
    flexDirection: "row",
  },
  weekday: {
    flex: 1,
    textAlign: "center",
    color: color.textFaint,
    fontSize: fontSize.detail,
  },
  cell: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "transparent",
  },
  later: {
    opacity: 0.7,
  },
  today: {
    borderColor: color.borderStrong,
  },
  chosen: {
    backgroundColor: color.surfaceRaised,
  },
  dayText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  // Every sign in a row of its height, so the numbers stay on one line.
  signRow: {
    height: SIGN + 2,
    minWidth: SIGN * 2,
    alignItems: "center",
    justifyContent: "center",
  },
  period: {
    width: SIGN,
    height: SIGN,
    borderRadius: radius.pill,
    backgroundColor: color.hue.red,
  },
  nextPeriod: {
    width: SIGN,
    height: SIGN,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: color.hue.red,
  },
  ovulation: {
    width: SIGN - 1,
    height: SIGN - 1,
    borderWidth: 1.5,
    borderColor: color.hue.blue,
    transform: [{ rotate: "45deg" }],
  },
  fertile: {
    width: SIGN * 2,
    height: 3,
    borderRadius: radius.pill,
    backgroundColor: color.hue.blue,
  },
  key: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: space.lg,
    rowGap: space.xs,
    paddingTop: space.sm,
  },
  keyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  keyText: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
