import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../i18n";
import type { FreeRun } from "../navigation/freeRun";
import { Tile, unitOf, useRunNumbers } from "../screens/RunPanel";
import { postOfTrack } from "../share/postRun";
import { SharePostButton } from "../share/SharePost";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { runDistanceLabel } from "../units/format";
import { NM_UNIT, waterNumbers } from "./waterNumbers";
import { countsWaves, type WaterSport } from "./waterSport";

/**
 * The end of an outing on the water (TASK-533 part B, ADR-0428), in place
 * of a run's numbers. Under sail, on a windsurf and with a kite: the
 * distance (a boat's in nautical miles), the top speed held ten seconds and
 * the average speed in knots, the time. A surf session: its waves, the
 * longest, the top speed and the time in the water, and the words that say
 * the waves are an estimate (the user's, 2026-12-02). Their calories too.
 */

/** The words under a surf session's numbers: the user's, 2026-12-02. */
export const WAVES_ESTIMATE = tLater(
  "Waves are counted from your GPS track: an estimate. Keep your phone on you, in a waterproof case.",
);

type Props = {
  run: FreeRun;
  activity: WaterSport;
  /** Goes back to the outing, when its track can still go on. */
  onResume?: () => void;
  /** Leaves the screen, and the outing with it. Absent when «Save» and
   * «Discard» are under it (TASK-172). */
  onDone?: () => void;
};

export function WaterEnd({ run, activity, onResume, onDone }: Props) {
  const { track } = run;
  // The time and the average speed as the recording's; the calories of the
  // outing's own sport.
  const numbers = useRunNumbers(track, false, undefined, undefined, activity);
  const water = useMemo(
    () => waterNumbers(activity, track, numbers.units),
    [activity, track, numbers.units],
  );
  const surf = countsWaves(activity);
  const total =
    water.nauticalMiles !== null
      ? `${water.nauticalMiles} ${NM_UNIT}`
      : runDistanceLabel(track.distanceM, numbers.units);
  const calories = numbers.energy !== null && (
    <Tile label={t("Calories")} value={numbers.energy} unit="kcal" energy />
  );
  return (
    <View style={styles.finish} testID="water-end">
      {surf ? (
        <>
          {/* Two to a row: «Longest wave» and «Time in the water» are cut
              short three abreast. */}
          <View style={styles.tiles}>
            <Tile label={t("Waves")} value={water.waves ?? ""} />
            <Tile label={t("Longest wave")} value={water.longestWave ?? ""} unit="m" />
          </View>
          <View style={styles.tiles}>
            <Tile
              label={t("Top speed")}
              value={water.topSpeed}
              unit={water.speedUnit}
            />
            <Tile label={t("Time in the water")} value={numbers.time} />
          </View>
          <View style={styles.tiles}>
            <Tile label={t("Distance")} value={total} />
            {calories}
          </View>
          <Text style={styles.note}>{t(WAVES_ESTIMATE)}</Text>
        </>
      ) : (
        <>
          <Text
            style={styles.total}
            accessibilityLabel={t("Distance: {distance}", { distance: total })}
          >
            {total}
          </Text>
          <View style={styles.tiles}>
            <Tile
              label={t("Top speed")}
              value={water.topSpeed}
              unit={water.speedUnit}
            />
            <Tile
              label={t("Avg speed")}
              value={numbers.average}
              unit={unitOf(numbers)}
            />
            <Tile label={t("Time")} value={numbers.time} />
          </View>
          {calories && <View style={styles.tiles}>{calories}</View>}
        </>
      )}
      <View style={styles.buttons}>
        {/* The post of the outing (TASK-231): a line, as a run without a route. */}
        <SharePostButton makeRun={() => postOfTrack(track, run.activity)} />
        {onResume && (
          <Pressable
            style={styles.button}
            onPress={onResume}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{t("Keep running")}</Text>
          </Pressable>
        )}
        {onDone && (
          <Pressable style={styles.button} onPress={onDone} accessibilityRole="button">
            <Text style={styles.buttonText}>{t("Done")}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  finish: {
    gap: space.md,
  },
  total: {
    color: color.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  buttons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space.sm,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
