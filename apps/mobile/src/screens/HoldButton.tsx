import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { buttonGlass } from "../ui/buttonGlass";
import { litGlass } from "../ui/litGlass";
import { useGlassMode } from "../ui/useGlassMode";
import { useReduceMotion } from "../ui/useReduceMotion";

/** How long «Stop» is held to end the run, in milliseconds: long enough
 * that a hand brushing the screen while running does not end it. */
export const HOLD_STOP_MS = 1000;

/** The round buttons of the run: as wide as a thumb, and then some. */
export const ROUND_BUTTON = 72;

/** The ring of a docked «Stop»: its line, and the air inside it. */
const RING_LINE = 4;
const RING_GAP = 3;
/** The side of a docked «Stop», its ring included. */
export const RING_SIZE = ROUND_BUTTON + 2 * (RING_LINE + RING_GAP);

/** With «Reduce Motion» the ring does not turn: it stands at each of these
 * shares of the hold in turn. */
const STILL_STEPS = 4;

/**
 * «Stop», to hold (TASK-169): a tap does nothing but say so, a hold of
 * HOLD_STOP_MS ends the run. The button fills while it is held. On the
 * glass it is a circle of veiled glass (TASK-561, ADR-0441).
 *
 * `docked` (TASK-690): on the glass dock a ring round the button fills in
 * place of the button itself, and the words take the full text colour. The
 * hold is the same: its time, and letting go before the end does nothing.
 */
export function HoldButton({
  onHeld,
  docked = false,
}: {
  onHeld: () => void;
  docked?: boolean;
}) {
  const mode = useGlassMode();
  const face = docked ? litGlass(mode, "round") : buttonGlass(mode, "round");
  const [fill] = useState(() => new Animated.Value(0));
  const [tapped, setTapped] = useState(false);
  const still = useReduceMotion() && docked;
  const steps = useRef<ReturnType<typeof setInterval> | null>(null);

  function endSteps() {
    if (steps.current !== null) {
      clearInterval(steps.current);
      steps.current = null;
    }
  }
  useEffect(() => endSteps, []);

  function hold() {
    if (still) {
      endSteps();
      let step = 1;
      fill.setValue(step / STILL_STEPS);
      steps.current = setInterval(() => {
        step += 1;
        fill.setValue(Math.min(1, step / STILL_STEPS));
        if (step >= STILL_STEPS) {
          endSteps();
        }
      }, HOLD_STOP_MS / STILL_STEPS);
      return;
    }
    Animated.timing(fill, {
      toValue: 1,
      duration: HOLD_STOP_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }

  function release() {
    endSteps();
    fill.stopAnimation();
    fill.setValue(0);
  }

  const button = (
    <Pressable
      style={[styles.button, face]}
      testID="stop-button"
      delayLongPress={HOLD_STOP_MS}
      onPressIn={hold}
      onPressOut={release}
      onPress={() => setTapped(true)}
      onLongPress={() => {
        release();
        onHeld();
      }}
      accessibilityRole="button"
      accessibilityLabel={t("Stop")}
      accessibilityHint={t("Hold to end the run")}
    >
      {!docked && (
        <Animated.View
          testID="stop-fill"
          style={[styles.fill, { transform: [{ scale: fill }] }]}
        />
      )}
      <View style={styles.square} />
    </Pressable>
  );
  return (
    <View style={styles.box}>
      {docked ? (
        <View style={styles.ringBox}>
          <HoldRing fill={fill} />
          {button}
        </View>
      ) : (
        button
      )}
      <Text
        style={[styles.label, docked && styles.labelDocked]}
        numberOfLines={2}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={LABEL_GROWS}
      >
        {tapped ? t("Hold to stop") : t("Stop")}
      </Text>
    </View>
  );
}

/**
 * The ring that fills clockwise from the top as `fill` goes from 0 to 1:
 * two half rings, each turned into its own half of the circle, the right
 * one first. Only turns, so the native driver moves it.
 */
function HoldRing({ fill }: { fill: Animated.Value }) {
  const right = fill.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ["-180deg", "0deg", "0deg"],
  });
  const left = fill.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ["-180deg", "-180deg", "0deg"],
  });
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.ringTrack} />
      <View style={[styles.ringHalf, styles.ringRight]}>
        <Animated.View
          testID="stop-ring"
          style={[
            styles.ringTurn,
            styles.turnRight,
            { transform: [{ rotate: right }] },
          ]}
        >
          <View style={[styles.ringArc, styles.arcRight]} />
        </Animated.View>
      </View>
      <View style={[styles.ringHalf, styles.ringLeft]}>
        <Animated.View
          testID="stop-ring-end"
          style={[styles.ringTurn, styles.turnLeft, { transform: [{ rotate: left }] }]}
        >
          <View style={[styles.ringArc, styles.arcLeft]} />
        </Animated.View>
      </View>
    </View>
  );
}

/** The words under «Stop»: as wide as the button and a little more, two
 * lines kept for them, so «Hold to stop» moves nothing around it
 * (TASK-511). */
const LABEL_WIDTH = ROUND_BUTTON + 2 * space.lg;
const LABEL_LINE = Math.round(fontSize.small * 1.3);
/** The label's box has a fixed height, so the button never moves: larger text
 * than this did not fit in it, and iOS drew nothing at all. */
const LABEL_GROWS = 1.3;

const styles = StyleSheet.create({
  box: {
    width: LABEL_WIDTH,
    alignItems: "center",
    gap: space.xs,
  },
  button: {
    width: ROUND_BUTTON,
    height: ROUND_BUTTON,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  // What ends a run is not yellow: that is the route's (ADR-0046).
  fill: {
    position: "absolute",
    width: ROUND_BUTTON,
    height: ROUND_BUTTON,
    borderRadius: radius.pill,
    backgroundColor: color.warning,
  },
  square: {
    width: space.xl,
    height: space.xl,
    borderRadius: space.xs,
    backgroundColor: color.text,
  },
  label: {
    width: LABEL_WIDTH,
    height: 2 * LABEL_LINE,
    color: color.textMuted,
    fontSize: fontSize.small,
    lineHeight: LABEL_LINE,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  labelDocked: {
    color: color.text,
  },
  ringBox: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  ringTrack: {
    ...StyleSheet.absoluteFill,
    borderRadius: RING_SIZE / 2,
    borderWidth: RING_LINE,
    borderColor: color.border,
  },
  // Each half of the circle shows only what is turned into it.
  ringHalf: {
    position: "absolute",
    top: 0,
    width: RING_SIZE / 2,
    height: RING_SIZE,
    overflow: "hidden",
  },
  ringRight: {
    right: 0,
  },
  ringLeft: {
    left: 0,
  },
  // As big as the ring, so it turns round the ring's middle.
  ringTurn: {
    position: "absolute",
    top: 0,
    width: RING_SIZE,
    height: RING_SIZE,
  },
  turnRight: {
    right: 0,
  },
  turnLeft: {
    left: 0,
  },
  // Half a ring: a box as wide as half the circle, round on one side.
  ringArc: {
    position: "absolute",
    top: 0,
    width: RING_SIZE / 2,
    height: RING_SIZE,
    borderWidth: RING_LINE,
    borderColor: color.warning,
  },
  arcRight: {
    right: 0,
    borderLeftWidth: 0,
    borderTopRightRadius: RING_SIZE / 2,
    borderBottomRightRadius: RING_SIZE / 2,
  },
  arcLeft: {
    left: 0,
    borderRightWidth: 0,
    borderTopLeftRadius: RING_SIZE / 2,
    borderBottomLeftRadius: RING_SIZE / 2,
  },
});
