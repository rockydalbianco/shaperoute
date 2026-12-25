import { useEffect, useMemo, useState } from "react";
import {
  Animated,
  type LayoutChangeEvent,
  Modal,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { t } from "../i18n";
import { color, MIN_TAP_SIZE, space } from "../theme/tokens";
import { CloseButton, PAUSE_SIGN, PLAY_SIGN, RoundIconButton } from "../ui/CloseButton";
import { springTo } from "../ui/motion";
import { Tap } from "../ui/Tap";
import { useReduceMotion } from "../ui/useReduceMotion";
import { ExerciseFigure } from "./ExerciseFigure";
import { centreShift } from "./figureBounds";
import { gymStyles } from "./gymStyles";
import type { Move } from "./moves";

/** How many times its size the figure gets, at most. */
export const MAX_ZOOM = 4;
/** How big two quick touches make a figure at rest. */
export const DOUBLE_TAP_ZOOM = 2;
/** Two touches within this are one double touch; one held longer is none. */
export const DOUBLE_TAP_MS = 300;
/** A finger that moves less than this has touched, not dragged; in points. */
export const TAP_SLOP = 10;
/** The pace of «Slow motion»: half. */
export const SLOW_SPEED = 0.5;

/** A finger on the screen, as the responder system tells it. */
export type FingerAt = { pageX: number; pageY: number };

/** How the figure is shown: its size, and how far from the middle. */
export type ZoomView = { scale: number; x: number; y: number };

const AT_REST: ZoomView = { scale: 1, x: 0, y: 0 };

export function clampZoom(scale: number): number {
  return Math.min(MAX_ZOOM, Math.max(1, scale));
}

/** As far as a figure of `side` may go at `scale`: its edge never comes
 * past the edge it had at rest, so it cannot be lost off the screen. */
export function clampOffset(offset: number, scale: number, side: number): number {
  const most = (side * (scale - 1)) / 2;
  return Math.min(most, Math.max(-most, offset));
}

/** Where the fingers were when they began this stretch of the gesture, and
 * how the figure was shown then. */
type Anchor = ZoomView & {
  fingers: number;
  fx: number;
  fy: number;
  distance: number;
};

/**
 * The fingers on the figure, between their events: two fingers zoom about
 * the point between them and carry the figure along, one finger moves a
 * figure already enlarged, two quick touches enlarge it there or put it
 * back. Told the fingers and the time, so a test says both.
 */
export class ZoomGesture {
  readonly scale = new Animated.Value(1);
  readonly x = new Animated.Value(0);
  readonly y = new Animated.Value(0);
  private now: ZoomView = AT_REST;
  private side = 0;
  private centre = { x: 0, y: 0 };
  private still = false;
  private anchor: Anchor | null = null;
  private down: { x: number; y: number; time: number } | null = null;
  private moved = false;
  private lastTap: number | null = null;

  /** How the figure is shown now. */
  get view(): ZoomView {
    return this.now;
  }

  /** The figure's side at rest, its middle on the screen, and whether the
   * phone asks for less motion. */
  readonly place = (
    side: number,
    centre: { x: number; y: number },
    still: boolean,
  ): void => {
    this.side = side;
    this.centre = centre;
    this.still = still;
  };

  private show(view: ZoomView, sprung: boolean): void {
    this.now = view;
    const pairs: [Animated.Value, number][] = [
      [this.scale, view.scale],
      [this.x, view.x],
      [this.y, view.y],
    ];
    for (const [value, to] of pairs) {
      if (sprung && !this.still) {
        springTo(value, to, "snappy").start();
      } else {
        value.stopAnimation();
        value.setValue(to);
      }
    }
  }

  /** The view that keeps under the point (`fx`, `fy`) what was under the
   * anchor's, at `scale`. */
  private about(anchor: Anchor, fx: number, fy: number, scale: number): ZoomView {
    const px = (anchor.fx - anchor.x) / anchor.scale;
    const py = (anchor.fy - anchor.y) / anchor.scale;
    return {
      scale,
      x: clampOffset(fx - px * scale, scale, this.side),
      y: clampOffset(fy - py * scale, scale, this.side),
    };
  }

  /** The fingers now on the screen: down, moved, or one more or one less. */
  readonly touch = (touches: readonly FingerAt[], time: number): void => {
    const fingers = touches.slice(0, 2);
    if (fingers.length === 0) {
      return;
    }
    const fx =
      fingers.reduce((sum, finger) => sum + finger.pageX, 0) / fingers.length -
      this.centre.x;
    const fy =
      fingers.reduce((sum, finger) => sum + finger.pageY, 0) / fingers.length -
      this.centre.y;
    const distance =
      fingers.length === 2
        ? Math.hypot(
            fingers[1].pageX - fingers[0].pageX,
            fingers[1].pageY - fingers[0].pageY,
          )
        : 0;
    if (this.down === null) {
      this.down = { x: fx, y: fy, time };
      this.moved = false;
    }
    if (
      fingers.length === 2 ||
      Math.hypot(fx - this.down.x, fy - this.down.y) > TAP_SLOP
    ) {
      this.moved = true;
    }
    if (this.anchor === null || this.anchor.fingers !== fingers.length) {
      this.anchor = { ...this.now, fingers: fingers.length, fx, fy, distance };
    }
    const anchor = this.anchor;
    const scale =
      anchor.distance > 0
        ? clampZoom((anchor.scale * distance) / anchor.distance)
        : anchor.scale;
    this.show(this.about(anchor, fx, fy, scale), false);
  };

  /** The last finger has gone. */
  readonly release = (time: number): void => {
    const down = this.down;
    this.down = null;
    this.anchor = null;
    if (down === null || this.moved || time - down.time > DOUBLE_TAP_MS) {
      this.lastTap = null;
      return;
    }
    if (this.lastTap === null || time - this.lastTap > DOUBLE_TAP_MS) {
      this.lastTap = time;
      return;
    }
    this.lastTap = null;
    if (this.now.scale > 1) {
      this.show(AT_REST, true);
      return;
    }
    const anchor: Anchor = {
      ...this.now,
      fingers: 1,
      fx: down.x,
      fy: down.y,
      distance: 0,
    };
    this.show(this.about(anchor, down.x, down.y, DOUBLE_TAP_ZOOM), true);
  };

  /** The gesture was taken away: the figure stays as it is. */
  readonly cancel = (): void => {
    this.down = null;
    this.anchor = null;
    this.lastTap = null;
  };

  readonly handlers = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) =>
      this.touch(event.nativeEvent.touches, event.nativeEvent.timestamp),
    onPanResponderStart: (event) =>
      this.touch(event.nativeEvent.touches, event.nativeEvent.timestamp),
    onPanResponderMove: (event) =>
      this.touch(event.nativeEvent.touches, event.nativeEvent.timestamp),
    onPanResponderRelease: (event) => this.release(event.nativeEvent.timestamp),
    onPanResponderTerminate: this.cancel,
    onPanResponderTerminationRequest: () => false,
  }).panHandlers;
}

