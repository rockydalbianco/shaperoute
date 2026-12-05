import type { SportOuting } from "@shaperoute/shared-types";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { dayLabel } from "../activities/activityText";
import { t, tPlural } from "../i18n";
import { durationText } from "../route/runTime";
import { Tile } from "../screens/RunPanel";
import { lastYearOf, outingHeading } from "../sportmode/outingText";
import { useSportOutings } from "../sportmode/useSportOutings";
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
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import {
  type WaterBest,
  waterBestsOf,
  waterBestValue,
  waterDistanceLabel,
  waterMonthLine,
  waterMonthOf,
  waterSpeedLabel,
  waveLabel,
} from "./waterOutings";
import { countsWaves, type WaterSport } from "./waterSport";

type Props = {
  activity: WaterSport;
  /** «Record your outing»: the recording the app always had. */
  onRecord: () => void;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Today» of sailing, windsurf, kitesurf and surf (TASK-533 part C,
 * ADR-0428, the sketch the user approved on 2026-12-02): «Record your
 * outing», the last outing, this month and «Your best», from the outings of
 * the last year (GET /me/sport-outings). Speeds in knots under sail, on a
 * windsurf and with a kite, in km/h or mph on a surfboard; a boat's distance
 * in nautical miles. Signed out, the button alone; the cards wait for the
 * API and stay away without an outing. The wind here (part D) comes under
 * the button.
 */
export function WaterToday({ activity, onRecord, today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  const units = useUnits();
  const activities = useActivitiesDoor();
  const { from, to } = lastYearOf(today);
  const data = useSportOutings(activity, from, to, fetchFn);
  const outings = data?.outings ?? null;
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="water-today"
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
          <LastWaterOuting outing={outings[0]} sport={activity} units={units} />
          <WaterMonth outings={outings} today={today} sport={activity} units={units} />
          <WaterBests
            outings={outings}
            sport={activity}
            units={units}
            onOpen={(outing) => activities.open({ id: outing.id })}
          />
        </>
      )}
    </ScrollView>
  );
}

type LastProps = { outing: SportOuting; sport: WaterSport; units: Units };

/**
 * «Last outing»: its day and name, then under sail, on a windsurf and with
 * a kite the top speed, the distance and the time, three abreast as in the
 * sketch; on a surfboard the waves and the longest one, then the top speed
 * and the time, two to a row (three cut the names, seen in part B2). A
 * number the API did not know is left out.
 */
export function LastWaterOuting({ outing, sport, units }: LastProps) {
  const top =
    outing.top_speed_mps === null || outing.top_speed_mps === undefined ? null : (
      <Tile
        label={t("Top speed")}
        value={waterSpeedLabel(sport, outing.top_speed_mps, units)}
      />
    );
  const time = <Tile label={t("Time")} value={durationText(outing.duration_s)} />;
  return (
    <View style={styles.card} testID="water-last">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Last outing")}
      </Text>
      <Text style={styles.muted}>{outingHeading(outing)}</Text>
      {countsWaves(sport) ? (
        <>
          {outing.waves !== null && outing.waves !== undefined && (
            <View style={styles.tiles}>
              <Tile label={t("Waves")} value={String(outing.waves)} />
              {outing.longest_wave_m !== null &&
                outing.longest_wave_m !== undefined && (
                  <Tile
                    label={t("Longest wave")}
                    value={waveLabel(outing.longest_wave_m)}
                  />
                )}
            </View>
          )}
          <View style={styles.tiles}>
            {top}
            {time}
          </View>
        </>
      ) : (
        <View style={styles.tiles}>
          {top}
          <Tile
            label={t("Distance")}
            value={waterDistanceLabel(sport, outing.distance_m, units)}
          />
          {time}
        </View>
      )}
    </View>
  );
}

type MonthProps = {
  outings: readonly SportOuting[];
  today: Date;
  sport: WaterSport;
  units: Units;
};

/** «This month»: how many outings, then the distance and the time. */
export function WaterMonth({ outings, today, sport, units }: MonthProps) {
  const month = waterMonthOf(outings, today);
  const count = tPlural(month.count, "{count} outing", "{count} outings");
  const line = month.count === 0 ? null : waterMonthLine(sport, month, units);
  return (
    <View
      style={styles.card}
      testID="water-month"
      accessible
      accessibilityLabel={[t("This month"), count, line].filter(Boolean).join(", ")}
    >
      <View style={styles.head}>
        <Text style={styles.cardTitle}>{t("This month")}</Text>
        <Text style={styles.muted} testID="water-month-count">
          {count}
        </Text>
      </View>
      {line !== null && (
        <Text style={styles.big} testID="water-month-line">
          {line}
        </Text>
      )}
    </View>
  );
}

/** The name of a best, as the user approved it (TASK-533, Allegato A). */
function bestName(kind: WaterBest["kind"]): string {
  switch (kind) {
    case "topSpeed":
      return t("Top speed");
    case "longest":
      return t("Longest outing");
    case "waves":
      return t("Most waves");
    case "longestWave":
      return t("Longest wave");
  }
}

type BestsProps = {
  outings: readonly SportOuting[];
  sport: WaterSport;
  units: Units;
  onOpen: (outing: SportOuting) => void;
};

/** «Your best»: each best with its day, opening its outing, as the bests
 * of «Outings». */
export function WaterBests({ outings, sport, units, onOpen }: BestsProps) {
  const bests = waterBestsOf(outings, sport);
  if (bests.length === 0) {
    return null;
  }
  return (
    <View style={styles.card} testID="water-bests">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Your best")}
      </Text>
      {bests.map((best, i) => {
        const label = bestName(best.kind);
        const day = dayLabel(best.outing.started_at);
        const value = waterBestValue(best, sport, units);
        return (
          <View key={best.kind}>
            {i > 0 && <Hairline />}
            <Tap
              style={styles.row}
              onPress={() => onOpen(best.outing)}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${day}, ${value}`}
              testID={`water-best-${best.kind}`}
            >
              <View style={styles.rowText}>
                <Text style={styles.rowLabel} numberOfLines={1}>
                  {label}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {day}
                </Text>
              </View>
              <Text style={styles.rowValue}>{value}</Text>
              <Text style={styles.muted} importantForAccessibility="no">
                ›
              </Text>
            </Tap>
          </View>
        );
      })}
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
  // your outing» of the other sports' «Today».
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
  big: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
    fontVariant: ["tabular-nums"],
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
    marginTop: space.xs,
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
