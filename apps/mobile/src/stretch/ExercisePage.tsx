import { type ReactNode, useEffect, useState } from "react";
import {
  Modal,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { t, tPlural } from "../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
  tracking,
} from "../theme/tokens";
import { CloseButton, PAUSE_SIGN, PLAY_SIGN, RoundIconButton } from "../ui/CloseButton";
import { SectionHeader } from "../ui/SectionHeader";
import { Tap } from "../ui/Tap";
import { sanskritName } from "../yoga/sanskrit";
import { isMove } from "./allExercises";
import { categoryName } from "./categoryText";
import { PoseFigure } from "./CategoryTile";
import { DotRing, litDots } from "./DotRing";
import type { Exercise } from "./exercises";
import { goodFor } from "./goodFor";
import { clockLabel, StretchScreen, TICK_MS } from "./StretchScreen";

/** How long a breath in, or out, is said for, in seconds. */
export const BREATH_S = 4;
/** «Try it»: how long, in minutes. */
export const TRY_MINUTES = 1;
/** The ring's side and the figure's height in it, in points. */
const RING = 260;
const FIGURE = 150;

type Props = {
  /** The exercise, with the time it has in the routine it was opened from. */
  exercise: Exercise;
  /** The colour of the category it was opened from. */
  tint: string;
  onClose: () => void;
};

/** The exercise for one minute: half a minute a side when it has two. */
export function tryOf(exercise: Exercise): Exercise {
  const whole = TRY_MINUTES * 60;
  return { ...exercise, seconds: exercise.sides ? whole / 2 : whole };
}

/**
 * An exercise's page (TASK-520 part E, ADR-0415), opened from a row of a
 * category's page: the figure doing it again and again inside a ring of
 * dots that go out with the seconds, the time in large, the side and the
 * breath, a pause; then what it is in three boxes (its hold, its sides,
 * where it is done), how to do it, what it is good for, and «Try it», the
 * exercise alone for a minute on the stretching screen. The page shows; it
 * keeps no session. At the end of its time it begins again, on the other
 * side when it has two.
 *
 * It opens still, the figure in its pose and the time full (TASK-535 part
 * B, U9): ▶ starts it. The figure stays still with «Reduce Motion» on.
 *
 * A yoga pose has its Sanskrit name on a small line under the name
 * (TASK-531 part A, ADR-0426): the same in every language, and only where
 * there is one.
 */
