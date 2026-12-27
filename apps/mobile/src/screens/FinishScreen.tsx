import type { RunActivity } from "@shaperoute/shared-types";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { distanceCount, EndHero } from "../activities/EndHero";
import { t } from "../i18n";
import { durationMs } from "../navigation/trackRecorder";
import type { ScorableRun } from "../navigation/trackStore";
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
import { minutesText } from "../units/duration";
import { runDistanceLabel } from "../units/format";
import { useUnits } from "../units/useUnits";

/**
 * The end of a run (TASK-113): over the map, which shows the run on its
 * route, how far and how long. No score: the app shows none and asks the
 * API for none (TASK-241, the user's choice).
 */

/** "32 min", "1 h 05 min": how long the run took, pauses included. */
export function durationLabel(ms: number): string {
  return minutesText(ms / 1000);
}

/** Over the map at the end of a run; of a ride, a walk or a paddle, whose
 * `activity` it is, an outing: nobody ran. */
export function FinishBanner({ activity = "running" }: { activity?: RunActivity }) {
  const ran = activity === "running";
  return (
    <View style={styles.banner}>
      <Text style={styles.bannerText}>{ran ? t("Your run") : t("Your outing")}</Text>
      <Text style={styles.message}>
        {ran
          ? t("Yellow: the route. White: what you ran.")
          : t("Yellow: the route. White: your track.")}
      </Text>
    </View>
  );
}

type Props = {
  run: ScorableRun;
  /** Leaves the screen, and the run with it. Absent when the way out is
   * not the card's: «Save» and «Discard», under it (TASK-172). */
  onDone?: () => void;
  /** Goes back to the run, when it was stopped and its route is still here. */
  onResume?: () => void;
  /** «Redo better» (TASK-451, ADR-0419), when the run left its route: the
   * same shape, distance and start in «Draw». `saves` with an account: the
   * run is saved first, as «Save» saves it. */
  redo?: { saves: boolean; onPress: () => void };
};

export function FinishCard({ run, onDone, onResume, redo }: Props) {
  // How far in the app's units (TASK-182): "4.01 km" or "2.49 mi", as at
  // the end of a run without a route.
  const units = useUnits();
  const distance = distanceCount(run.track.distanceM, units);
  const time = durationLabel(durationMs(run.track));
  // The road's apricot (TASK-523 part G1): the distance large, in the hero
  // of the end, and how long under it.
  return (
    <View style={styles.card}>
      <Cascade index={0}>
        <EndHero
          colour={color.section.draw}
          activity={run.activity}
          count={distance.count}
          format={distance.format}
          unit={units}
          label={t("Distance: {distance}", {
            distance: runDistanceLabel(run.track.distanceM, units),
          })}
          under={time}
        />
      </Cascade>
      <Cascade index={1} style={styles.buttons}>
        {/* The post of the run (TASK-231); it never has the score (TASK-241). */}
        <SharePostButton
          makeRun={() => postOfTrack(run.track, run.activity, run.rotation_deg)}
        />
        {onResume && (
          <Pressable
            style={styles.button}
            onPress={onResume}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{t("Keep running")}</Text>
          </Pressable>
        )}
        {redo && (
          <Pressable
            style={styles.button}
            onPress={redo.onPress}
            accessibilityRole="button"
            accessibilityLabel={t(
              redo.saves
                ? "Save the run and draw the same shape again"
                : "Draw the same shape again",
            )}
          >
            <Text style={styles.buttonText}>
              {t(redo.saves ? "Save & redo" : "Redo@@run")}
            </Text>
          </Pressable>
        )}
        {onDone && (
          <Pressable style={styles.button} onPress={onDone} accessibilityRole="button">
            <Text style={styles.buttonText}>{t("Done")}</Text>
          </Pressable>
        )}
      </Cascade>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flex: 1,
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  bannerText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  card: {
    gap: space.md,
  },
  message: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  // Share, Keep running and Save & redo do not fit one line on a phone
  // (TASK-451): the row wraps, from the right.
  buttons: {
    flexDirection: "row",
    flexWrap: "wrap",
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
