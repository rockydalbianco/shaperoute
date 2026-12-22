import { type Ref, useMemo, useState } from "react";
import {
  Animated,
  Easing,
  type GestureResponderEvent,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  type View,
  type ViewStyle,
} from "react-native";

import { motion } from "../theme/tokens";
import { type SpringName, springTo } from "./motion";
import { useReduceMotion } from "./useReduceMotion";

type Props = Omit<PressableProps, "style"> & {
  /** The Pressable itself, for a caller that measures or scrolls to it. */
  ref?: Ref<View>;
  /**
   * The control's own look. Its opacity is kept, and the press dims from
   * there (TASK-675); a `transform` is not, the press's scale takes its place.
   * An opacity that moves must run on the native driver, as the press does.
   */
  style?: StyleProp<ViewStyle>;
  /** How small it gets under the finger: `motion.pressScale` unless told. */
  pressScale?: number;
  /** The spring it comes back on: `snappy` unless told. */
  settle?: SpringName;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A Pressable that answers the finger (TASK-339, ADR-0293): while pressed
 * it shrinks a little and dims, in `motion.pressMs`; let go, it comes back
 * on the spring `snappy`, a hair past its size and settling (TASK-388,
 * ADR-0329), as everything in the app answers the finger. In place of the flat `opacity: 0.6` the app's
 * controls showed. On the native driver, so a busy JS thread does not hold
 * the answer back. With «Reduce Motion» on it only dims while held:
 * nothing moves, nothing is animated. Takes
 * everything a Pressable takes, except a `style` function: the pressed
 * look is this component's.
 */
export function Tap({
  ref,
  style,
  pressScale = motion.pressScale,
  settle = "snappy",
  onPressIn,
  onPressOut,
  ...rest
}: Props) {
  const [pressed] = useState(() => new Animated.Value(0));
  const still = useReduceMotion();
  // The light the caller gives it at rest: a control that is off is dim.
  // Laid under the press's own it was lost, and off looked on (TASK-675).
  const own = StyleSheet.flatten(style)?.opacity ?? 1;

  // The spring passes 0 by a hair: the size a hair past whole, the light
  // never past the caller's. Made again only when that light changes: a new
  // node each render would be detached and attached again on the native side.
  const pressedLook = useMemo(() => {
    const full = typeof own === "number" ? own : 1;
    const light = pressed.interpolate({
      inputRange: [0, 1],
      outputRange: [full, full * motion.pressOpacity],
      extrapolate: "clamp",
    });
    return {
      opacity:
        typeof own === "number"
          ? light
          : Animated.multiply(own as Animated.Value, light),
      transform: [
        {
          scale: pressed.interpolate({
            inputRange: [0, 1],
            outputRange: [1, pressScale],
          }),
        },
      ],
    };
  }, [own, pressed, pressScale]);

  // Each starts from where the last left it: a press half way back is smooth.
  function press() {
    Animated.timing(pressed, {
      toValue: 1,
      duration: motion.pressMs,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }
  function release() {
    springTo(pressed, 0, settle).start();
  }

  // Always the same component, «Reduce Motion» or not: when the phone's
  // answer comes, the control stays where it is instead of being rebuilt
  // (TASK-535 part F).
  return (
    <AnimatedPressable
      ref={ref}
      {...rest}
      // With «Reduce Motion» only the light, set at once: dimmed while
      // held, nothing animated, nothing drawn again.
      style={still ? [style, { opacity: pressedLook.opacity }] : [style, pressedLook]}
      onPressIn={(event: GestureResponderEvent) => {
        if (still) {
          pressed.setValue(1);
        } else {
          press();
        }
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        if (still) {
          pressed.setValue(0);
        } else {
          release();
        }
        onPressOut?.(event);
      }}
    />
  );
}