type Props = {
  move: Move;
  /** The exercise's name, at the top. */
  title: string;
  onClose: () => void;
};

/**
 * The guide's figure over the whole screen (TASK-636 part A, the user's
 * «magari poter zoomare»): two fingers enlarge it up to `MAX_ZOOM` times,
 * one finger moves it once enlarged, two quick touches enlarge it or put it
 * back; «Pause» stops it where it is and «Slow motion» halves its pace.
 * With «Reduce Motion» the figure is still, as everywhere, and those two
 * controls are not shown: only the zoom is left.
 */
export function FigureZoom({ move, title, onClose }: Props) {
  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ZoomPage move={move} title={title} onClose={onClose} />
      </SafeAreaProvider>
    </Modal>
  );
}

type Stage = { side: number; x: number; y: number };

function ZoomPage({ move, title, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const [gesture] = useState(() => new ZoomGesture());
  const [stage, setStage] = useState<Stage | null>(null);
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (stage !== null) {
      gesture.place(stage.side, { x: stage.x, y: stage.y }, still);
    }
  }, [gesture, stage, still]);

  // The page fills the window, so the stage's place in it is its place on
  // the screen, where the fingers are told.
  const onStage = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setStage({
      side: Math.max(0, Math.min(layout.width, layout.height)),
      x: layout.x + layout.width / 2,
      y: layout.y + layout.height / 2,
    });

  const shift = useMemo(() => centreShift(move, stage?.side ?? 0), [move, stage]);

  return (
    <View
      style={[
        styles.page,
        {
          paddingTop: insets.top + space.sm,
          paddingBottom: insets.bottom + space.md,
        },
      ]}
      testID="figure-zoom"
    >
      <View style={styles.top}>
        <Text style={[gymStyles.title, styles.title]} accessibilityRole="header">
          {title}
        </Text>
        <CloseButton onPress={onClose} testID="figure-zoom-close" />
      </View>
      <View
        style={styles.stage}
        onLayout={onStage}
        testID="figure-zoom-stage"
        {...gesture.handlers}
      >
        {stage !== null && stage.side > 0 && (
          <Animated.View
            style={{
              transform: [
                { translateX: gesture.x },
                { translateY: gesture.y },
                { scale: gesture.scale },
              ],
            }}
            pointerEvents="none"
          >
            {/* What the move draws in the middle, not its box: a figure on
                a bench is low in it (`figureBounds`). Inside the zoom, so it
                is enlarged and moved with the figure. */}
            <View
              style={{
                transform: [{ translateX: shift[0] }, { translateY: shift[1] }],
              }}
              testID="figure-zoom-centre"
            >
              <ExerciseFigure
                move={move}
                size={stage.side}
                paused={paused}
                speed={slow ? SLOW_SPEED : 1}
                testID="figure-zoom-figure"
              />
            </View>
          </Animated.View>
        )}
      </View>
      {!still && (
        <View style={styles.controls}>
          <RoundIconButton
            sign={paused ? PLAY_SIGN : PAUSE_SIGN}
            label={paused ? t("Resume") : t("Pause")}
            onPress={() => setPaused(!paused)}
            testID="figure-zoom-pause"
          />
          <Tap
            style={[gymStyles.chip, styles.slow, slow && gymStyles.chipOn]}
            onPress={() => setSlow(!slow)}
            accessibilityRole="switch"
            accessibilityState={{ checked: slow }}
            testID="figure-zoom-slow"
          >
            <Text style={[gymStyles.chipText, slow && gymStyles.chipTextOn]}>
              {t("Slow motion")}
            </Text>
          </Tap>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: space.md,
    paddingHorizontal: space.md,
    backgroundColor: color.background,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  title: {
    flex: 1,
  },
  // What is enlarged past the stage is cut at its edge, not drawn over the
  // name and the controls.
  stage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  slow: {
    minHeight: MIN_TAP_SIZE,
  },
});
