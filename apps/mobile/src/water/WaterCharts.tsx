import type { SportOuting } from "@shaperoute/shared-types";
import { useState } from "react";
import { type LayoutChangeEvent, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { appLanguage } from "../i18n/language";
import { durationText } from "../route/runTime";
import { color, font, fontWeight, radius, space } from "../theme/tokens";
import { tintOver } from "../ui/tint";
import type { Units } from "../units/units";
import { waterSpeedLabel } from "./waterOutings";
import {
  highestIndex,
  outingMeasureOf,
  outingSeries,
  waterMonthSeconds,
} from "./waterSeason";
import type { WaterSport } from "./waterSport";

/**
 * The two charts of «Today» on the water (TASK-533 part C3; the sketch the
 * user approved on 2026-12-05): the hours in the water month by month, and
 * one number for each of the last outings. Drawn with Views, as the
 * flight's charts (air/FlightCharts): no SVG in the app.
 */

/** The bars' height. */
export const BARS_HEIGHT = 72;
/** The line's height, its dots and the highest one's value included. */
export const LINE_HEIGHT = 88;
/** How much of the colour the months gone by have, the current one whole. */
export const PAST_SHARE = 0.38;
const DOT = 8;
const TOP_DOT = 12;
const LINE_WIDTH = 2.5;

/** «gen», «giu», «dic»: a month's short name in the app's language. */
export function monthShort(
  year: number,
  month: number,
  locale = appLanguage(),
): string {
  return new Date(year, month, 1).toLocaleDateString(locale, { month: "short" });
}

type MonthsProps = { outings: readonly SportOuting[]; today: Date; colour: string };

/** «Hours in the water by month»: the twelve months of today's year, the
 * current one in the sport's colour, the others veiled, those to come
 * empty. Screen readers hear the months with an outing. */
export function WaterMonthsCard({ outings, today, colour }: MonthsProps) {
  const year = today.getFullYear();
  const now = today.getMonth();
  const seconds = waterMonthSeconds(outings, today);
  const highest = Math.max(...seconds, 1);
  const spoken = seconds
    .map((s, m) => (s > 0 ? `${monthShort(year, m)} ${durationText(s)}` : null))
    .filter((line): line is string => line !== null);
  return (
    <View
      style={styles.card}
      testID="water-months"
      accessible
      accessibilityLabel={[
        t("Hours in the water by month"),
        String(year),
        ...spoken,
      ].join(", ")}
    >
      <View style={styles.head}>
        <Text style={styles.cardTitle}>{t("Hours in the water by month")}</Text>
        <Text style={styles.muted}>{year}</Text>
      </View>
      <View style={[styles.bars, { height: BARS_HEIGHT }]}>
        {seconds.map((s, m) => (
          <View key={m} style={styles.barColumn}>
            <View
              style={[
                styles.bar,
                s > 0
                  ? {
                      height: Math.max(3, (s / highest) * BARS_HEIGHT),
                      backgroundColor:
                        m === now
                          ? colour
                          : tintOver(colour, color.surface, PAST_SHARE),
                    }
                  : styles.barEmpty,
              ]}
              testID={`water-month-bar-${m}`}
            />
          </View>
        ))}
      </View>
      <View style={styles.head} importantForAccessibility="no-hide-descendants">
        {[0, 5, 11].map((m) => (
          <Text key={m} style={styles.muted}>
            {monthShort(year, m)}
          </Text>
        ))}
      </View>
    </View>
  );
}

type Point = { x: number; y: number };

/** Where each value sits in a box `width` × `height`: left to right, the
 * highest at the top under room for its value. Waves from zero; speeds
 * from a little under the slowest, or the line would lie flat. */
export function linePoints(
  values: readonly number[],
  width: number,
  height: number,
  fromZero: boolean,
): Point[] {
  if (values.length === 0 || width <= 0) {
    return [];
  }
  const high = Math.max(...values);
  const lowest = Math.min(...values);
  const low = fromZero
    ? 0
    : Math.max(0, lowest - Math.max(high - lowest, high * 0.1) / 2);
  const span = Math.max(high - low, 1e-9);
  // Room above for the highest value's line, below and at the sides for a dot.
  const top = font.small.fontSize * 1.6 + TOP_DOT / 2;
  const bottom = height - TOP_DOT / 2;
  const left = TOP_DOT / 2;
  const right = width - TOP_DOT / 2;
  const step = values.length === 1 ? 0 : (right - left) / (values.length - 1);
  return values.map((value, i) => ({
    x: values.length === 1 ? width / 2 : left + i * step,
    y: bottom - ((value - low) / span) * (bottom - top),
  }));
}

type OutingsProps = {
  outings: readonly SportOuting[];
  sport: WaterSport;
  units: Units;
  colour: string;
};

/**
 * «Waves per outing» on a surfboard, «Top speed per outing» on the other
 * three: the last outings that know it, the best one's dot bigger with its
 * value over it. Away with fewer than two: a line needs two points.
 */
export function WaterOutingsCard({ outings, sport, units, colour }: OutingsProps) {
  const [width, setWidth] = useState(0);
  const series = outingSeries(outings, sport);
  if (series.length < 2) {
    return null;
  }
  const waves = outingMeasureOf(sport) === "waves";
  const title = waves ? t("Waves per outing") : t("Top speed per outing");
  const label = (value: number) =>
    waves ? String(value) : waterSpeedLabel(sport, value, units);
  const best = highestIndex(series);
  const points = linePoints(
    series.map((p) => p.value),
    width,
    LINE_HEIGHT,
    waves,
  );
  return (
    <View
      style={styles.card}
      testID="water-per-outing"
      accessible
      accessibilityLabel={[
        title,
        t("Last {count}", { count: String(series.length) }),
        series.map((p) => label(p.value)).join(", "),
      ].join(", ")}
    >
      <View style={styles.head}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.muted}>
          {t("Last {count}", { count: String(series.length) })}
        </Text>
      </View>
      <View
        style={{ height: LINE_HEIGHT }}
        onLayout={(event: LayoutChangeEvent) =>
          setWidth(event.nativeEvent.layout.width)
        }
        importantForAccessibility="no-hide-descendants"
        testID="water-per-outing-plot"
      >
        {points.slice(1).map((to, i) => {
          const from = points[i];
          const length = Math.hypot(to.x - from.x, to.y - from.y);
          const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
          return (
            <View
              key={`l${i}`}
              style={[
                styles.segment,
                {
                  left: (from.x + to.x) / 2 - length / 2,
                  top: (from.y + to.y) / 2 - LINE_WIDTH / 2,
                  width: length,
                  backgroundColor: colour,
                  transform: [{ rotate: `${angle}deg` }],
                },
              ]}
            />
          );
        })}
        {points.map((p, i) => {
          const size = i === best ? TOP_DOT : DOT;
          return (
            <View
              key={`d${i}`}
              style={[
                styles.dot,
                {
                  left: p.x - size / 2,
                  top: p.y - size / 2,
                  width: size,
                  height: size,
                  backgroundColor: colour,
                },
              ]}
              testID={i === best ? "water-per-outing-best" : undefined}
            />
          );
        })}
        {best >= 0 && points[best] !== undefined && (
          <Text
            style={[
              styles.bestValue,
              {
                top: points[best].y - TOP_DOT / 2 - font.small.fontSize * 1.5,
                // Kept inside the box at either end.
                left: Math.min(
                  Math.max(points[best].x - 60, 0),
                  Math.max(width - 120, 0),
                ),
              },
            ]}
            numberOfLines={1}
            testID="water-per-outing-best-value"
          >
            {label(series[best].value)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  head: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.sm,
  },
  cardTitle: {
    ...font.cardTitle,
    flexShrink: 1,
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
  bars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.xs,
    marginTop: space.xs,
  },
  barColumn: {
    flex: 1,
    justifyContent: "flex-end",
  },
  bar: {
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  barEmpty: {
    height: 2,
    backgroundColor: color.border,
  },
  segment: {
    position: "absolute",
    height: LINE_WIDTH,
    borderRadius: LINE_WIDTH / 2,
  },
  dot: {
    position: "absolute",
    borderRadius: TOP_DOT,
  },
  bestValue: {
    ...font.small,
    position: "absolute",
    width: 120,
    textAlign: "center",
    fontWeight: fontWeight.semibold,
    color: color.text,
    fontVariant: ["tabular-nums"],
  },
});
