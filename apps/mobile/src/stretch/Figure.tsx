import { memo, type ReactNode, useEffect, useMemo, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { color } from "../theme/tokens";
import { useReduceMotion } from "../ui/useReduceMotion";
import { FULL_WIDTH, FullBone, MAT_SHARE, partOf, workingOf } from "./figureBody";
import {
  type Breath,
  deepen,
  drift,
  grounding,
  LENGTH,
  PARENT,
  type Pose,
  type Segment,
  STAND,
} from "./poses";

/**
 * The stretching figure (TASK-285 part B, ADR-0247; moves of TASK-466 part
 * A, ADR-0378): a person drawn with thin turned Views, as the heart of the launch
 * animation is (ADR-0147), with no drawing library. Each segment is a
 * tiny frame around its joint (`JOINT`), turned by its angle, holding its
 * bar and the segments that hang from it: a limb never changes length
 * while it turns.
 *
 * How it moves:
 * - a new pose is reached in `POSE_MS`, every joint turning the short way;
 * - a pose that reaches far from the hip slides back, to stay on the screen;
 * - from one exercise to the next, or to the other side, it stands up first
 *   and then goes down into the new pose, as a person would;
 * - to do the other side it turns round while standing, narrowing to its
 *   edge and opening the other way, instead of flipping at once;
 * - while a pose is held it breathes: slowly a little deeper and back
 *   (`Breath`), every `BREATH_MS`; a movement is the same loop, as wide
 *   and as quick as the exercise says (`breathMs`);
 * - with «Reduce Motion» on, it takes each pose at once and stays still.
 */

/** How long the figure takes to move from one pose to the next. */
export const POSE_MS = 800;
/** One breath while a pose is held: deeper and back. */
export const BREATH_MS = 4000;
/** How long the breath takes to settle when the hold stops. */
const SETTLE_MS = 300;

/** The bar's width and the far limbs' fade, as a share of the height. */
const LINE_SHARE = 0.034;
const FAR_OPACITY = 0.4;
/** The arms hang a little below the neck. */
const SHOULDER_SHARE = 0.9;
/** The head's diameter, a little more than its segment for a rounder face. */
const HEAD_SHARE = 1.05;
/**
 * Half the side of a joint's frame. A joint is a small square around its
 * point, not a zero-sized view at it: on iOS a view laid out at exactly
 * (0, 0, 0, 0) that the system reuses keeps the place it had before, and
 * the second time the stretching opened a leg hung loose in a corner of
 * the screen. A frame turns round its centre, so the joint is still the
 * point `JOINT` in from its corner, and what is drawn in it starts there.
 */
const JOINT = 1;
/** The mat under a figure on the floor: how wide, and how far below the
 * floor line (a full limb is thicker than a bar), in shares of the height. */
const MAT_WIDTH = 1.15;
const MAT_DROP = 0.07;

type Props = {
  pose: Pose;
  /** The figure's height on screen, in pixels. */
  height: number;
  /** Turned round, to do the other side. */
  mirrored?: boolean;
  /** How the pose goes deeper on each breath. */
  breath?: Breath;
  /** Whether it breathes now: the pose is held and the time runs. */
  breathing?: boolean;
  /**
   * One breath's time. A movement (TASK-520, ADR-0415) is a breath that
   * goes as far as it needs at its own pace: leg swings, arm circles.
   */
  breathMs?: number;
  /** Already in its pose, without coming in standing: the many small
   * figures of a list (TASK-535 part A). */
  still?: boolean;
  /**
   * A body with some volume, the part that works in yellow and where the
   * movement ends as an outline (TASK-634 part B, `figureBody.tsx`). None,
   * the thin figure as it always was.
   */
  look?: "full";
  /** A mat under the figure: what is done on the floor. */
  mat?: boolean;
  testID?: string;
};

/** Which way the figure looks: 1 to the right, -1 to the left. */
type Facing = 1 | -1;

/** The poses a move goes through, first to last, and which way it looks. */
type Move = { poses: readonly Pose[]; from: Facing; to: Facing };

/**
 * The way from `from` to `to`: straight, or standing up in between when
 * one bent pose follows another or the figure turns round. Pure, for the
 * tests.
 */
export function path(from: Pose, to: Pose, turning: boolean): readonly Pose[] {
  if (from === to && !turning) {
    return [to];
  }
  if (turning || (from !== STAND && to !== STAND)) {
    return [from, STAND, to];
  }
  return [from, to];
}

/** The angle of `segment` in its parent's frame. */
function relative(segment: Segment, angles: Readonly<Record<Segment, number>>): number {
  const parent = PARENT[segment];
  return parent === null ? angles[segment] : angles[segment] - angles[parent];
}

/** `to` brought within half a turn of `from`: the joint turns the short way. */
export function nearest(from: number, to: number): number {
  let delta = (to - from) % 360;
  if (delta > 180) {
    delta -= 360;
  } else if (delta < -180) {
    delta += 360;
  }
  return from + delta;
}

/** One joint's angles along a path, each the short way from the one before. */
export function turns(segment: Segment, poses: readonly Pose[]): number[] {
  const out: number[] = [];
  for (const pose of poses) {
    const angle = relative(segment, pose);
    const before = out[out.length - 1];
    out.push(before === undefined ? angle : nearest(before, angle));
  }
  return out;
}

/** Keyframes 0, 1, 2…: one per pose; a still figure gets two equal ones. */
function keyframes<T>(values: readonly T[]): {
  inputRange: number[];
  outputRange: T[];
} {
  const outputRange = values.length === 1 ? [values[0], values[0]] : [...values];
  return { inputRange: outputRange.map((_, i) => i), outputRange };
}

/** What every limb of one figure shares: its motion and its scale. */
type Frame = {
  t: Animated.Value;
  b: Animated.Value;
  move: Move;
  breath: Breath;
  height: number;
  line: number;
  /** The full look: the segments that work; none, the thin figure. */
  working?: ReadonlySet<string>;
  /** The outline of where the movement ends: only what works is drawn. */
  ghost?: boolean;
};

/** Always at the far end of the breath: what the outline is drawn at. */
const DEEPEST = new Animated.Value(1);

/** A segment's turn at the bottom of a breath, in its parent's frame. */
function breathTurn(segment: Segment, breath: Breath): number {
  const parent = PARENT[segment];
  const own = breath[segment] ?? 0;
  return parent === null ? own : own - (breath[parent] ?? 0);
}

function Limb({
  segment,
  frame,
  far = false,
  children,
}: {
  segment: Segment;
  frame: Frame;
  far?: boolean;
  children?: ReactNode;
}) {
  const { t, b, move, breath, height, line, working, ghost = false } = frame;
  const part = partOf(segment);
  // Made again only with a new move or breath: a node made each render
  // would be detached and attached again on the native side (TASK-535 A).
  const rotate = useMemo(() => {
    const { inputRange, outputRange } = keyframes(turns(segment, move.poses));
    return t.interpolate({
      inputRange,
      outputRange: outputRange.map((angle) => `${angle}deg`),
    });
  }, [t, segment, move]);
  const deeper = useMemo(
    () =>
      b.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", `${breathTurn(segment, breath)}deg`],
      }),
    [b, segment, breath],
  );
  const length = LENGTH[segment] * height;
  const head = length * HEAD_SHARE;
  return (
    <Animated.View
      style={[styles.joint, { transform: [{ rotate }, { rotate: deeper }] }]}
    >
      {working !== undefined && part !== null ? (
        <FullBone
          joint={JOINT}
          height={height}
          length={length}
          width={FULL_WIDTH[part]}
          working={working.has(segment)}
          ghost={ghost}
          opacity={far && !ghost ? FAR_OPACITY : 1}
        />
      ) : ghost ? null : segment === "head" ? (
        <View
          style={[
            styles.part,
            {
              left: JOINT - head / 2,
              top: JOINT - line / 2,
              width: head,
              height: head,
              borderRadius: head / 2,
            },
          ]}
        />
      ) : (
        <>
          <View
            style={[
              styles.part,
              {
                left: JOINT - line / 2,
                top: JOINT - line / 2,
                width: line,
                height: length + line,
                borderRadius: line / 2,
                opacity: far ? FAR_OPACITY : 1,
              },
            ]}
          />
          {/* A round joint where the next segment hangs: no gap on a bend. */}
          <View
            style={[
              styles.part,
              {
                left: JOINT - line * 0.6,
                top: JOINT + length - line * 0.6,
                width: line * 1.2,
                height: line * 1.2,
                borderRadius: line * 0.6,
                opacity: far ? FAR_OPACITY : 1,
              },
            ]}
          />
        </>
      )}
      {children !== undefined && (
        <View style={[styles.joint, { top: length }]}>{children}</View>
      )}
    </Animated.View>
  );
}

