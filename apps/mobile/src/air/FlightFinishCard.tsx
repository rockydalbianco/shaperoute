import type { RecordActivity } from "@shaperoute/shared-types";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { activityKey } from "../activities/activityKey";
import { distanceCount, EndHero, EndSquare, endColourOf } from "../activities/EndHero";
import { appBody } from "../body/bodyProfile";
import { t } from "../i18n";
import { clockLabel, type FreeRun } from "../navigation/freeRun";
import { durationMs } from "../navigation/trackRecorder";
import { NO_NUMBER, Tile, useRunNumbers } from "../screens/RunPanel";
import { percentOf, shareOf, speedOf } from "../screens/SnowFinishCard";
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
import { Cascade } from "../ui/Cascade";
import { Hairline } from "../ui/Hairline";
import { runDistanceLabel } from "../units/format";
import { speedUnit } from "../units/runFormat";
import { AirspaceLogCard } from "./AirspaceLogCard";
import { FlightAnalysisPage } from "./FlightAnalysisPage";
import { FlightExport } from "./FlightExport";
import { LandingSpotButton } from "./LandingSpotButton";
import { flightNow, topSpeedMps } from "./flight";
import { flightFixesOf } from "./flightArchive";
import { FlightNoteRow } from "./FlightNoteRow";
import { FLIGHT_NOTE_ON } from "./flightNotesSwitch";
import { FLIGHT_ICONS } from "./flightIcons";
import { flightParts, flightSplit, type FlightSide } from "./flightParts";
import { FlightRecordLines } from "./FlightRecordLines";
import { FLIGHT_RECORDS_ON } from "./flightRecordsOn";
import { airTopSpeedMps, flightKcal } from "./flightSplit";
import { LANDING_SPOT_ON } from "./landingSpotSwitch";
import { phaseMarksOf } from "./phaseMarks";

/**
 * The end of a flight (TASK-305 part R2, ADR-0375), in place of a run's
 * numbers: the distance in large; under it the time of the flight, the
 * highest altitude, the metres climbed, the top speed and the calories (the
 * MET of the flight, src/sports/paragliding.ts).
 *
 * A race on foot and in the air (TASK-305 part R6b): over them the total
 * time and a line for each kind, «On foot» with its time, distance and
 * metres climbed, «In the air» with its time, distance and highest point;
 * the calories counted part by part. A flight alone shows as before.
 *
 * Under the distance, the pilot's own records the flight just beat
 * (TASK-665, behind FLIGHT_RECORDS_ON): «Your highest flight 2840 m».
 *
 * Over «Export IGC» and «Export GPX», «Flight analysis» (TASK-479 part
 * F3b) opens the page of the flight's charts, score and thermals.
 *
 * Over it, «Send my landing spot» (TASK-615, behind LANDING_SPOT_ON): the
 * track's last point to whom the pilot chooses, for the retrieve.
 *
 * Over «Flight analysis», the flight note (TASK-659, behind FLIGHT_NOTE_ON):
 * «Add a note», written even before «Save» under the flight's key; on this
 * phone only, never in the post.
 *
 * In the indigo of the air (TASK-523 part G4, ADR-0417, the sketch the
 * user approved on 2026-12-02): the distance at the top in its hero card
 * and, in a race, the ring of the time in the air of the whole (the user's
 * «Anche altri anelli»); the race's lines in one card, each kind with its
 * square; the numbers under a veil of it; «Flight analysis» a row with its
 * square. «Share», «Keep running» and «Done» stay neutral.
 */

type Props = {
  run: FreeRun;
  activity: RecordActivity;
  /** Goes back to the flight, when its track can still go on. */
  onResume?: () => void;
  /** Leaves the screen, and the flight with it. Absent when «Save» and
   * «Discard» are under it (TASK-172). */
  onDone?: () => void;
};

