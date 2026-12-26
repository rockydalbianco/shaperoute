import type { ReactNode } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { figureColour } from "../theme/figureColours";
import {
  type ArmTracks,
  BELLY,
  BELLY_OUT,
  backHalf,
  HALF,
  type LegTracks,
  MOMENTS,
  SLEEVE,
  type Track,
} from "./motion";

/**
 * The parts of the moving figure (TASK-676 part P), made of turned Views
 * and nothing else (ADR-0147). Each bone is a tiny frame at its joint, moved
 * and turned along the cycle by the native side; what is drawn in it lies to
 * the right of the joint and never changes.
 */

/**
 * Half the side of a joint's frame: a square, never an empty view, which iOS
 * misplaces when it uses it again (see `stretch/Figure.tsx`).
 */
const JOINT = 1;

/** From the figure's shares to the screen. */
export type Place = {
  clock: Animated.Value;
  /** Pixels in one height of the body. */
  unit: number;
  left: number;
  top: number;
};

type Node = number | Animated.AnimatedInterpolation<number>;

/** A number along the cycle: played by the native side, or left as it is. */
export function played(clock: Animated.Value, values: readonly number[]): Node {
  return values.every((v) => Math.abs(v - values[0]) < 1e-6)
    ? values[0]
    : clock.interpolate({ inputRange: [...MOMENTS], outputRange: [...values] });
}

/** Degrees along the cycle, counted as in `geometry.ts`. */
export function turned(clock: Animated.Value, degrees: readonly number[]) {
  // The screen's y goes down, so its turns go the other way.
  return clock.interpolate({
    inputRange: [...MOMENTS],
    outputRange: degrees.map((d) => `${-d}deg`),
  });
}

/** Where a bone is and how it is turned: made once, shared by its layers. */
export type Placed = {
  transform: Animated.WithAnimatedValue<
    (
      | { translateX: number }
      | { translateY: number }
      | { rotate: string }
      | { scaleX: number }
    )[]
  >;
  /** In pixels. */
  length: number;
};

export function placed(track: Track, place: Place): Placed {
  const { clock, unit, left, top } = place;
  return {
    transform: [
      {
        translateX: played(
          clock,
          track.x.map((x) => (x - left) * unit - JOINT),
        ),
      },
      {
        translateY: played(
          clock,
          track.y.map((y) => (top - y) * unit - JOINT),
        ),
      },
      { rotate: turned(clock, track.turn) },
      ...(track.long === undefined ? [] : [{ scaleX: played(clock, track.long) }]),
    ],
    length: track.length * unit,
  };
}

export function Joint({ bone, children }: { bone: Placed; children: ReactNode }) {
  return (
    <Animated.View style={[styles.joint, { transform: bone.transform }]}>
      {children}
    </Animated.View>
  );
}

/** A bar with round ends from `from` to `to` along the bone, in pixels. */
function Bar({
  from,
  to,
  half,
  off = 0,
  fill,
}: {
  from: number;
  to: number;
  half: number;
  /** Beside the bone: down on the screen when it points right. */
  off?: number;
  fill: string;
}) {
  return (
    <View
      style={{
        position: "absolute",
        left: JOINT + from - half,
        top: JOINT + off - half,
        width: to - from + 2 * half,
        height: 2 * half,
        borderRadius: half,
        backgroundColor: fill,
      }}
    />
  );
}

/** Where along a limb its muscle is fullest. */
const MUSCLE = 0.36;

/**
 * A limb: wide at its joint, narrower at its end, a little fuller where the
 * muscle is. Two trapezoids, each made of one View's borders, with round
 * ends and a bar along the bone, so that no thin line shows where they meet.
 */