export function ExercisePage({ exercise, tint, onClose }: Props) {
  // The seconds left of this side, and which side it is.
  const [{ left, side }, setClock] = useState({ left: exercise.seconds, side: 0 });
  const [playing, setPlaying] = useState(false);
  const [trying, setTrying] = useState(false);
  useEffect(() => {
    if (!playing || trying) {
      return;
    }
    const timer = setInterval(() => {
      setClock((now) =>
        now.left > 0
          ? { ...now, left: now.left - 1 }
          : // Again from the top, on the other side when it has two.
            { left: exercise.seconds, side: exercise.sides ? 1 - now.side : 0 },
      );
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [exercise.seconds, exercise.sides, playing, trying]);

  const move = isMove(exercise);
  const elapsed = exercise.seconds - left;
  const breath =
    Math.floor(elapsed / BREATH_S) % 2 === 1 ? t("Breathe out") : t("Breathe in");
  const sideLabel = exercise.sides
    ? side === 0
      ? t("Right side")
      : t("Left side")
    : null;
  // A movement has its own pace: no breath to follow.
  const under = [sideLabel, move ? null : breath].filter(Boolean).join(" · ");
  const where =
    exercise.position === "floor"
      ? t("Floor")
      : exercise.position === "chair"
        ? t("Chair")
        : t("Standing");
  const boxes = [
    { label: t("Hold"), value: t("{seconds} s", { seconds: exercise.seconds }) },
    { label: t("Sides"), value: exercise.sides ? t("Both") : t("One") },
    { label: t("Position"), value: where },
  ];
  const toggle = playing ? t("Pause") : t("Play@@timer");
  const sanskrit = sanskritName(exercise.key);

  return (
    <StretchModal onClose={onClose}>
      <View style={styles.page} testID="stretch-exercise">
        <SafeTop style={styles.bar}>
          <CloseButton onPress={onClose} testID="stretch-exercise-close" />
        </SafeTop>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.names}>
            <Text style={styles.title} accessibilityRole="header">
              {t(exercise.name)}
            </Text>
            {sanskrit !== undefined && (
              <Text style={styles.sanskrit} testID="stretch-exercise-sanskrit">
                {sanskrit}
              </Text>
            )}
          </View>
          <View style={styles.stage}>
            <DotRing
              size={RING}
              lit={litDots(left, exercise.seconds)}
              tint={tint}
              testID="stretch-ring"
            >
              <PoseFigure
                exercise={exercise}
                height={FIGURE}
                breathing={playing}
                mirrored={side === 1}
                // In its pose at once, with no rise from standing (TASK-535 B).
                still
              />
            </DotRing>
          </View>
          <View style={styles.time}>
            <Text
              style={styles.clock}
              accessibilityRole="timer"
              accessibilityLabel={tPlural(
                left,
                "{count} second left",
                "{count} seconds left",
              )}
              testID="stretch-exercise-clock"
            >
              {clockLabel(left)}
            </Text>
            <RoundIconButton
              sign={playing ? PAUSE_SIGN : PLAY_SIGN}
              label={toggle}
              onPress={() => setPlaying((on) => !on)}
              testID="stretch-exercise-toggle"
            />
          </View>
          {under !== "" && (
            <Text
              style={[styles.under, { color: tint }]}
              testID="stretch-exercise-under"
            >
              {under}
            </Text>
          )}

          <View style={styles.boxes}>
            {boxes.map((box) => (
              <View
                key={box.label}
                style={styles.box}
                accessible
                accessibilityLabel={`${box.label}: ${box.value}`}
              >
                <Text style={styles.boxLabel}>{box.label}</Text>
                <Text style={styles.boxValue}>{box.value}</Text>
              </View>
            ))}
          </View>

          <SectionHeader title={t("How to").toUpperCase()} />
          <Text style={styles.howTo}>{t(exercise.howTo)}</Text>

          <SectionHeader title={t("Good for").toUpperCase()} />
          <View style={styles.chips} testID="stretch-good-for">
            {goodFor(exercise.key).map((key) => (
              <View key={key} style={styles.chip}>
                <Text style={styles.chipText}>{categoryName(key)}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.stop}>{t("Stop if it hurts.")}</Text>
        </ScrollView>
        <View style={styles.foot}>
          <Tap
            style={styles.start}
            onPress={() => setTrying(true)}
            accessibilityRole="button"
            testID="stretch-exercise-try"
          >
            <Text style={styles.startText}>
              {t("Try it · {minutes} min", { minutes: TRY_MINUTES })}
            </Text>
          </Tap>
        </View>
        {trying && (
          <StretchScreen
            exercises={[tryOf(exercise)]}
            onLeave={() => setTrying(false)}
          />
        )}
      </View>
    </StretchModal>
  );
}

/**
 * A stretching page that slides up (TASK-540, O21): a Modal with its own
 * edges, so `SafeTop` knows the phone's status bar. As
 * `MorningStretchSetting`: a page opened from a tab's page gets a frame
 * whose top is 0.
 */
export function StretchModal({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {children}
      </SafeAreaProvider>
    </Modal>
  );
}

/**
 * The top of a stretching page (TASK-540, O21): it starts under the
 * phone's status bar, whatever its height, not at a fixed 48 points that
 * left the ✕ under the Dynamic Island.
 */
export function SafeTop({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return <View style={[style, { paddingTop: insets.top + space.sm }]}>{children}</View>;
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    paddingHorizontal: space.lg,
    alignItems: "flex-end",
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.xl,
  },
  names: {
    gap: space.xs,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  sanskrit: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontStyle: "italic",
  },
  stage: {
    alignItems: "center",
  },
  time: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.lg,
  },
  clock: {
    color: color.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  under: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  boxes: {
    flexDirection: "row",
    gap: space.sm,
  },
  box: {
    flex: 1,
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  boxLabel: {
    color: color.textMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: tracking.label,
    textTransform: "uppercase",
  },
  boxValue: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  howTo: {
    color: color.text,
    fontSize: fontSize.body,
    lineHeight: fontSize.body * 1.45,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  chipText: {
    color: color.text,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.medium,
  },
  stop: {
    marginTop: space.sm,
    color: color.textFaint,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  foot: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xxl,
    backgroundColor: color.background,
  },
  start: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  startText: {
    color: color.onAccent,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
});
