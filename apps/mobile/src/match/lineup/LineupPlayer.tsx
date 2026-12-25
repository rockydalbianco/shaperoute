import { useEffect, useState } from "react";
import {
  type AccessibilityActionEvent,
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { t } from "../../i18n";
import { color, fontSize, fontWeight, radius, space } from "../../theme/tokens";
import { springTo } from "../../ui/motion";
import { useReduceMotion } from "../../ui/useReduceMotion";
import type { Spot } from "./formations";
import { STEP } from "./lineupState";

/** The circle of a player: with its name under it, more than the 44 points
 * a finger needs. */
export const PLAYER_SIZE = 40;
/** A finger that moved less than this only touched. */
const TOUCH = 6;
/** The share of the pitch's width a name may take: five in a line fit. */
const NAME_WIDTH = 0.2;
/** The numbers and names on the pitch grow with the phone's text this
 * much: more, and they would cover one another. The squad's list grows
 * whole. */
const MOST_TEXT = 1.3;

type Size = { width: number; height: number };

type Props = {
  shirt: number;
  /** What to call it: its nickname, or its number. */
  name: string;
  spot: Spot;
  pitch: Size;
  keeper: boolean;
  picked: boolean;
  /** The player picked before, for «Swap with»; null with none, or this. */
  other: string | null;
  onTouch: () => void;
  onDrop: (spot: Spot) => void;
};

type Latest = Pick<Props, "spot" | "pitch" | "onTouch" | "onDrop">;

/** The finger on a player: a drag takes it along, a touch picks it. */
class PlayerGesture {
  readonly x = new Animated.Value(0);
  readonly y = new Animated.Value(0);
  private latest: Latest | null = null;
  private placed = false;

  constructor(
    private readonly onHeld: (held: boolean) => void,
    /** Moves it to its spot again, whether or not that changed. */
    private readonly settle: () => void,
  ) {}

  /** To its spot, in points: on the spring, or at once the first time and
   * when nothing should slide. What it returns stops it. */
  readonly go = (x: number, y: number, still: boolean): (() => void) | undefined => {
    if (!this.placed || still) {
      this.placed = true;
      this.x.setValue(x);
      this.y.setValue(y);
      return undefined;
    }
    const move = Animated.parallel([
      springTo(this.x, x, "smooth"),
      springTo(this.y, y, "smooth"),
    ]);
    move.start();
    return () => move.stop();
  };

  readonly update = (latest: Latest): void => {
    this.latest = latest;
  };

  private readonly end = (dx: number, dy: number): void => {
    const now = this.latest;
    if (now === null) {
      return;
    }
    this.onHeld(false);
    if (Math.hypot(dx, dy) < TOUCH) {
      this.settle();
      now.onTouch();
      return;
    }
    now.onDrop({
      x: now.spot.x + dx / now.pitch.width,
      y: now.spot.y + dy / now.pitch.height,
    });
    // Where it ends is the lineup's to say: on a spot of its own, or on the
    // other's. The new spot moves it; the same one brings it back.
    this.settle();
  };

  readonly handlers = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    // The page under it does not scroll while a player moves.
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => this.onHeld(true),
    onPanResponderMove: (_, { dx, dy }) => {
      const now = this.latest;
      if (now !== null) {
        this.x.setValue(now.spot.x * now.pitch.width + dx);
        this.y.setValue(now.spot.y * now.pitch.height + dy);
      }
    },
    onPanResponderRelease: (_, { dx, dy }) => this.end(dx, dy),
    onPanResponderTerminate: () => {
      this.onHeld(false);
      this.settle();
    },
  }).panHandlers;
}

function actions() {
  return [
    { name: "activate" },
    { name: "up", label: t("Move up") },
    { name: "down", label: t("Move down") },
    { name: "left", label: t("Move left") },
    { name: "right", label: t("Move right") },
  ];
}

const STEPS: Readonly<Record<string, Spot>> = {
  up: { x: 0, y: -STEP },
  down: { x: 0, y: STEP },
  left: { x: -STEP, y: 0 },
  right: { x: STEP, y: 0 },
};

/**
 * A player of the lineup (TASK-579 part A1): its number in a circle, its
 * nickname under it. A finger drags it, a touch picks it; a new spot is
 * reached on the app's spring, or at once with «Reduce Motion». For the
 * screen reader it is a button with its steps as actions.
 */
export function LineupPlayer({
  shirt,
  name,
  spot,
  pitch,
  keeper,
  picked,
  other,
  onTouch,
  onDrop,
}: Props) {
  const still = useReduceMotion();
  const [held, setHeld] = useState(false);
  // Each letting go, so a player back on its same spot moves there too.
  const [drops, setDrops] = useState(0);
  const [gesture] = useState(
    () => new PlayerGesture(setHeld, () => setDrops((count) => count + 1)),
  );
  const x = spot.x * pitch.width;
  const y = spot.y * pitch.height;

  useEffect(() => {
    gesture.update({ spot, pitch, onTouch, onDrop });
  });

  useEffect(() => gesture.go(x, y, still), [gesture, x, y, still, drops]);

  function act(event: AccessibilityActionEvent) {
    const action = event.nativeEvent.actionName;
    if (action === "activate") {
      onTouch();
      return;
    }
    const step = STEPS[action];
    if (step !== undefined) {
      onDrop({ x: spot.x + step.x, y: spot.y + step.y });
    }
  }

  const width = Math.max(PLAYER_SIZE, pitch.width * NAME_WIDTH);
  return (
    <Animated.View
      {...gesture.handlers}
      style={[
        styles.player,
        held && styles.held,
        {
          width,
          left: -width / 2,
          transform: [{ translateX: gesture.x }, { translateY: gesture.y }],
        },
      ]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={keeper ? `${name}, ${t("Goalkeeper")}` : name}
      accessibilityHint={
        other === null ? undefined : t("Swap with {name}", { name: other })
      }
      accessibilityState={{ selected: picked }}
      accessibilityActions={actions()}
      onAccessibilityAction={act}
      testID={`lineup-player-${shirt + 1}`}
    >
      <View style={[styles.circle, keeper && styles.keeper, picked && styles.picked]}>
        <Text
          style={[
            styles.number,
            keeper && styles.keeperNumber,
            picked && styles.pickedNumber,
          ]}
          maxFontSizeMultiplier={MOST_TEXT}
        >
          {shirt + 1}
        </Text>
      </View>
      <View style={styles.tag}>
        <Text
          style={styles.name}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          maxFontSizeMultiplier={MOST_TEXT}
        >
          {name}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  player: {
    position: "absolute",
    top: -PLAYER_SIZE / 2,
    alignItems: "center",
    gap: space.xs / 2,
  },
  held: {
    zIndex: 1,
  },
  circle: {
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: color.background,
    // Yellow as in the model the user approved (2026-12-23).
    backgroundColor: color.accent,
  },
  keeper: {
    backgroundColor: color.text,
  },
  // Its colours turned round: told apart on any pitch and in every tone.
  picked: {
    borderWidth: 4,
    borderColor: color.accent,
    backgroundColor: color.background,
  },
  number: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  keeperNumber: {
    color: color.background,
  },
  pickedNumber: {
    color: color.text,
  },
  tag: {
    maxWidth: "100%",
    paddingHorizontal: space.xs,
    borderRadius: radius.sm,
    backgroundColor: color.background,
  },
  name: {
    color: color.text,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.semibold,
  },
});
