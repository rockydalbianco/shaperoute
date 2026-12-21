import type { SnowType } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Animated, Easing, type ImageSourcePropType, StyleSheet } from "react-native";

import { useReduceMotion } from "../ui/useReduceMotion";
import { SNOW_BURST_MS } from "./SnowBurst";

/** The sign in a snow's chip, beside its word. */
export const SNOW_SIGN = 18;

/** How a sign moves as its snow is chosen. */
type Motion = "spin" | "slide" | "twinkle" | "turn" | "bounce";

/**
 * The sign of each snow (the user's «Un segno in ogni neve», 2026-12-03):
 * Lucide's snowflake for powder, sparkles for icy, the sun for spring snow
 * (ISC, `assets/ui/icons/LICENSE-lucide.txt`); MuW's own for groomed (the
 * corduroy lines on a slope) and heavy (snowballs in a heap), drawn as
 * Lucide draws. White, coloured by `tintColor`.
 */
export const SNOW_SIGNS: Readonly<
  Record<SnowType, { source: ImageSourcePropType; motion: Motion }>
> = {
  powder: { source: require("../../assets/ui/icons/snowflake.png"), motion: "spin" },
  groomed: {
    source: require("../../assets/ui/icons/groomed-lines.png"),
    motion: "slide",
  },
  icy: { source: require("../../assets/ui/icons/sparkles.png"), motion: "twinkle" },
  spring: { source: require("../../assets/ui/icons/sun.png"), motion: "turn" },
  heavy: { source: require("../../assets/ui/icons/snow-clumps.png"), motion: "bounce" },
};

type Props = {
  snow: SnowType;
  /** The colour of the chip's word. */
  tint: string;
  /** Moves once as it is mounted: its snow was just chosen. */
  moving: boolean;
};

/**
 * The sign inside a snow's chip at the end of a day of skiing (TASK-523
 * part G2): still beside the word; as the snow is chosen, it moves its own
 * way once, with the snow's burst around the chip (`SnowBurst`): the
 * snowflake spins, the groomer's lines slide, the sparkles twinkle, the sun
 * turns, the snowballs drop and bounce. A picture only: the word says it.
 * Still with «Reduce Motion».
 */
export function SnowSign({ snow, tint, moving }: Props) {
  const still = useReduceMotion();
  // At its end every motion is at rest: a sign that does not move stays
  // there, where it sits beside its word.
  const [part] = useState(() => new Animated.Value(moving ? 0 : 1));
  const { source, motion } = SNOW_SIGNS[snow];
  const plays = moving && !still;
  useEffect(() => {
    if (!plays) {
      part.setValue(1);
      return;
    }
    const play = Animated.timing(part, {
      toValue: 1,
      duration: SNOW_BURST_MS,
      easing: motion === "bounce" ? Easing.bounce : Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    play.start();
    return () => play.stop();
  }, [part, plays, motion]);
  const pulse = part.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [1, 1.35, 1],
  });
  const transform =
    motion === "spin"
      ? [
          {
            rotate: part.interpolate({
              inputRange: [0, 1],
              outputRange: ["0deg", "360deg"],
            }),
          },
          { scale: pulse },
        ]
      : motion === "slide"
        ? [
            {
              translateX: part.interpolate({
                inputRange: [0, 0.3, 0.65, 1],
                outputRange: [0, -5, 5, 0],
              }),
            },
          ]
        : motion === "twinkle"
          ? [
              {
                scale: part.interpolate({
                  inputRange: [0, 0.25, 0.5, 0.75, 1],
                  outputRange: [1, 1.4, 1, 1.4, 1],
                }),
              },
            ]
          : motion === "turn"
            ? [
                {
                  rotate: part.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", "90deg"],
                  }),
                },
                { scale: pulse },
              ]
            : [
                {
                  translateY: part.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-8, 0],
                  }),
                },
              ];
  const opacity =
    motion === "twinkle"
      ? part.interpolate({
          inputRange: [0, 0.25, 0.5, 0.75, 1],
          outputRange: [1, 0.5, 1, 0.5, 1],
        })
      : 1;
  return (
    <Animated.Image
      source={source}
      style={[styles.sign, { tintColor: tint, opacity, transform }]}
      importantForAccessibility="no"
      accessibilityElementsHidden
      testID={`snow-sign-${snow}`}
    />
  );
}

const styles = StyleSheet.create({
  sign: {
    width: SNOW_SIGN,
    height: SNOW_SIGN,
  },
});
