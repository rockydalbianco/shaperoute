import type { OutingActivity, SportOuting } from "@shaperoute/shared-types";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { WEEKDAYS } from "../activities/calendarText";
import { useActivitiesDoor } from "../activities/activitiesDoor";
import { dayLabel } from "../activities/activityText";
import { monthGrid } from "../gym/GymCalendar";
import { monthLabel } from "../gym/Leaderboard";
import { t } from "../i18n";
import { durationText } from "../route/runTime";
import { Tile } from "../screens/RunPanel";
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
} from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import { runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { type OutingBest, bestsOf, monthOf, totalsOf, valueOf } from "./outingStats";
import { climbLabel, measureLabel, metresLabel, outingsLine } from "./outingText";
import { measureOf, type OutingMeasure, outingSeasonOf } from "./sportMode";
import { useSportOutings } from "./useSportOutings";

type Props = {
  activity: OutingActivity;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Outings», the page of the sport in the «Outings» mode (TASK-526 part A,
 * ADR-0421, the sketch the user approved on 2026-11-29): the season's
 * totals, this month with the days out, «Your best» and «All outings»; a
 * touch on an outing opens it, as a flight of «Your best flights». The
 * season runs July to June on the snow, the calendar year for
 * mountaineering (`outingSeasonOf`).
 */
export function OutingsPage({ activity, today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const units = useUnits();
  const activities = useActivitiesDoor();
  const measure = measureOf(activity);
  const { from, to, years } = outingSeasonOf(activity, today);
  const data = useSportOutings(activity, from, to, fetchFn);
  const outings = data?.outings ?? null;
  const open = (outing: SportOuting) => activities.open({ id: outing.id });
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="outings-page"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Outings")}
      </Text>
      {data === null ? (
        <Text style={styles.empty}>{t("Log in to count your activities.")}</Text>
      ) : outings === null ? null : outings.length === 0 ? (
        <>
          <Season outings={outings} years={years} measure={measure} units={units} />
          <Text style={styles.empty}>{t("No outings yet.")}</Text>
        </>
      ) : (
        <>
          <Season outings={outings} years={years} measure={measure} units={units} />
          <Month outings={outings} today={today} measure={measure} units={units} />
          <Bests outings={outings} measure={measure} units={units} onOpen={open} />
          <AllOutings outings={outings} measure={measure} units={units} onOpen={open} />
        </>
      )}
    </ScrollView>
  );
}

type SeasonProps = {
  outings: readonly SportOuting[];
  years: string;
  measure: OutingMeasure;
  units: Units;
};

/** «Season 2026/27»: how many outings, the climb or the kilometres, the
 * time. */
export function Season({ outings, years, measure, units }: SeasonProps) {
  const totals = totalsOf(outings);
  return (
    <View style={styles.card} testID="outings-season">
      <Text style={styles.label} accessibilityRole="header">
        {t("Season {years}", { years })}
      </Text>
      <View style={styles.tiles}>
        <Tile label={t("Outings")} value={String(totals.count)} />
        {measure === "climb" ? (
          <Tile label={t("Elev. gain")} value={climbLabel(totals.climb_m)} />
        ) : (
          <Tile
            label={t("Distance")}
            value={runDistanceLabel(totals.distance_m, units)}
          />
        )}
        <Tile label={t("Time")} value={durationText(totals.duration_s)} />
      </View>
    </View>
  );
}

type MonthProps = {
  outings: readonly SportOuting[];
  today: Date;
  measure: OutingMeasure;
  units: Units;
};

/** This month, its days out marked in yellow, and how many outings. A
 * picture for the screen reader: the line says it. */
export function Month({ outings, today, measure, units }: MonthProps) {
  const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const { days, count } = monthOf(outings, today);
  const value = outings
    .filter((outing) => {
      const at = new Date(outing.started_at);
      return (
        at.getFullYear() === today.getFullYear() && at.getMonth() === today.getMonth()
      );
    })
    .reduce((sum, outing) => sum + valueOf(outing, measure), 0);
  const line = outingsLine(count, value, measure, units);
  const name = monthLabel(month);
  return (
    <View
      style={styles.card}
      testID="outings-month"
      accessible
      accessibilityLabel={`${name}, ${line}`}
    >
      <View style={styles.head}>
        <Text style={styles.cardTitle}>{name}</Text>
        <Text style={styles.muted} testID="outings-month-line">
          {line}
        </Text>
      </View>
      <View>
        <View style={styles.week}>
          {WEEKDAYS.map((day, i) => (
            <Text key={i} style={[styles.cell, styles.weekday]}>
              {t(day).slice(0, 1).toUpperCase()}
            </Text>
          ))}
        </View>
        {monthGrid(month).map((week, row) => (
          <View key={row} style={styles.week}>
            {week.map((day, i) => (
              <View key={i} style={styles.cell}>
                {day !== null && (
                  <View
                    style={[styles.dayDot, days.has(day) && styles.dayOut]}
                    testID={days.has(day) ? `outing-day-${day}` : undefined}
                  >
                    <Text style={[styles.dayText, days.has(day) && styles.dayOutText]}>
                      {day}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

type ListProps = {
  outings: readonly SportOuting[];
  measure: OutingMeasure;
  units: Units;
  onOpen: (outing: SportOuting) => void;
};

/** The name of a record, as the user approved it. */
function bestName(kind: OutingBest["kind"]): string {
  switch (kind) {
    case "climb":
      return t("Most climb");
    case "top":
      return t("Highest top");
    case "longest":
      return t("Longest outing");
    case "farthest":
      return t("Farthest@@outing");
  }
}

/** A record's value: metres, the time, the distance. */
function bestValue(best: OutingBest, units: Units): string {
  switch (best.kind) {
    case "climb":
      return climbLabel(best.value);
    case "top":
      return metresLabel(best.value);
    case "longest":
      return durationText(best.value);
    case "farthest":
      return runDistanceLabel(best.value, units);
  }
}

/** «Your best»: the season's records, each opening its outing. */
export function Bests({ outings, units, measure, onOpen }: ListProps) {
  const bests = bestsOf(outings, measure);
  if (bests.length === 0) {
    return null;
  }
  return (
    <View style={styles.card} testID="outings-bests">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Your best")}
      </Text>
      {bests.map((best, i) => (
        <View key={best.kind}>
          {i > 0 && <Hairline />}
          <Row
            label={bestName(best.kind)}
            detail={dayLabel(best.outing.started_at)}
            value={bestValue(best, units)}
            onPress={() => onOpen(best.outing)}
            testID={`outings-best-${best.kind}`}
          />
        </View>
      ))}
    </View>
  );
}

/** «All outings», the latest first: the name or the day, the value in the
 * sport's measure. */
export function AllOutings({ outings, measure, units, onOpen }: ListProps) {
  return (
    <View style={styles.card} testID="outings-all">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("All outings")}
      </Text>
      {outings.map((outing, i) => {
        const name = outing.title ?? outing.place;
        const day = dayLabel(outing.started_at);
        const value =
          measure === "climb" && outing.climb_m === null
            ? durationText(outing.duration_s)
            : measureLabel(valueOf(outing, measure), measure, units);
        return (
          <View key={outing.id}>
            {i > 0 && <Hairline />}
            <Row
              label={name === null || name.trim() === "" ? day : name}
              detail={name === null || name.trim() === "" ? null : day}
              value={value}
              onPress={() => onOpen(outing)}
              testID={`outings-row-${outing.id}`}
            />
          </View>
        );
      })}
    </View>
  );
}

type RowProps = {
  label: string;
  detail: string | null;
  value: string;
  onPress: () => void;
  testID: string;
};

function Row({ label, detail, value, onPress, testID }: RowProps) {
  return (
    <Tap
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[label, detail, value].filter(Boolean).join(", ")}
      testID={testID}
    >
      <View style={styles.rowText}>
        <Text style={styles.rowLabel} numberOfLines={1}>
          {label}
        </Text>
        {detail !== null && (
          <Text style={styles.muted} numberOfLines={1}>
            {detail}
          </Text>
        )}
      </View>
      <Text style={styles.rowValue}>{value}</Text>
      <Text style={styles.muted} importantForAccessibility="no">
        ›
      </Text>
    </Tap>
  );
}

const DAY_SIZE = 28;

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
  title: {
    ...font.title,
    color: color.text,
  },
  empty: {
    ...font.body,
    color: color.textMuted,
  },
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  label: {
    ...font.label,
    color: color.textMuted,
  },
  cardTitle: {
    ...font.cardTitle,
    color: color.text,
  },
  head: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.sm,
  },
  muted: {
    ...font.small,
    flexShrink: 1,
    color: color.textMuted,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  week: {
    flexDirection: "row",
  },
  cell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 2,
  },
  weekday: {
    ...font.detail,
    color: color.textMuted,
    textAlign: "center",
  },
  dayDot: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  // The days out in the yellow of «Record your outing».
  dayOut: {
    backgroundColor: color.accent,
  },
  dayText: {
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontVariant: ["tabular-nums"],
  },
  dayOutText: {
    color: color.onAccent,
    fontWeight: fontWeight.bold,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.xs,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    ...font.body,
    color: color.text,
  },
  rowValue: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
    fontVariant: ["tabular-nums"],
  },
});
