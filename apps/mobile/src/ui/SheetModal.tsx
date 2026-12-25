import {
  Fragment,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Animated, Modal, StyleSheet, useWindowDimensions } from "react-native";

import { color } from "../theme/tokens";
import { fadeTo, springTo } from "./motion";
import { useReduceMotion } from "./useReduceMotion";

/** How dark the screen behind a `dim` sheet gets, open. */
export const SHEET_DIM_OPACITY = 0.5;

/**
 * How much of the way up a closing sheet has left when it is out of sight:
 * a tenth of the screen. Its top is then nine tenths of the screen below
 * where it stood, so a sheet lower than that is gone; the dark behind is
 * at a twentieth.
 */
export const SHEET_GONE = 0.1;

// How many sheets are on the screen, and who waits for the last to go.
let onScreen = 0;
const waiting = new Set<() => void>();

/** One sheet more, until the returned call. */
function holdScreen(): () => void {
  onScreen += 1;
  return () => {
    onScreen -= 1;
    if (onScreen === 0) {
      for (const listener of [...waiting]) {
        listener();
      }
    }
  };
}

/** Whether a sheet is on the screen, on its way down too: the Feed under it
 * does not change by itself, and take it away (TASK-679). */
export function sheetOnScreen(): boolean {
  return onScreen > 0;
}

/** Called each time the last sheet on the screen has gone. Returns the way
 * to stop. */
export function onSheetsGone(listener: () => void): () => void {
  waiting.add(listener);
  return () => {
    waiting.delete(listener);
  };
}

type Props = {
  visible: boolean;
  /** Android's back, as the Modal's own. */
  onRequestClose: () => void;
  /** Down and gone: nothing of the sheet is left on screen. */
  onHidden?: () => void;
  /** iOS: the Modal itself is gone, as the Modal's own (TASK-358). */
  onDismiss?: () => void;
  /** The screen behind darkens as the sheet comes, in place (TASK-388 C2). */
  dim?: boolean;
  testID?: string;
  children: ReactNode;
};

/**
 * A sheet from the bottom (TASK-388 C, ADR-0329): a clear `Modal` whose
 * content comes up on the spring `smooth` and goes down the same way,
 * instead of the fixed curve of `animationType="slide"`. Closed half way up,
 * it goes back down from where it is, with its speed; opened again on its
 * way down, it comes back up, with its content new. The Modal stays until
 * the sheet is out of sight, so `visible` false plays the way out; `onHidden`
 * follows it, and a touch right after reaches the screen under it. While it goes, its buttons take no more touches. With `dim`
 * the screen behind darkens where it is, with the sheet's own spring, and
 * does not slide (C2). With «Reduce Motion» it only fades.
 */
export function SheetModal({
  visible,
  onRequestClose,
  onHidden,
  onDismiss,
  dim = false,
  testID,
  children,
}: Props) {
  const still = useReduceMotion();
  const { height } = useWindowDimensions();
  const [up] = useState(() => new Animated.Value(0));
  // On screen from the moment it opens until it is down.
  const [shown, setShown] = useState(visible);
  // Each opening, a new content: opened again on its way down, it starts
  // from the beginning too, as a sheet just opened.
  const [round, setRound] = useState(0);
  const [was, setWas] = useState(visible);
  if (visible !== was) {
    setWas(visible);
    if (visible) {
      setShown(true);
      setRound(round + 1);
    }
  }
  useEffect(() => (shown ? holdScreen() : undefined), [shown]);
  // The newest `onHidden`, without moving the sheet again.
  const hidden = useRef(onHidden);
  useEffect(() => {
    hidden.current = onHidden;
  }, [onHidden]);

  useLayoutEffect(() => {
    if (!shown) {
      return;
    }
    const to = visible ? 1 : 0;
    const move = still ? fadeTo(up, to) : springTo(up, to, "smooth");
    let done = false;
    const gone = () => {
      if (!done) {
        done = true;
        setShown(false);
        hidden.current?.();
      }
    };
    // The Modal takes every touch while it is there, seen or not: on its way
    // down it goes as soon as the sheet is out of sight, not when the spring
    // rests, a long while later (TASK-470: 573 ms, the taps in between lost).
    const watching =
      !visible && !still
        ? up.addListener(({ value }) => {
            if (value <= SHEET_GONE && !done) {
              // Done first: the value set to 0 calls this again.
              gone();
              move.stop();
              up.setValue(0);
            }
          })
        : null;
    move.start(({ finished }) => {
      if (finished && !visible) {
        gone();
      }
    });
    return () => {
      if (watching !== null) {
        up.removeListener(watching);
      }
      move.stop();
    };
  }, [visible, shown, still, up]);

  const look = still
    ? { opacity: up }
    : {
        transform: [
          {
            translateY: up.interpolate({
              inputRange: [0, 1],
              outputRange: [height, 0],
            }),
          },
        ],
      };
  return (
    <Modal
      visible={shown}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onRequestClose}
      onDismiss={onDismiss}
    >
      {dim && (
        <Animated.View
          testID={testID === undefined ? undefined : `${testID}-dim`}
          pointerEvents="none"
          style={[
            styles.dim,
            {
              opacity: up.interpolate({
                inputRange: [0, 1],
                outputRange: [0, SHEET_DIM_OPACITY],
                extrapolate: "clamp",
              }),
            },
          ]}
        />
      )}
      <Animated.View
        testID={testID}
        style={[styles.fill, look]}
        pointerEvents={visible ? "auto" : "none"}
      >
        <Fragment key={round}>{children}</Fragment>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  dim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: color.scrim,
  },
});
