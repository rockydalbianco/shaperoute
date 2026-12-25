import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { useReduceMotion } from "../ui/useReduceMotion";
import { color } from "../theme/tokens";
import { isStill, type Part, partsOf, type Shade } from "./figureParts";
import { FRAMES, type Move, MOVE_BOX, type Point } from "./moves";

/** The pose shown still: halfway through, where the effort is. */
const STILL_FRAME = FRAMES / 2;

const SHADES: Readonly<Record<Shade, string>> = {
  frame: color.borderStrong,
  pad: color.border,
  cable: color.textMuted,
  plate: color.borderStrong,
  near: color.text,
  far: color.textFaint,
  load: color.accent,
};

const INPUT = Array.from({ length: FRAMES + 1 }, (_, i) => i / FRAMES);

/** A value of the figure: following the clock, or the still frame's. */
function follow(
  clock: Animated.Value | null,
  values: readonly number[],
  scale: number,
): Animated.AnimatedInterpolation<number> | number {
  const scaled = values.map((value) => value * scale);
  return clock === null
    ? scaled[STILL_FRAME]
    : clock.interpolate({ inputRange: INPUT, outputRange: scaled });
}

function followAngle(
  clock: Animated.Value | null,
  angles: readonly number[],
): Animated.AnimatedInterpolation<string> | string {
  return clock === null
    ? `${angles[STILL_FRAME]}deg`
    : clock.interpolate({
        inputRange: INPUT,
        outputRange: angles.map((angle) => `${angle}deg`),
      });
}

/** The middle, the angle (unwrapped, never the long way round) and the
 * length of the line from `from` to `to` at each frame. */
function lineTrack(from: readonly Point[], to: readonly Point[]) {
  const x: number[] = [];
  const y: number[] = [];
  const angle: number[] = [];
  const length: number[] = [];
  from.forEach((a, i) => {
    const b = to[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    let degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
    const before = angle[angle.length - 1];
    if (before !== undefined) {
      while (degrees - before > 180) degrees -= 360;
      while (degrees - before < -180) degrees += 360;
    }
    x.push((a[0] + b[0]) / 2);
    y.push((a[1] + b[1]) / 2);
    angle.push(degrees);
    length.push(Math.hypot(dx, dy));
  });
  return { x, y, angle, length };
}

/** One part of the figure: moving with the clock, or drawn where it stays. */
function drawPart(
  part: Part,
  key: string,
  clock: Animated.Value | null,
  scale: number,
) {
  const ticking = isStill(part) ? null : clock;
  const backgroundColor = SHADES[part.shade];
  if (part.kind === "stroke") {
    const track = lineTrack(part.from, part.to);
    const thickness = part.width * scale;
    const longest = Math.max(...track.length) * scale + thickness;
    const stretch = track.length.map(
      (length) => (length * scale + thickness) / longest,
    );
    return (
      <Animated.View
        key={key}
        style={[
          styles.part,
          {
            left: -longest / 2,
            top: -thickness / 2,
            width: longest,
            height: thickness,
            borderRadius: thickness / 2,
            backgroundColor,
            transform: [
              { translateX: follow(ticking, track.x, scale) },
              { translateY: follow(ticking, track.y, scale) },
              { rotate: followAngle(ticking, track.angle) },
              { scaleX: follow(ticking, stretch, 1) },
            ],
          },
        ]}
      />
    );
  }
  const at = part.at;
  const x = at.map((point) => point[0]);
  const y = at.map((point) => point[1]);
  const width = (part.kind === "disc" ? part.radius * 2 : part.width) * scale;
  const height = (part.kind === "disc" ? part.radius * 2 : part.height) * scale;
  return (
    <Animated.View
      key={key}
      style={[
        styles.part,
        {
          left: -width / 2,
          top: -height / 2,
          width,
          height,
          borderRadius: Math.min(width, height) / 2,
          backgroundColor,
          transform: [
            { translateX: follow(ticking, x, scale) },
            { translateY: follow(ticking, y, scale) },
            ...(part.kind === "block" && part.angle !== 0
              ? [{ rotate: `${part.angle}deg` }]
              : []),
          ],
        },
      ]}
    />
  );
}

/**
 * How an exercise moves (TASK-411 part E, ADR-0341): a figure of the app
 * going through the poses of `move` and back, on its machine when it has
 * one, the load in yellow, in a square of `size`. Still with «Reduce
 * Motion», or with `still`. Only a picture: the screen reader skips it,
 * the name beside it says it all.
 *
 * `paused` holds it where it is and lets it go on from there; `speed` is
 * its pace, 1 unless told (TASK-636 part A, the figure enlarged). A change
 * of pace half way takes it on from where it is, too.
 */
export function ExerciseFigure({
  move,
  size,
  still = false,
  paused = false,
  speed = 1,
  testID,
}: {
  move: Move;
  size: number;
  still?: boolean;
  paused?: boolean;
  speed?: number;
  testID?: string;
}) {
  const reduced = useReduceMotion();
  const moving = !still && !reduced;
  const [clock] = useState(() => new Animated.Value(0));
  const seconds = move.seconds ?? 2.4;

  // Whether the clock has run: until then it starts from the first pose,
  // as ever; after, from where it was held.
  const begun = useRef(false);

  useEffect(() => {
    if (!moving) {
      begun.current = false;
      return;
    }
    if (paused) {
      return;
    }
    const lap = (seconds * 1000) / speed;
    const round = () =>
      Animated.loop(
        Animated.timing(clock, {
          toValue: 1,
          duration: lap,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
    let live = true;
    let running: Animated.CompositeAnimation | null = null;
    if (!begun.current) {
      begun.current = true;
      clock.setValue(0);
      running = round();
      running.start();
    } else {
      // Asked where it stands: on the native driver only the phone knows.
      clock.stopAnimation((at) => {
        if (!live) {
          return;
        }
        // The rest of this round, then round and round again.
        running = Animated.timing(clock, {
          toValue: 1,
          duration: lap * (1 - at),
          easing: Easing.linear,
          useNativeDriver: true,
        });
        running.start(({ finished }) => {
          if (finished && live) {
            clock.setValue(0);
            running = round();
            running.start();
          }
        });
      });
    }
    return () => {
      live = false;
      running?.stop();
    };
  }, [clock, moving, paused, seconds, speed]);

  const parts = useMemo(() => partsOf(move), [move]);
  const scale = size / MOVE_BOX;
  const ticking = moving ? clock : null;

  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      {parts.map((part, index) => drawPart(part, `part-${index}`, ticking, scale))}
    </View>
  );
}

const styles = StyleSheet.create({
  part: {
    position: "absolute",
  },
});