export function FlightFinishCard({ run, activity, onResume, onDone }: Props) {
  const { track } = run;
  const numbers = useRunNumbers(track, false, undefined, undefined, activity);
  const highest = useMemo(() => {
    const last = track.fixes[track.fixes.length - 1];
    return last === undefined ? null : flightNow(track, last.timeMs).maxAltM;
  }, [track]);
  const top = useMemo(() => topSpeedMps(track), [track]);
  // The flight whole, for «Export IGC» and «Export GPX» (TASK-479 F1).
  const fixes = useMemo(() => flightFixesOf(track), [track]);
  const [analysing, setAnalysing] = useState(false);
  const total = runDistanceLabel(track.distanceM, numbers.units);
  const parts = useMemo(() => {
    const first = track.fixes[0]?.timeMs;
    return flightParts(track, first === undefined ? [] : phaseMarksOf(first));
  }, [track]);
  const split = flightSplit(parts);
  // The airspace log looks only at the flight's parts in the air (E3).
  const airWindows = useMemo(
    () =>
      parts
        .filter((part) => part.kind === "air")
        .map((part) => ({ startMs: part.startMs, endMs: part.endMs })),
    [parts],
  );
  // A race: the speed and the time of the flight are its parts in the air.
  const flightTop = split === null ? top : airTopSpeedMps(track, parts);
  // As the records count them (TASK-665): the time to the last fix, not to
  // the touch on «Pause», and the speed to the hundredth. One flight, one time.
  const time = FLIGHT_RECORDS_ON
    ? clockLabel(Math.round(durationMs(track) / 1000) * 1000)
    : numbers.time;
  const speedShown =
    FLIGHT_RECORDS_ON && flightTop !== null
      ? Math.round(flightTop * 100) / 100
      : flightTop;
  const energy =
    split === null || numbers.energy === null
      ? numbers.energy
      : String(flightKcal(parts, appBody(), new Date().getFullYear()));
  const side = (kind: "foot" | "air", of: FlightSide) =>
    [
      clockLabel(of.movingMs),
      runDistanceLabel(of.metres, numbers.units),
      kind === "foot"
        ? of.climbM === null
          ? null
          : `+${Math.round(of.climbM)} m`
        : of.maxAltM === null
          ? null
          : `${Math.round(of.maxAltM)} m`,
    ]
      .filter((part): part is string => part !== null)
      .join(" · ");
  // The air's indigo (TASK-523 part G4).
  const colour = endColourOf(activity) ?? color.sport.air;
  const distance = distanceCount(track.distanceM, numbers.units);
  // A race: of the time on foot and in the air, the time in the air.
  const inAir =
    split === null
      ? null
      : shareOf(split.air.movingMs, split.foot.movingMs + split.air.movingMs);
  return (
    <View style={styles.finish} testID="flight-finish">
      <Cascade index={0}>
        <EndHero
          colour={colour}
          activity="paragliding"
          count={distance.count}
          format={distance.format}
          unit={numbers.units}
          label={t("Distance: {distance}", { distance: total })}
          ring={
            inAir === null
              ? undefined
              : {
                  share: inAir,
                  value: Math.round(inAir * 100),
                  format: (value) => `${value}%`,
                  word: t("In the air"),
                  // As the tiles say theirs: «In the air: 71%».
                  label: `${t("In the air")}: ${percentOf(inAir)}`,
                }
          }
          testID="flight-hero"
        />
      </Cascade>
      {FLIGHT_RECORDS_ON && (
        <FlightRecordLines
          track={track}
          highestM={highest}
          topMps={flightTop}
          split={split !== null}
          units={numbers.units}
          colour={colour}
        />
      )}
      {split !== null && (
        <Cascade index={1}>
          <View style={styles.split} testID="flight-split">
            <View style={styles.splitRow}>
              <Text style={styles.splitLabel}>{t("Total")}</Text>
              <Text style={styles.splitValue}>{time}</Text>
            </View>
            <Hairline />
            <View style={styles.splitRow}>
              <EndSquare activity="walking" testID="flight-split-foot-square" />
              <View style={styles.splitWords}>
                <Text style={styles.splitName}>{t("On foot")}</Text>
                <Text style={styles.splitDetail}>{side("foot", split.foot)}</Text>
              </View>
            </View>
            <Hairline />
            <View style={styles.splitRow}>
              <EndSquare
                colour={colour}
                activity="paragliding"
                testID="flight-split-air-square"
              />
              <View style={styles.splitWords}>
                <Text style={styles.splitName}>{t("In the air")}</Text>
                <Text style={styles.splitDetail}>{side("air", split.air)}</Text>
              </View>
            </View>
          </View>
        </Cascade>
      )}
      {/* Two to a row: «Max altitude» is cut short three abreast. A race
          says its times and climb in its lines over them: one row less, so
          «Save» and «Discard» stay on the screen under the card. */}
      <Cascade index={2} style={styles.grid}>
        {split === null ? (
          <>
            <View style={styles.tiles}>
              <Tile veil={colour} label={t("Flight time")} value={time} />
              <Tile
                veil={colour}
                label={t("Max altitude")}
                value={highest === null ? NO_NUMBER : String(highest)}
                unit="m"
              />
            </View>
            <View style={styles.tiles}>
              <Tile
                veil={colour}
                label={t("Elev. gain")}
                value={numbers.climb}
                unit="m"
              />
              <Tile
                veil={colour}
                label={t("Top speed")}
                value={speedOf(speedShown, numbers.units)}
                unit={speedUnit(numbers.units)}
              />
            </View>
          </>
        ) : (
          <View style={styles.tiles}>
            <Tile
              veil={colour}
              label={t("Max altitude")}
              value={highest === null ? NO_NUMBER : String(highest)}
              unit="m"
            />
            <Tile
              veil={colour}
              label={t("Top speed")}
              value={speedOf(speedShown, numbers.units)}
              unit={speedUnit(numbers.units)}
            />
          </View>
        )}
        {energy !== null && (
          <View style={styles.tiles}>
            <Tile
              veil={colour}
              label={t("Calories")}
              value={energy}
              unit="kcal"
              energy
            />
          </View>
        )}
      </Cascade>
      <AirspaceLogCard track={track} windows={airWindows} units={numbers.units} />
      {LANDING_SPOT_ON && <LandingSpotButton track={track} colour={colour} />}
      {FLIGHT_NOTE_ON && (
        <FlightNoteRow
          flightKey={
            track.fixes[0] === undefined ? undefined : activityKey(track.fixes[0])
          }
          removable={false}
        />
      )}
      {fixes.length >= 2 && (
        <Pressable
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          onPress={() => setAnalysing(true)}
          accessibilityRole="button"
          accessibilityLabel={t("Flight analysis")}
          testID="flight-analysis-open"
        >
          <EndSquare
            colour={colour}
            source={FLIGHT_ICONS.analysis}
            testID="flight-analysis-square"
          />
          <Text style={styles.rowText}>{t("Flight analysis")}</Text>
          <Text style={styles.arrow} importantForAccessibility="no">
            ›
          </Text>
        </Pressable>
      )}
      <FlightExport fixes={fixes} />
      <FlightAnalysisPage
        visible={analysing}
        onClose={() => setAnalysing(false)}
        fixes={fixes}
      />
      <View style={styles.buttons}>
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
  grid: {
    gap: space.sm,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  // The race's lines in one card, a thin line between two; outlined, as the
  // end sits on a sheet of the card's own colour and the square of the
  // foot is raised.
  split: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  splitRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: space.md,
  },
  splitLabel: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  splitValue: {
    flexShrink: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
    textAlign: "right",
  },
  splitWords: {
    flex: 1,
    gap: 2,
  },
  splitName: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  splitDetail: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontVariant: ["tabular-nums"],
  },
  // «Flight analysis»: a row with its square, as wide as the exports.
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    backgroundColor: color.surfaceRaised,
  },
  pressed: {
    opacity: 0.85,
  },
  rowText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  arrow: {
    color: color.textMuted,
    fontSize: fontSize.heading,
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
