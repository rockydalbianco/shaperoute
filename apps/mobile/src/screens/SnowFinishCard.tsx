import type { RecordActivity } from "@shaperoute/shared-types";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { activityKey } from "../activities/activityKey";
import { distanceCount, EndHero, endColourOf } from "../activities/EndHero";
import { snowDay, snowParts } from "../activities/snowDay";
import { decimal, t } from "../i18n";
import type { FreeRun } from "../navigation/freeRun";
import { postOfTrack } from "../share/postRun";
import { SharePostButton } from "../share/SharePost";
import { DayChoices } from "../ski/DayChoices";
import { type SkiDaySection, SkiDaySections } from "../skimode/SkiDaySections";
import { SkiRuns } from "../skimode/SkiRuns";
import { profileOf } from "../sports";
import { Cascade } from "../ui/Cascade";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { KM_PER_MILE, runDistanceLabel } from "../units/format";
import { paceUnit, speedUnit } from "../units/runFormat";
import type { Units } from "../units/units";
import { NO_NUMBER, Tile, useRunNumbers } from "./RunPanel";

/**
 * The end of a day on the snow (TASK-375 part C, ADR-0319), in place of a
 * run's numbers. Skiing: the kilometres of the descents, how many, the
 * metres skied down, the top and the average speed, the lifts and the
 * time. Cross-country: the distance, the average pace, the metres climbed
 * and the time; a day on snowshoes the same (TASK-413 part C, the
 * user's «Sì, vanno bene», 2026-11-12). Their calories too (TASK-424 part C2, the user's choice
 * of 2026-11-10): downhill counted on the descents alone. In the ice blue
 * of the snow (TASK-523 part G2, ADR-0417): the kilometres at the top in its
 * hero card and, skiing, the ring of what of the day was skied; the numbers
 * under a veil of it.
 */

/** Metres a second in km/h or, with miles, in mph: "42.3". */
export function speedOf(mps: number | null, units: Units): string {
  if (mps === null) {
    return NO_NUMBER;
  }
  const kmh = mps * 3.6;
  return decimal(units === "mi" ? kmh / KM_PER_MILE : kmh);
}

function countOf(count: number | null): string {
  return count === null ? NO_NUMBER : String(count);
}

/** The share of `part` in `whole`, 0 to 1; none of nothing. */
export function shareOf(part: number, whole: number): number {
  return whole > 0 ? Math.min(1, Math.max(0, part / whole)) : 0;
}

/** A share as the ring writes it: "59%". */
export function percentOf(share: number): string {
  return `${Math.round(share * 100)}%`;
}

type Props = {
  run: FreeRun;
  /** A day on the snow, or on snowshoes (TASK-413 part C), whose numbers
   * are cross-country's. */
  activity: RecordActivity | "snowshoeing";
  /** Goes back to the day, when its track can still go on. */
  onResume?: () => void;
  /** Leaves the screen, and the day with it. Absent when «Save» and
   * «Discard» are under it (TASK-172). */
  onDone?: () => void;
};

