import type { OutingActivity, SportOuting } from "@shaperoute/shared-types";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { WEEKDAYS } from "../activities/calendarText";
import { t } from "../i18n";
import { durationText } from "../route/runTime";
import { Tile } from "../screens/RunPanel";
import { SportIcon } from "../sportSigns/SportIcon";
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
import { Tap } from "../ui/Tap";
import { paceLabel, runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { isWaterSport } from "../water/waterSport";
import { WaterToday } from "../water/WaterToday";
import { weekOf } from "./outingStats";
import {
  climbLabel,
  lastYearOf,
  metresLabel,
  outingHeading,
  outingsLine,
} from "./outingText";
import { measureOf, type OutingMeasure } from "./sportMode";
import { useSportOutings } from "./useSportOutings";

type Props = {
  activity: OutingActivity;
  /** «Record your outing»: the recording the app always had. */
  onRecord: () => void;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Today», the first page of the «Outings» mode: on the water (TASK-533
 * part C) the four sports' own page, water/WaterToday; else the page below.
 */
export function OutingsToday(props: Props) {
  const { activity } = props;
  return isWaterSport(activity) ? (
    <WaterToday {...props} activity={activity} />
  ) : (
    <TrailToday {...props} />
  );
}

/**
 * «Today» of cross-country skiing, ski touring and mountaineering (TASK-526
 * part A, ADR-0421, the sketch the user approved on 2026-11-29): «Record
 * your outing», the last outing and this week from Monday. Signed out, the
 * button alone; the cards wait for the API and stay away without an outing.
 */
function TrailToday({ activity, onRecord, today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  const units = useUnits();
  const measure = measureOf(activity);
  const { from, to } = lastYearOf(today);
  const data = useSportOutings(activity, from, to, fetchFn);
  const outings = data?.outings ?? null;
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="outings-today"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Today")}
      </Text>
      <Tap
        style={styles.record}
        onPress={onRecord}
        accessibilityRole="button"
        accessibilityLabel={t("Record your outing")}
        testID="outings-record"
      >
        <SportIcon activity={activity} size={fontSize.heading} tint={color.onAccent} />
        <Text style={styles.recordText}>{t("Record your outing")}</Text>
      </Tap>
      {outings !== null && outings.length > 0 && (
        <>
          <LastOuting outing={outings[0]} measure={measure} units={units} />
          <ThisWeek outings={outings} today={today} measure={measure} units={units} />
        </>
      )}
    </ScrollView>
  );
}

type LastProps = { outing: SportOuting; measure: OutingMeasure; units: Units };

/** «Last outing»: its day and name, then the time and, up a mountain, the
 * climb and the top; on cross-country skis the distance and the pace. A
 * number the API did not know is left out. */
export function LastOuting({ outing, measure, units }: LastProps) {
  const pace = paceLabel(outing.distance_m, outing.duration_s * 1000, units);
  return (
    <View style={styles.card} testID="outings-last">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Last outing")}
      </Text>
      <Text style={styles.muted}>{outingHeading(outing)}</Text>
      <View style={styles.tiles}>
        <Tile label={t("Time")} value={durationText(outing.duration_s)} />
        {measure === "climb" ? (
          <>
            {outing.climb_m !== null && (
              <Tile label={t("Elev. gain")} value={climbLabel(outing.climb_m)} />
            )}
            {outing.top_m !== null && (
              <Tile label={t("Top@@outing")} value={metresLabel(outing.top_m)} />
            )}
          </>
        ) : (
          <>
            <Tile
              label={t("Distance")}
              value={runDistanceLabel(outing.distance_m, units)}
            />
            {pace !== null && <Tile label={t("Pace")} value={pace} />}
          </>
        )}
      </View>
    </View>
  );
}

type WeekProps = {
  outings: readonly SportOuting[];
  today: Date;
  measure: OutingMeasure;
  units: Units;
};

/** The tallest bar of the week, in points. */
const BAR_HEIGHT = 56;
/** A day with an outing whose measure is unknown still shows a bar. */
const MIN_BAR = 4;

/** «This week»: how many outings from Monday and how much, then a bar a
 * day as high as its climb or its kilometres. One line for the screen
 * reader: the bars say the same. */
export function ThisWeek({ outings, today, measure, units }: WeekProps) {
  const days = weekOf(outings, today, measure);
  const count = days.reduce((sum, day) => sum + day.count, 0);
  const value = days.reduce((sum, day) => sum + day.value, 0);
  const top = Math.max(...days.map((day) => day.value), 1);
  const line = outingsLine(count, value, measure, units);
  return (
    <View
      style={styles.card}
      testID="outings-week"
      accessible
      accessibilityLabel={`${t("This week")}, ${line}`}
    >
      <View style={styles.head}>
        <Text style={styles.cardTitle}>{t("This week")}</Text>
        <Text style={styles.muted} testID="outings-week-line">
          {line}
        </Text>
      </View>
      <View style={styles.bars}>
        {days.map((day, i) => (
          <View key={i} style={styles.day}>
            <View style={styles.track}>
              {day.count > 0 && (
                <View
                  testID={`outings-week-bar-${i}`}
                  style={[
                    styles.bar,
                    {
                      height: Math.max(
                        MIN_BAR,
                        Math.round((day.value / top) * BAR_HEIGHT),
                      ),
                    },
                  ]}
                />
              )}
            </View>
            <Text style={styles.weekday}>
              {t(WEEKDAYS[i]).slice(0, 1).toUpperCase()}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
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
  title: {
    ...font.title,
    color: color.text,
  },
  // The only big control of the page, so in the brand's yellow, as «Record
  // your day» of the ski mode (ADR-0357).
  record: {
    minHeight: MIN_TAP_SIZE + space.xl,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  recordText: {
    color: color.onAccent,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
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
    marginTop: space.xs,
  },
  bars: {
    flexDirection: "row",
    gap: space.sm,
    marginTop: space.xs,
  },
  day: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
  },
  track: {
    width: "100%",
    height: BAR_HEIGHT,
    justifyContent: "flex-end",
    borderRadius: radius.sm,
    backgroundColor: color.surfaceRaised,
    overflow: "hidden",
  },
  // The days out in the yellow of «Record your outing».
  bar: {
    width: "100%",
    borderRadius: radius.sm,
    backgroundColor: color.accent,
  },
  weekday: {
    ...font.detail,
    color: color.textMuted,
  },
});