/** No breath: the same object each time, for the memo below. */
const NO_BREATH: Breath = {};

function FigureView({
  pose,
  height,
  mirrored = false,
  breath = NO_BREATH,
  breathing = false,
  breathMs = BREATH_MS,
  still = false,
  look,
  mat = false,
  testID,
}: Props) {
  const reduced = useReduceMotion();
  const facing: Facing = mirrored ? -1 : 1;
  const [t] = useState(() => new Animated.Value(0));
  const [b] = useState(() => new Animated.Value(0));
  // The figure comes in standing and goes down into its first pose; a
  // `still` one is in it already.
  const [move, setMove] = useState<Move>(() => ({
    poses: path(still ? pose : STAND, pose, false),
    from: facing,
    to: facing,
  }));
  const at = move.poses[move.poses.length - 1];
  // A new pose or a turn: from where the figure is to where it goes.
  if (pose !== at || facing !== move.to) {
    setMove({
      poses: path(at, pose, facing !== move.to),
      from: move.to,
      to: facing,
    });
  }

  useEffect(() => {
    const end = move.poses.length - 1;
    if (end === 0 || reduced) {
      t.setValue(Math.max(end, 1));
      return;
    }
    t.setValue(0);
    const moving = Animated.timing(t, {
      toValue: end,
      duration: POSE_MS * end,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    });
    moving.start();
    return () => moving.stop();
  }, [move, t, reduced]);

  useEffect(() => {
    if (!breathing || reduced) {
      if (reduced) {
        b.setValue(0);
        return;
      }
      const settling = Animated.timing(b, {
        toValue: 0,
        duration: SETTLE_MS,
        useNativeDriver: true,
      });
      settling.start();
      return () => settling.stop();
    }
    const half = {
      duration: breathMs / 2,
      easing: Easing.inOut(Easing.sin),
      useNativeDriver: true,
    };
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(b, { ...half, toValue: 1 }),
        Animated.timing(b, { ...half, toValue: 0 }),
      ]),
    );
    breathe.start();
    return () => breathe.stop();
  }, [breathing, breathMs, reduced, b]);

  const line = LINE_SHARE * height;
  const working = useMemo(
    () => (look === "full" ? workingOf(breath) : undefined),
    [look, breath],
  );
  const frame: Frame = useMemo(
    () => ({ t, b, move, breath, height, line, working }),
    [t, b, move, breath, height, line, working],
  );
  // Where the movement ends, behind the figure: the same limbs at the far
  // end of the breath, only the ones that work, as an outline.
  const ghost: Frame | null = useMemo(
    () =>
      working !== undefined && working.size > 0
        ? { t, b: DEEPEST, move, breath, height, line, working, ghost: true }
        : null,
    [t, move, breath, height, line, working],
  );

  const { lift, slide, scaleX, rest } = useMemo(() => {
    const last = move.poses[move.poses.length - 1];
    // The hip rises and falls with the pose: a kneeling figure sits lower.
    const ground = keyframes(move.poses.map((p) => -grounding(p) * height));
    const sink = (grounding(last) - grounding(deepen(last, breath))) * height;
    // Turning round: narrow to the edge while standing, open the other way.
    const middle = (move.poses.length - 1) / 2;
    return {
      // The outline is drawn where the hip will be at the far end.
      rest: b.interpolate({ inputRange: [0, 1], outputRange: [sink, 0] }),
      lift: Animated.add(
        t.interpolate(ground),
        b.interpolate({ inputRange: [0, 1], outputRange: [0, sink] }),
      ),
      // A pose that reaches far slides back, to stay whole on the screen.
      // The figure looks to the left, so back is to the right.
      slide: t.interpolate(keyframes(move.poses.map((p) => drift(p) * height))),
      scaleX:
        move.from === move.to
          ? move.to
          : t.interpolate({
              inputRange: [0, middle - 0.3, middle + 0.3, move.poses.length - 1],
              outputRange: [move.from, move.from, move.to, move.to],
            }),
    };
  }, [t, b, move, breath, height]);
  const shoulders = -LENGTH.torso * height * (1 - SHOULDER_SHARE);

  return (
    <Animated.View
      style={[styles.stage, { height, transform: [{ scaleX }] }]}
      testID={testID}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {mat && (
        <View
          testID="figure-mat"
          style={[
            styles.mat,
            {
              width: height * MAT_WIDTH,
              height: height * MAT_SHARE,
              borderRadius: (height * MAT_SHARE) / 2,
              bottom: -height * MAT_DROP,
            },
          ]}
        />
      )}
      <Animated.View
        style={[
          styles.hip,
          { transform: [{ translateX: slide }, { translateY: lift }] },
        ]}
      >
        {ghost !== null && (
          <Animated.View
            testID="figure-ghost"
            style={[styles.joint, { transform: [{ translateY: rest }] }]}
          >
            <Body frame={ghost} shoulders={shoulders} />
          </Animated.View>
        )}
        <Body frame={frame} shoulders={shoulders} />
      </Animated.View>
    </Animated.View>
  );
}

