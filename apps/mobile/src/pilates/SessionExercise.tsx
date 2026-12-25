import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { BodyFigure } from "../figure/BodyFigure";
import { t } from "../i18n";
import { BreathCircle } from "../stretch/BreathCircle";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { PAUSE_SIGN, PLAY_SIGN } from "../ui/CloseButton";
import { Tap } from "../ui/Tap";
import { MOTIONS } from "./motions";
import type { BreathNow } from "./sessionRun";
import type { SessionStep } from "./sessions";
import { exerciseName, guideLine, SCREEN } from "./texts";

const BACK_SIGN = require("../../assets/ui/icons/chevron-left.png");

const FIGURE_SHARE = 0.34;
const FIGURE_MAX = 320;
/** Below this height of the phone the count is written smaller. */
const SHORT_PHONE = 700;
const BREATH_SIZE = 48;
const SIDE_BUTTON = 56;
const MAIN_BUTTON = 76;
const SIGN = 26;

/**
 * An exercise going on (TASK-676 part D1, the sketch the user approved): the
 * figure, the repetition it is at, and the breath with one line that guides
 * it. The count follows the figure: the app does not see who does it. While
 * one turns to the other side the figure stands still, already turned round.
 */
export function SessionExercise({
  step,
  side,
  turning,
  paused,
  rep,
  breath,
  nextKey,
  onPrevious,
  onPauseOrResume,
  onNext,
}: {
  step: SessionStep;
  side: 0 | 1;
  turning: boolean;
  paused: boolean;
  /** The repetition going on, from 1. */
  rep: number;
  breath: BreathNow;
  /** The exercise after this one; null on the last. */
  nextKey: string | null;
  onPrevious: () => void;
  onPauseOrResume: () => void;
  onNext: () => void;
}) {
  const { height } = useWindowDimensions();
  const { exercise, reps } = step;
  const motion = MOTIONS[exercise.key];
  const moving = !turning && !paused;
  return (
    <>
      {motion !== undefined && (
        <BodyFigure
          // The other side is another start of the figure, with its count.
          key={side}
          pose={motion}
          height={Math.min(FIGURE_MAX, height * FIGURE_SHARE)}
          mirrored={side === 1}
          breathing={moving}
          breathMs={exercise.repMs}
          testID="pilates-figure"
        />
      )}
      <View>
        <Text style={styles.name} accessibilityRole="header">
          {exerciseName(exercise.key)}
        </Text>
        {exercise.sides === 2 && (
          <Text style={styles.side}>
            {side === 0 ? t("Right side") : t("Left side")}
          </Text>
        )}
      </View>
      <View
        style={styles.count}
        accessible
        accessibilityLabel={`${t("Reps")}: ${t("{index} of {total}", {
          index: rep,
          total: reps,
        })}`}
      >
        <Text style={[styles.rep, height < SHORT_PHONE && styles.repShort]}>
          {rep}
          <Text style={styles.of}>{` / ${reps}`}</Text>
        </Text>
        <Text style={styles.label}>{t("Reps")}</Text>
      </View>
      {turning ? (
        <Text style={styles.turn}>{t("Switch sides")}</Text>
      ) : (
        <View style={styles.breath}>
          <View style={styles.circle}>
            <BreathCircle
              breath={breath.way}
              breathKey={breath.key}
              running={!paused}
              secondsLeft={breath.secondsLeft}
              size={BREATH_SIZE}
            />
          </View>
          <View style={styles.guide}>
            <Text style={styles.way}>
              {breath.way === "in" ? t("Breathe in") : t("Breathe out")}
            </Text>
            <Text style={styles.label}>{guideLine(exercise.key, breath.way)}</Text>
          </View>
        </View>
      )}
      <View style={styles.controls}>
        <Tap
          style={styles.button}
          onPress={onPrevious}
          accessibilityRole="button"
          accessibilityLabel={t(SCREEN.previous)}
        >
          <Image
            source={BACK_SIGN}
            style={styles.sign}
            accessibilityIgnoresInvertColors
          />
        </Tap>
        <Tap
          style={[styles.button, styles.main]}
          onPress={onPauseOrResume}
          accessibilityRole="button"
          accessibilityLabel={paused ? t("Resume") : t("Pause")}
        >
          <Image
            source={paused ? PLAY_SIGN : PAUSE_SIGN}
            style={[styles.sign, styles.mainSign]}
            accessibilityIgnoresInvertColors
          />
        </Tap>
        <Tap
          style={styles.button}
          onPress={onNext}
          accessibilityRole="button"
          accessibilityLabel={t("Next")}
        >
          <Image
            source={BACK_SIGN}
            style={[styles.sign, styles.onward]}
            accessibilityIgnoresInvertColors
          />
        </Tap>
      </View>
      <Text style={styles.next}>
        {nextKey === null
          ? " "
          : t("Next: {exercise}", { exercise: exerciseName(nextKey) ?? "" })}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  name: {
    ...font.title,
    color: color.text,
    textAlign: "center",
  },
  side: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
    textAlign: "center",
  },
  count: {
    alignItems: "center",
  },
  rep: {
    color: color.text,
    fontSize: fontSize.hero,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  repShort: {
    fontSize: fontSize.display,
  },
  of: {
    color: color.textMuted,
    fontSize: fontSize.title,
    fontWeight: fontWeight.medium,
  },
  label: {
    ...font.body,
    color: color.textMuted,
  },
  // As high as the breath it stands for: nothing jumps on a turn.
  turn: {
    ...font.heading,
    color: color.text,
    textAlign: "center",
    textAlignVertical: "center",
    minHeight: BREATH_SIZE,
  },
  breath: {
    minHeight: BREATH_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  circle: {
    width: BREATH_SIZE,
    height: BREATH_SIZE,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  guide: {
    flexShrink: 1,
  },
  way: {
    ...font.heading,
    color: color.text,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
  },
  button: {
    width: SIDE_BUTTON,
    height: SIDE_BUTTON,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  main: {
    width: MAIN_BUTTON,
    height: MAIN_BUTTON,
    borderColor: color.text,
    backgroundColor: color.text,
  },
  sign: {
    width: SIGN,
    height: SIGN,
    tintColor: color.text,
  },
  mainSign: {
    tintColor: color.background,
  },
  onward: {
    transform: [{ scaleX: -1 }],
  },
  next: {
    ...font.body,
    color: color.textMuted,
    textAlign: "center",
  },
});
