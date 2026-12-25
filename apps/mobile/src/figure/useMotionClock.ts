import { useEffect, useRef, useState } from "react";
import { Animated, Easing } from "react-native";

import { useOnScreen } from "../ui/useOnScreen";
import { useReduceMotion } from "../ui/useReduceMotion";

/**
 * The time of a moving figure (TASK-676 part P): a value from 0 to 1 that
 * goes round once every `ms`, on the native side. It stops where it is when
 * `running` ends or nobody can see it, and goes on from there; with «Reduce
 * Motion» it stays at `shown`, the moment that says the exercise best.
 */
export function useMotionClock({
  ms,
  shown,
  running,
  still,
}: {
  ms: number;
  shown: number;
  running: boolean;
  /** Starts at `shown`, not at the beginning. */
  still: boolean;
}): Animated.Value {
  const reduced = useReduceMotion();
  const seen = useOnScreen();
  const [clock] = useState(() => new Animated.Value(still ? shown : 0));
  /** Where the cycle was left. */
  const left = useRef(still ? shown : 0);

  useEffect(() => {
    if (reduced) {
      left.current = shown;
      clock.setValue(shown);
      return;
    }
    if (!running || !seen) {
      return;
    }
    const from = left.current;
    const startedAt = Date.now();
    const lap = (share: number) =>
      Animated.timing(clock, {
        toValue: 1,
        duration: ms * share,
        easing: Easing.linear,
        useNativeDriver: true,
        // A figure that goes round for ever must not hold back other work.
        isInteraction: false,
      });
    let playing: Animated.CompositeAnimation;
    const round = () => {
      clock.setValue(0);
      playing = Animated.loop(lap(1));
      playing.start();
    };
    if (from === 0) {
      round();
    } else {
      // The rest of the cycle left half way, then round and round.
      clock.setValue(from);
      playing = lap(1 - from);
      playing.start(({ finished }) => {
        if (finished) {
          round();
        }
      });
    }
    return () => {
      playing.stop();
      left.current = (from + (Date.now() - startedAt) / ms) % 1;
      clock.setValue(left.current);
    };
  }, [clock, ms, shown, running, seen, reduced]);

  return clock;
}
