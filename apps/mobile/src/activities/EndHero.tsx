import type { RunActivity } from "@shaperoute/shared-types";
import { type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { CountUp } from "../nutrition/CountUp";
import { SportIcon } from "../sportSigns/SportIcon";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { HeroCard } from "../ui/HeroCard";
import { ICON_SQUARE } from "../ui/IconSquare";
import { RingStat } from "../ui/RingStat";
import { runDistanceNumber } from "../units/runFormat";
import type { Units } from "../units/units";

/** The sign in a square of the end: as the rows of the Profile. */
export const END_SIGN = 22;
/** The ring of the hero, when there is one, and its line. */
export const END_RING = 76;
const END_RING_STROKE = 7;

/**
 * The colour of the end of `activity` (TASK-523 part G, ADR-0417, the
 * user's «Un colore per sport» of 2026-12-02): the ice blue of the snow
 * for skiing, cross-country, ski touring and snowshoes (part G2); the
 * indigo of the air for a flight (part G4); the apricot of «Draw» for the
 * road, on foot, by bike and on open water, where every activity starts.
 * Still `string | undefined`, so that a caller that has no colour for a
 * sport to come keeps its neutral face.
 */
export function endColourOf(
  activity: RunActivity | null | undefined,
): string | undefined {
  if (activity === null || activity === undefined) {
    return color.section.draw;
  }
  if (ON_SNOW.has(activity)) {
    return color.sport.snow;
  }
  return activity === "paragliding" ? color.sport.air : color.section.draw;
}

/** The snow: skiing, cross-country, ski touring, snowshoes. Not `isOnSnow`,
 * which has mountaineering and the flight too: they are the days recorded
 * without a shape. */
const ON_SNOW: ReadonlySet<RunActivity> = new Set([
  "skiing",
  "xc_skiing",
  "ski_touring",
  "snowshoeing",
]);

/**
 * A distance for `EndHero`, counted in whole metres and written as the
 * end of a run writes it («4.01», in miles «2.49»): at its last step the
 * distance itself, so the number it stops at is the one it was.
 */
export function distanceCount(
  metres: number,
  units: Units,
): { count: number; format: (value: number) => string } {
  const count = Math.max(0, Math.round(metres));
  return {
    count,
    format: (value) => runDistanceNumber(value === count ? metres : value, units),
  };
}

/**
 * A square with a sign at the end of an activity (TASK-523 part G): filled
 * with `colour`, the sign in the page's colour, as the rows of the Profile
 * (part E), so that it shows on the hero's veil too; without a colour,
 * raised and the sign in the text's, neutral. A picture only: what is
 * beside it says what it is.
 */
export function EndSquare({
  colour,
  activity,
  source,
  testID,
}: {
  colour?: string;
  /** The sport whose sign it is… */
  activity?: string;
  /** …or a sign of its own (`LINE_ICONS`). */
  source?: Parameters<typeof SportIcon>[0]["source"];
  testID?: string;
}) {
  return (
    <View
      style={[styles.square, { backgroundColor: colour ?? color.surfaceRaised }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID={testID}
    >
      <SportIcon
        activity={activity}
        source={source}
        size={END_SIGN}
        tint={colour === undefined ? color.text : color.background}
        testID={testID === undefined ? undefined : `${testID}-sign`}
      />
    </View>
  );
}

/** The ring of the hero: a share of the day, its number and its word. */
export type EndRing = {
  /** 0 to 1. */
  share: number;
  /** The number in the middle. */
  value: number;
  format?: (value: number) => string;
  /** The word under it («Skied»). */
  word: string;
  /** What screen readers are told of it, whole («Skied: 59%»). */
  label: string;
};

type Props = {
  /** The sport's colour: the veil, the halo, the square and the ring. */
  colour: string;
  /** The sport, for its sign in the square. */
  activity?: string;
  /** The number that counts up: a whole number… */
  count: number;
  /** …and how it is written («4.01»). */
  format: (value: number) => string;
  /** Beside the number, smaller («km»). */
  unit?: string;
  /** The number, whole, for screen readers («Distance: 4.01 km»). */
  label: string;
  /** Under the number («32 min»). */
  under?: ReactNode;
  ring?: EndRing;
  testID?: string;
};

/**
 * The card at the top of the end of an activity (TASK-523 part G1,
 * ADR-0417, the sketch the user approved on 2026-12-02): a `HeroCard` in
 * the sport's colour, its sign in a square, the number that counts and,
 * where there is one, a ring of what the number is a share of. Screen
 * readers are told the number once, whole; with «Reduce Motion» number and
 * ring are there at once.
 */
export function EndHero({
  colour,
  activity,
  count,
  format,
  unit,
  label,
  under,
  ring,
  testID = "end-hero",
}: Props) {
  return (
    <HeroCard colour={colour} testID={testID}>
      <View style={styles.body}>
        <View style={styles.words}>
          <EndSquare colour={colour} activity={activity} testID={`${testID}-square`} />
          <View accessible accessibilityLabel={label} style={styles.numberRow}>
            <CountUp
              value={count}
              format={format}
              style={styles.number}
              testID={`${testID}-number`}
            />
            {unit !== undefined && <Text style={styles.unit}>{unit}</Text>}
          </View>
          {under !== undefined && (
            <Text style={styles.under} testID={`${testID}-under`}>
              {under}
            </Text>
          )}
        </View>
        {ring !== undefined && (
          <View style={styles.ring}>
            <RingStat
              share={ring.share}
              value={ring.value}
              format={ring.format}
              colour={colour}
              label={ring.label}
              size={END_RING}
              stroke={END_RING_STROKE}
              testID={`${testID}-ring`}
            />
            <Text
              style={styles.ringWord}
              importantForAccessibility="no"
              accessibilityElementsHidden
            >
              {ring.word}
            </Text>
          </View>
        )}
      </View>
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  body: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.md,
  },
  words: {
    flex: 1,
    gap: space.sm,
  },
  square: {
    width: ICON_SQUARE,
    height: ICON_SQUARE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  numberRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.xs,
  },
  // The number people look for, read at arm's length: bold, as the
  // kilometres of a run (`font` keeps the weight for them).
  number: {
    color: color.text,
    fontSize: fontSize.display + space.md,
    fontWeight: fontWeight.bold,
    letterSpacing: font.display.letterSpacing,
    fontVariant: ["tabular-nums"],
  },
  unit: {
    color: color.textMuted,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
  },
  under: {
    ...font.body,
    color: color.textMuted,
  },
  ring: {
    alignItems: "center",
    gap: space.xs,
  },
  ringWord: {
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.semibold,
  },
});