export function SnowFinishCard({ run, activity, onResume, onDone }: Props) {
  const { track } = run;
  // The time, the pace and the metres climbed as a run's; the calories of
  // the day's own sport.
  const numbers = useRunNumbers(track, false, undefined, undefined, activity);
  const day = useMemo(() => snowDay(track), [track]);
  // Downhill the metres skied, lifts left out (src/sports).
  const skiing = profileOf(activity).skied === true;
  const shownM = skiing ? day.skiedM : track.distanceM;
  const total = runDistanceLabel(shownM, numbers.units);
  const distance = distanceCount(shownM, numbers.units);
  const speed = speedUnit(numbers.units);
  // The snow's ice blue (TASK-523 part G2); a day of mountaineering, which
  // ends here too, the road's apricot.
  const colour = endColourOf(activity) ?? color.sport.snow;
  // Of the whole day, lifts and all, what was skied (the user's «Anche altri
  // anelli», 2026-12-02).
  const skied = shareOf(day.skiedM, track.distanceM);
  // «Summary · Map · Runs» of a day of skiing (TASK-429 part B, ADR-0357).
  const [section, setSection] = useState<SkiDaySection>("summary");
  const parts = useMemo(() => (skiing ? snowParts(track) : null), [skiing, track]);
  const shown: SkiDaySection = skiing ? section : "summary";
  return (
    <View style={styles.finish}>
      {skiing && (
        <SkiDaySections section={section} onSection={setSection} colour={colour} />
      )}
      {shown === "runs" && (
        <ScrollView style={styles.runs}>
          <SkiRuns
            parts={parts ?? []}
            speedText={(mps) => `${speedOf(mps, numbers.units)} ${speed}`}
          />
        </ScrollView>
      )}
      {shown === "summary" && (
        <>
          <Cascade index={0}>
            <EndHero
              colour={colour}
              activity={activity}
              count={distance.count}
              format={distance.format}
              unit={numbers.units}
              label={
                skiing
                  ? t("Skied: {distance}", { distance: total })
                  : t("Distance: {distance}", { distance: total })
              }
              ring={
                skiing
                  ? {
                      share: skied,
                      value: Math.round(skied * 100),
                      format: (value) => `${value}%`,
                      word: t("Skied"),
                      label: t("Skied: {distance}", { distance: percentOf(skied) }),
                    }
                  : undefined
              }
              testID="snow-hero"
            />
          </Cascade>
          <Cascade index={1}>
            {skiing ? (
              <View style={styles.grid}>
                <View style={styles.tiles}>
                  <Tile
                    veil={colour}
                    label={t("Descents")}
                    value={countOf(day.descents)}
                  />
                  <Tile
                    veil={colour}
                    label={t("Vertical")}
                    value={
                      day.verticalM === null
                        ? NO_NUMBER
                        : String(Math.round(day.verticalM))
                    }
                    unit="m"
                  />
                  <Tile
                    veil={colour}
                    label={t("Top speed")}
                    value={speedOf(day.topMps, numbers.units)}
                    unit={speed}
                  />
                </View>
                <View style={styles.tiles}>
                  <Tile
                    veil={colour}
                    label={t("Avg speed")}
                    value={speedOf(day.averageMps, numbers.units)}
                    unit={speed}
                  />
                  <Tile
                    veil={colour}
                    label={t("Lifts")}
                    value={countOf(day.lifts?.length ?? null)}
                  />
                  <Tile veil={colour} label={t("Time")} value={numbers.time} />
                </View>
                {/* The whole day, descents and lifts together (TASK-406 part D2). */}
                <View style={styles.tiles}>
                  <Tile
                    veil={colour}
                    label={t("Total")}
                    value={runDistanceLabel(track.distanceM, numbers.units)}
                  />
                  {numbers.energy !== null && (
                    <Tile
                      veil={colour}
                      label={t("Calories")}
                      value={numbers.energy}
                      unit="kcal"
                      energy
                    />
                  )}
                </View>
              </View>
            ) : (
              <View style={styles.grid}>
                <View style={styles.tiles}>
                  <Tile
                    veil={colour}
                    label={t("Avg pace")}
                    value={numbers.average}
                    unit={paceUnit(numbers.units)}
                  />
                  <Tile
                    veil={colour}
                    label={t("Elev. gain")}
                    value={numbers.climb}
                    unit="m"
                  />
                  <Tile veil={colour} label={t("Time")} value={numbers.time} />
                </View>
                {numbers.energy !== null && (
                  <View style={styles.tiles}>
                    <Tile
                      veil={colour}
                      label={t("Calories")}
                      value={numbers.energy}
                      unit="kcal"
                      energy
                    />
                  </View>
                )}
              </View>
            )}
          </Cascade>
          {/* The snow and the gear of the day, sent with it at «Save». */}
          {skiing && (
            <Cascade index={2}>
              <DayChoices
                colour={colour}
                dayKey={
                  track.fixes[0] === undefined ? undefined : activityKey(track.fixes[0])
                }
              />
            </Cascade>
          )}
        </>
      )}
      <View style={styles.buttons}>
        {/* The post of the day (TASK-231): a line, as a run without a route. */}
        <SharePostButton makeRun={() => postOfTrack(track)} />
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
  // The day's parts scroll in a card that leaves the map in sight.
  runs: {
    maxHeight: 320,
  },
  grid: {
    gap: space.sm,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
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
