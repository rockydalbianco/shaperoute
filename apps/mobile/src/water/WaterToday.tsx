import type { SportOuting } from "@shaperoute/shared-types";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { dayLabel } from "../activities/activityText";
import { t, tPlural } from "../i18n";
import { durationText } from "../route/runTime";
import { lastYearOf } from "../sportmode/outingText";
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
import { SurfaceWindCard } from "./SurfaceWindCard";
import { WaterMonthsCard, WaterOutingsCard } from "./WaterCharts";
import { tileColour, TileSign, WaterLastOuting } from "./WaterLastOuting";
import {
  type WaterBest,
  waterBestsOf,
  waterBestValue,
  waterDistanceLabel,
} from "./waterOutings";
import { waterSeasonOf } from "./waterSeason";
import { countsWaves, type WaterSport } from "./waterSport";
import { TileChooser, WaterTodayEditor } from "./WaterTodayEditor";
import {
  setWaterLayout,
  shownCards,
  type WaterCard,
  type WaterTile,
  useWaterLayout,
} from "./waterTodayLayout";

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
 * ADR-0428; part C3 the user's «Sì, così» of 2026-12-05, «più info, più
 * bella, stile Apple, più colorata, con grafici, personalizzabile come la
 * sezione volo»): «Record your outing», then the cards in the runner's
 * order: the wind of the next hours (part D2, also before the first
 * outing), the season, the last outing with its track and coloured tiles,
 * the hours in the water month by month, one number for each of the last
 * outings, «Your best». «Customize» shows, hides and moves them; a long
 * press on a tile chooses its number. From the outings of the last year
 * (GET /me/sport-outings); speeds in knots under sail, on a windsurf and
 * with a kite, in km/h or mph on a surfboard; a boat's distance in
 * nautical miles. Signed out, the button alone; the cards wait for the API
 * and stay away without an outing.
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
  const layout = useWaterLayout(activity);
  const [editing, setEditing] = useState(false);
  const [choosing, setChoosing] = useState<number | null>(null);
  const hasOutings = outings !== null && outings.length > 0;

  function card(kind: WaterCard, list: SportOuting[]) {
    switch (kind) {
      case "wind":
        return <SurfaceWindCard key={kind} />;
      case "season":
        return (
          <WaterSeasonCard
            key={kind}
            outings={list}
            today={today}
            sport={activity}
            units={units}
          />
        );
      case "last":
        return (
          <WaterLastOuting
            key={kind}
            outing={list[0]}
            sport={activity}
            units={units}
            tiles={layout.tiles}
            onChooseTile={setChoosing}
            fetchFn={fetchFn}
          />
        );
      case "months":
        return (
          <WaterMonthsCard
            key={kind}
            outings={list}
            today={today}
            colour={color.runDay}
          />
        );
      case "perOuting":
        return (
          <WaterOutingsCard
            key={kind}
            outings={list}
            sport={activity}
            units={units}
            colour={countsWaves(activity) ? color.food : color.muscle}
          />
        );
      case "bests":
        return (
          <WaterBests
            key={kind}
            outings={list}
            sport={activity}
            units={units}
            onOpen={(outing) => activities.open({ id: outing.id })}
          />
        );
    }
  }

  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="water-today"
    >
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {t("Today")}
        </Text>
        {hasOutings && (
          <Tap
            style={styles.customize}
            onPress={() => setEditing(true)}
            accessibilityRole="button"
            testID="water-customize"
          >
            <Text style={styles.customizeText}>{t("Customize")}</Text>
          </Tap>
        )}
      </View>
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
      {shownCards(layout).map((kind) =>
        // The wind also before the first outing (part D2); the rest is
        // made of the outings.
        hasOutings ? card(kind, outings) : kind === "wind" ? card(kind, []) : null,
      )}
      {hasOutings && (
        <>
          <WaterTodayEditor
            visible={editing}
            layout={layout}
            year={today.getFullYear()}
            onChange={setWaterLayout}
            onClose={() => setEditing(false)}
          />
          <TileChooser
            index={choosing}
            layout={layout}
            onChange={setWaterLayout}
            onClose={() => setChoosing(null)}
          />
        </>
      )}
    </ScrollView>
  );
}

type SeasonProps = {
  outings: readonly SportOuting[];
  today: Date;
  sport: WaterSport;
  units: Units;
};

/** «Season 2026»: how many outings, the hours in the water and, on a
 * surfboard, the waves caught; under sail the distance. */
export function WaterSeasonCard({ outings, today, sport, units }: SeasonProps) {
  const season = waterSeasonOf(outings, today);
  const heading = t("Season {years}", { years: String(season.year) });
  const count = tPlural(season.count, "{count} outing", "{count} outings");
  const hours = durationText(season.duration_s);
  const second = countsWaves(sport)
    ? {
        label: t("Waves caught"),
        value: String(season.waves ?? 0),
        face: color.dish.leaf,
      }
    : {
        label: t("Distance"),
        value: waterDistanceLabel(sport, season.distance_m, units),
        face: color.dish.plum,
      };
  return (
    <View
      style={styles.card}
      testID="water-season"
      accessible
      accessibilityLabel={[
        heading,
        count,
        `${t("Hours in the water")}: ${hours}`,
        `${second.label}: ${second.value}`,
      ].join(", ")}
    >
      <View style={styles.head}>
        <Text style={styles.cardTitle}>{heading}</Text>
        <Text style={styles.muted} testID="water-season-count">
          {count}
        </Text>
      </View>
      <View style={styles.tiles}>
        <View style={[styles.seasonTile, { backgroundColor: color.dish.sea }]}>
          <Text style={styles.seasonLabel}>{t("Hours in the water")}</Text>
          <Text style={styles.seasonValue} testID="water-season-hours">
            {hours}
          </Text>
        </View>
        <View style={[styles.seasonTile, { backgroundColor: second.face }]}>
          <Text style={styles.seasonLabel}>{second.label}</Text>
          <Text style={styles.seasonValue} testID="water-season-second">
            {second.value}
          </Text>
        </View>
      </View>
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

/** The number a best is of, for its colour and its sign. */
const BEST_TILE: Readonly<Record<WaterBest["kind"], WaterTile>> = {
  topSpeed: "topSpeed",
  longest: "time",
  waves: "waves",
  longestWave: "longestWave",
};

type BestsProps = {
  outings: readonly SportOuting[];
  sport: WaterSport;
  units: Units;
  onOpen: (outing: SportOuting) => void;
};

/** «Your best»: each best with its sign in its number's colour and its day,
 * opening its outing, as the bests of «Outings». */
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
        const tile = BEST_TILE[best.kind];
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
              <TileSign tile={tile} tint={tileColour(tile)} size={fontSize.heading} />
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
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  customize: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  customizeText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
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
    flexShrink: 1,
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
  // On a dish's tint the text keeps 4.5:1 in every tone (tokens.ts).
  seasonTile: {
    flex: 1,
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.md,
  },
  seasonLabel: {
    ...font.small,
    color: color.text,
  },
  seasonValue: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    color: color.text,
    fontVariant: ["tabular-nums"],
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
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
