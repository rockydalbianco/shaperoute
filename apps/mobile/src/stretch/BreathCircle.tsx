import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { useReduceMotion } from "../ui/useReduceMotion";

/**
 * The breath's circle (TASK-531 part D, ADR-0426): in a sequence held one
 * breath a pose, a soft circle behind the clock grows while breathing in
 * and shrinks while breathing out, so the breath can be followed without
 * reading. Its colour is the accent, faint; it is a picture only, the words
 * «Breathe in» and «Breathe out» say the same.
 *
 * It starts each breath from its own size again, stops where it is on a
 * pause and goes on from there for the seconds the breath still has. With
 * «Reduce Motion» on it stays still, at its size for the breath.
 */

/** The circle breathed out, as a share of its size breathed in. */
export const BREATH_SMALL = 0.6;
/** How much the circle shows: a faint wash of the accent. */
const BREATH_OPACITY = 0.18;

type Props = {
  /** Breathing in or out. */
  breath: "in" | "out";
  /** What breath this is: a new one starts the circle again. */
  breathKey: string | number;
  /** Whether the breath is going on: not on a pause. */
  running: boolean;
  /** The seconds this breath still has. */
  secondsLeft: number;
  /** The circle's size breathed in, in points. */
  size: number;
};

export function BreathCircle({ breath, breathKey, running, secondsLeft, size }: Props) {
  const reduced = useReduceMotion();
  const from = breath === "in" ? BREATH_SMALL : 1;
  const to = breath === "in" ? 1 : BREATH_SMALL;
  const [scale] = useState(() => new Animated.Value(from));
  const started = useRef<string | number | null>(null);
  // Read when the circle (re)starts, not followed second by second.
  const left = useRef(secondsLeft);
  useEffect(() => {
    left.current = secondsLeft;
  }, [secondsLeft]);

  useEffect(() => {
    if (started.current !== breathKey) {
      started.current = breathKey;
      scale.setValue(reduced ? to : from);
    }
    if (!running || reduced) {
      if (reduced) {
        scale.setValue(to);
      }
      return;
    }
    const animation = Animated.timing(scale, {
      toValue: to,
      duration: Math.max(0, left.current) * 1000,
      easing: Easing.inOut(Easing.sin),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [breathKey, from, to, running, reduced, scale]);

  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID="stretch-breath"
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          marginLeft: -size / 2,
          marginTop: -size / 2,
          transform: [{ scale }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  circle: {
    position: "absolute",
    left: "50%",
    top: "50%",
    backgroundColor: color.accent,
    opacity: BREATH_OPACITY,
  },
});