function Limb({
  length,
  from,
  to,
  fill,
  full = 1.05,
}: {
  length: number;
  /** Half widths at the joint and at the end, in pixels. */
  from: number;
  to: number;
  fill: string;
  full?: number;
}) {
  const muscle = Math.min(from, (from + (to - from) * MUSCLE) * full);
  const taper = (at: number, long: number, wide: number, narrow: number) => (
    <View
      style={{
        position: "absolute",
        left: JOINT + at,
        top: JOINT - wide,
        width: long,
        height: 2 * wide,
        borderTopWidth: wide - narrow,
        borderBottomWidth: wide - narrow,
        borderLeftWidth: long,
        borderTopColor: "transparent",
        borderBottomColor: "transparent",
        borderLeftColor: fill,
      }}
    />
  );
  return (
    <>
      {taper(0, length * MUSCLE, from, muscle)}
      {taper(length * MUSCLE, length * (1 - MUSCLE), muscle, to)}
      <Bar from={0} to={length} half={to} fill={fill} />
      <Bar from={0} to={0} half={from} fill={fill} />
      <Bar from={length * MUSCLE} to={length * MUSCLE} half={muscle} fill={fill} />
    </>
  );
}

export function ArmPart({
  arm,
  place,
  far = false,
}: {
  arm: ArmTracks;
  place: Place;
  far?: boolean;
}) {
  const { unit } = place;
  const skin = far ? figureColour.skinFar : figureColour.skin;
  const upper = placed(arm.upper, place);
  const lower = placed(arm.lower, place);
  return (
    <>
      <Joint bone={upper}>
        <Limb length={upper.length} from={0.023 * unit} to={0.018 * unit} fill={skin} />
      </Joint>
      <Joint bone={lower}>
        <Limb length={lower.length} from={0.018 * unit} to={0.013 * unit} fill={skin} />
        <Bar
          from={lower.length}
          to={lower.length + 0.028 * unit}
          half={0.0125 * unit}
          fill={skin}
        />
      </Joint>
      <Joint bone={upper}>
        <Limb
          length={upper.length * SLEEVE}
          from={HALF.sleeve * unit}
          to={0.0245 * unit}
          fill={far ? figureColour.legFar : figureColour.top}
          full={1}
        />
      </Joint>
    </>
  );
}

const THIGH = [0.045, 0.031] as const;

export function LegPart({
  leg,
  place,
  far = false,
  working,
}: {
  leg: LegTracks;
  place: Place;
  far?: boolean;
  /** How much of the thigh's yellow shows along the cycle. */
  working?: readonly number[];
}) {
  const { unit, clock } = place;
  const cloth = far ? figureColour.legFar : figureColour.leg;
  const thigh = placed(leg.thigh, place);
  const shin = placed(leg.shin, place);
  const foot = placed(leg.foot, place);
  const edge = Math.max(1, 0.0053 * unit);
  return (
    <>
      <Joint bone={thigh}>
        <Limb
          length={thigh.length}
          from={THIGH[0] * unit}
          to={THIGH[1] * unit}
          fill={cloth}
        />
      </Joint>
      {working !== undefined && working.some((w) => w > 0) && (
        <Glow testID="figure-work-thigh" shows={played(clock, working)}>
          <Joint bone={thigh}>
            <Limb
              length={thigh.length}
              from={THIGH[0] * unit + edge}
              to={THIGH[1] * unit + edge}
              fill={figureColour.workEdge}
            />
            <Limb
              length={thigh.length}
              from={THIGH[0] * unit}
              to={THIGH[1] * unit}
              fill={figureColour.work}
            />
          </Joint>
        </Glow>
      )}
      <Joint bone={shin}>
        <Limb length={shin.length} from={0.03 * unit} to={0.018 * unit} fill={cloth} />
      </Joint>
      <Joint bone={foot}>
        <Limb
          length={foot.length}
          from={0.02 * unit}
          to={0.013 * unit}
          fill={far ? figureColour.skinFar : figureColour.skin}
          full={1}
        />
      </Joint>
    </>
  );
}

/**
 * The back in many short pieces with round ends, one over the other: it
 * bends as one curve. The belly's yellow follows it on the side it is, the
 * back's on the other.
 */