/** Every limb of the figure, hanging from the hip. */
function Body({ frame, shoulders }: { frame: Frame; shoulders: number }) {
  return (
    <>
      <Limb segment="thighFar" frame={frame} far>
        <Limb segment="shinFar" frame={frame} far>
          <Limb segment="footFar" frame={frame} far />
        </Limb>
      </Limb>
      <Limb segment="torso" frame={frame}>
        <View style={[styles.joint, { top: shoulders }]}>
          <Limb segment="upperArmFar" frame={frame} far>
            <Limb segment="forearmFar" frame={frame} far />
          </Limb>
        </View>
        <Limb segment="head" frame={frame} />
        <View style={[styles.joint, { top: shoulders }]}>
          <Limb segment="upperArmNear" frame={frame}>
            <Limb segment="forearmNear" frame={frame} />
          </Limb>
        </View>
      </Limb>
      <Limb segment="thighNear" frame={frame}>
        <Limb segment="shinNear" frame={frame}>
          <Limb segment="footNear" frame={frame} />
        </Limb>
      </Limb>
    </>
  );
}

/**
 * The figure, drawn again only when what it is told changes (TASK-535 part
 * A): the seconds of the stretching screen around it do not redraw it.
 */
export const Figure = memo(FigureView);

const styles = StyleSheet.create({
  stage: {
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  // The hip, its point at the floor until lifted by the pose.
  hip: {
    width: 2 * JOINT,
    height: 2 * JOINT,
    marginBottom: -JOINT,
  },
  // A joint in its parent's frame: both are squares of the same side, so
  // (0, 0) puts this joint's point on the parent's.
  joint: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 2 * JOINT,
    height: 2 * JOINT,
  },
  part: {
    position: "absolute",
    backgroundColor: color.text,
  },
  mat: {
    position: "absolute",
    alignSelf: "center",
    maxWidth: "100%",
    backgroundColor: color.surfaceRaised,
  },
});
