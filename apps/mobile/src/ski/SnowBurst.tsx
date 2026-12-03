import type { SnowType } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { useReduceMotion } from "../ui/useReduceMotion";

/** How long the snow plays, once, as it is chosen. */
export const SNOW_BURST_MS = 900;

/** A particle of the snow: where it goes from the middle of the chip, in
 * points, how big it is and its shape. */
type Particle = {
  /** From the middle of the chip at the start… */
  fromX: number;
  fromY: number;
  /** …to here at the end. */
  toX: number;
  toY: number;
  /** Width and height. */
  w: number;
  h: number;
  /** Round (a flake, a drop, a clump) or a line (the groomer's). */
  round: boolean;
  /** Turned this much as it goes, in degrees (the glint). */
  turn?: number;
  /** Grows from nothing and goes back (the glint), or only fades. */
  pulse?: boolean;
  /** Falls as it would, slow then fast (the drop, the clumps). */
  falls?: boolean;
};

/**
 * Each snow its own (the user's «Una per neve», 2026-12-03): powder a puff
 * of flakes up and out; groomed the lines of the groomer sliding by under
 * it; icy a glint at its corner; spring a drop falling; heavy clumps
 * falling, heavier. In points from the middle of the chip.
 */
export const SNOW_PARTICLES: Readonly<Record<SnowType, readonly Particle[]>> = {
  powder: [
    { fromX: 0, fromY: -6, toX: -34, toY: -30, w: 5, h: 5, round: true },
    { fromX: 0, fromY: -6, toX: -16, toY: -40, w: 4, h: 4, round: true },
    { fromX: 0, fromY: -6, toX: 4, toY: -46, w: 6, h: 6, round: true },
    { fromX: 0, fromY: -6, toX: 22, toY: -38, w: 4, h: 4, round: true },
    { fromX: 0, fromY: -6, toX: 38, toY: -26, w: 5, h: 5, round: true },
    { fromX: 0, fromY: -6, toX: -26, toY: -14, w: 3, h: 3, round: true },
    { fromX: 0, fromY: -6, toX: 30, toY: -12, w: 3, h: 3, round: true },
  ],
  groomed: [
    { fromX: -30, fromY: 26, toX: 26, toY: 26, w: 18, h: 2, round: false },
    { fromX: -38, fromY: 31, toX: 18, toY: 31, w: 18, h: 2, round: false },
    { fromX: -46, fromY: 36, toX: 10, toY: 36, w: 18, h: 2, round: false },
  ],
  icy: [
    {
      fromX: 26,
      fromY: -20,
      toX: 26,
      toY: -20,
      w: 14,
      h: 2,
      round: false,
      turn: 90,
      pulse: true,
    },
    {
      fromX: 26,
      fromY: -20,
      toX: 26,
      toY: -20,
      w: 2,
      h: 14,
      round: false,
      turn: 90,
      pulse: true,
    },
    {
      fromX: -24,
      fromY: -18,
      toX: -24,
      toY: -18,
      w: 8,
      h: 2,
      round: false,
      turn: 90,
      pulse: true,
    },
    {
      fromX: -24,
      fromY: -18,
      toX: -24,
      toY: -18,
      w: 2,
      h: 8,
      round: false,
      turn: 90,
      pulse: true,
    },
  ],
  spring: [
    { fromX: 0, fromY: 20, toX: 0, toY: 44, w: 6, h: 8, round: true, falls: true },
  ],
  heavy: [
    { fromX: -14, fromY: 20, toX: -18, toY: 50, w: 9, h: 8, round: true, falls: true },
    { fromX: 4, fromY: 20, toX: 6, toY: 56, w: 11, h: 10, round: true, falls: true },
    { fromX: 18, fromY: 20, toX: 22, toY: 46, w: 7, h: 7, round: true, falls: true },
  ],
};

type Props = {
  snow: SnowType;
  /** The sport's colour: every particle is drawn in it, so it shows in
   * both tones, on the page and on the chip. */
  colour: string;
};

/**
 * The little animation of a snow as it is chosen at the end of a day of
 * skiing (TASK-523 part G2): plays once as it is mounted, about a second,
 * over the chip and around it; a picture only, hidden from screen readers
 * and from touches. Nothing with «Reduce Motion».
 */
export function SnowBurst({ snow, colour }: Props) {
  const still = useReduceMotion();
  const [part] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) {
      return;
    }
    const play = Animated.timing(part, {
      toValue: 1,
      duration: SNOW_BURST_MS,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    play.start();
    return () => play.stop();
  }, [part, still]);
  if (still) {
    return null;
  }
  return (
    <View
      style={styles.layer}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID={`snow-burst-${snow}`}
    >
      {SNOW_PARTICLES[snow].map((p, at) => {
        // A fall is slow, then fast: little in the first half, the rest after.
        const along = p.falls
          ? part.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.15, 1] })
          : part;
        return (
          <Animated.View
            key={at}
            style={[
              styles.particle,
              {
                width: p.w,
                height: p.h,
                marginLeft: -p.w / 2,
                marginTop: -p.h / 2,
                borderRadius: p.round ? Math.max(p.w, p.h) / 2 : p.h / 2,
                backgroundColor: colour,
                opacity: p.pulse
                  ? part.interpolate({
                      inputRange: [0, 0.4, 1],
                      outputRange: [0, 1, 0],
                    })
                  : part.interpolate({
                      inputRange: [0, 0.15, 1],
                      outputRange: [0, 1, 0],
                    }),
                transform: [
                  {
                    translateX: along.interpolate({
                      inputRange: [0, 1],
                      outputRange: [p.fromX, p.toX],
                    }),
                  },
                  {
                    translateY: along.interpolate({
                      inputRange: [0, 1],
                      outputRange: [p.fromY, p.toY],
                    }),
                  },
                  {
                    rotate: part.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["0deg", `${p.turn ?? 0}deg`],
                    }),
                  },
                  {
                    scale: p.pulse
                      ? part.interpolate({
                          inputRange: [0, 0.4, 1],
                          outputRange: [0, 1.2, 0],
                        })
                      : 1,
                  },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1,
  },
  particle: {
    position: "absolute",
    left: "50%",
    top: "50%",
  },
});