export function BackPart({
  back,
  belly,
  spine = null,
  facing,
  place,
}: {
  back: readonly Track[];
  belly: readonly number[];
  spine?: readonly number[] | null;
  facing: 1 | -1;
  place: Place;
}) {
  const { unit, clock } = place;
  const pieces = back.map((track) => placed(track, place));
  const half = (i: number) => backHalf((i + 0.5) / pieces.length) * unit;
  const front = pieces.slice(BELLY.first, BELLY.last + 1);
  // The back goes up from the hip: its front is to the right of the way.
  const band = (thick: number, fill: string, side: number = bellySide(facing)) =>
    front.map((piece, i) => (
      <Joint key={i} bone={piece}>
        <Bar
          from={0}
          to={piece.length}
          half={thick}
          off={side * half(i + BELLY.first) * BELLY_OUT}
          fill={fill}
        />
      </Joint>
    ));
  return (
    <>
      {pieces.map((piece, i) => (
        <Joint key={i} bone={piece}>
          <Bar from={0} to={piece.length} half={half(i)} fill={figureColour.top} />
        </Joint>
      ))}
      {belly.some((b) => b > 0) && (
        <Glow testID="figure-work-belly" shows={played(clock, belly)}>
          {band(0.02 * unit, figureColour.workEdge)}
          {band(0.015 * unit, figureColour.work)}
        </Glow>
      )}
      {spine !== null && (
        <Glow testID="figure-work-back" shows={played(clock, spine)}>
          {band(0.02 * unit, figureColour.workEdge, -bellySide(facing))}
          {band(0.015 * unit, figureColour.work, -bellySide(facing))}
        </Glow>
      )}
    </>
  );
}

/** Which side of a bone the belly is on, down on the screen being 1. */
export function bellySide(facing: 1 | -1): 1 | -1 {
  // Lying on the back, the head to the left, the bone is turned half round:
  // its own «down» is the picture's «up».
  return facing;
}

/** Where the shirt ends and the neck comes out of it. */
const COLLAR = 0.026;

/** The neck, long and in its own shade, and the head with its hair. */
export function HeadPart({
  neck,
  facing,
  front = false,
  place,
}: {
  neck: Track;
  facing: 1 | -1;
  /** The face towards who looks. */
  front?: boolean;
  place: Place;
}) {
  const { unit } = place;
  const bone = placed(neck, place);
  const wide = HALF.headWide * unit;
  const tall = HALF.headTall * unit;
  const oval = (up: number, ahead: number, w: number, h: number, fill: string) => (
    <View
      style={{
        position: "absolute",
        left: JOINT + bone.length + up * unit - w,
        top: JOINT + facing * ahead * unit - w,
        width: 2 * w,
        height: 2 * w,
        borderRadius: w,
        backgroundColor: fill,
        transform: [{ scaleX: h / w }],
      }}
    />
  );
  return (
    <Joint bone={bone}>
      <Bar
        from={COLLAR * unit}
        to={bone.length}
        half={HALF.neck * unit}
        fill={figureColour.neck}
      />
      {/* The hair behind and above; the face comes out of it in front. */}
      {oval(0.062, front ? 0 : -0.026, 0.024 * unit, 0.024 * unit, figureColour.hair)}
      {oval(0.012, front ? 0 : -0.011, wide * 0.9, tall * 0.9, figureColour.hair)}
      {oval(-0.007, front ? 0 : 0.011, wide * 0.87, tall * 0.9, figureColour.skin)}
      {!front && oval(-0.012, 0.058, 0.008 * unit, 0.012 * unit, figureColour.skin)}
    </Joint>
  );
}

/**
 * The yellow over a part, coming and going. As wide as the whole figure:
 * Android fades a group as one only inside its own frame.
 */
function Glow({
  shows,
  children,
  testID,
}: {
  shows: Node;
  children: ReactNode;
  testID: string;
}) {
  return (
    <Animated.View
      testID={testID}
      needsOffscreenAlphaCompositing
      style={[StyleSheet.absoluteFill, { opacity: shows }]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  joint: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 2 * JOINT,
    height: 2 * JOINT,
  },
});
