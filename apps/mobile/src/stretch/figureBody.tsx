import { View } from "react-native";

import { color } from "../theme/tokens";

/**
 * The «full» look of the stretching figures (TASK-634 part B, the user's
 * choice of 2026-12-23 on a sketch; ADR-0485's note on the yellow): a body
 * with some volume instead of thin bars, the part that works in the brand
 * yellow, where the movement ends as an outline behind, and a mat under
 * what is done on the floor. Only the exercises that ask for it
 * (`Exercise.look`); every other figure is drawn as it always was.
 *
 * Still turned Views and no drawing library (ADR-0147): a limb is a
 * trapezoid made of one View's borders, with a round cap at each end.
 */

/** A limb or the torso, whichever side or twin it is. */
export type BodyPart = "torso" | "thigh" | "shin" | "foot" | "upperArm" | "forearm";

const PARTS: readonly BodyPart[] = [
  "torso",
  "thigh",
  "shin",
  "foot",
  "upperArm",
  "forearm",
];

/** `thighFar`, `thighLeft` → `thigh`; the head is no part: it stays a disc. */
export function partOf(segment: string): BodyPart | null {
  return PARTS.find((part) => segment.startsWith(part)) ?? null;
}

/** A part's width where it starts and where it ends, in shares of the height. */
export const FULL_WIDTH: Readonly<Record<BodyPart, readonly [number, number]>> = {
  torso: [0.1, 0.092],
  thigh: [0.078, 0.058],
  shin: [0.056, 0.04],
  foot: [0.04, 0.032],
  upperArm: [0.054, 0.044],
  forearm: [0.042, 0.032],
};

/** Seen from the front the torso is a trunk: hips to wider shoulders. */
export const FULL_TRUNK: readonly [number, number] = [0.16, 0.2];

/**
 * From how many degrees a segment's swing counts as the part that works.
 * A held pose breathes 12 degrees at most (`BREATH_MAX_DEGREES`): only a
 * movement goes past it, so a held figure has no yellow and no outline.
 */
export const WORKING_MIN_DEGREES = 14;

/** The segments of `breath` that work: the ones a movement swings. */
export function workingOf(
  breath: Readonly<Partial<Record<string, number>>>,
): ReadonlySet<string> {
  const out = new Set<string>();
  for (const [segment, degrees] of Object.entries(breath)) {
    if (Math.abs(degrees ?? 0) >= WORKING_MIN_DEGREES && partOf(segment) !== null) {
      out.add(segment);
    }
  }
  return out;
}

/** The dark edge round the yellow, in shares of the height. */
const EDGE_SHARE = 0.007;
/** The outline of where the movement ends. */
const GHOST_SHARE = 0.006;

/** A trapezoid with a round cap at each end, its start on the joint. */
function Shape({
  joint,
  length,
  from,
  to,
  fill,
  caps,
}: {
  joint: number;
  length: number;
  from: number;
  to: number;
  fill: string;
  caps: boolean;
}) {
  const wide = Math.max(from, to);
  const narrow = Math.min(from, to);
  const side = (wide - narrow) / 2;
  return (
    <>
      <View
        style={[
          {
            position: "absolute",
            left: joint - wide / 2,
            top: joint,
            width: wide,
            height: length,
            borderLeftWidth: side,
            borderRightWidth: side,
            borderLeftColor: "transparent",
            borderRightColor: "transparent",
          },
          // The border that carries the colour is the one at the wide end.
          from >= to
            ? { borderTopWidth: length, borderTopColor: fill }
            : { borderBottomWidth: length, borderBottomColor: fill },
        ]}
      />
      {caps && (
        <>
          <Cap joint={joint} at={0} width={from} fill={fill} />
          <Cap joint={joint} at={length} width={to} fill={fill} />
        </>
      )}
    </>
  );
}

function Cap({
  joint,
  at,
  width,
  fill,
}: {
  joint: number;
  at: number;
  width: number;
  fill: string;
}) {
  return (
    <View
      style={{
        position: "absolute",
        left: joint - width / 2,
        top: joint + at - width / 2,
        width,
        height: width,
        borderRadius: width / 2,
        backgroundColor: fill,
      }}
    />
  );
}

/** A frame as its joint's: a square, never an empty view (see `JOINT`). */
function frameOf(joint: number) {
  return {
    position: "absolute" as const,
    left: 0,
    top: 0,
    width: 2 * joint,
    height: 2 * joint,
  };
}

type BoneProps = {
  /** Half the side of the joint's frame: where the bone starts in it. */
  joint: number;
  /** The figure's height and the bone's length, in pixels. */
  height: number;
  length: number;
  /** Start and end width, in shares of the height. */
  width: readonly [number, number];
  /** The part that works: yellow, with a dark edge so it reads on any tone. */
  working?: boolean;
  /** Where the movement ends: an outline only, or nothing if it does not work. */
  ghost?: boolean;
  /** No round caps: the trunk seen from the front, closed by its bars. */
  flat?: boolean;
  opacity?: number;
};

/** One part of the full figure, inside its joint's frame. */
export function FullBone({
  joint,
  height,
  length,
  width,
  working = false,
  ghost = false,
  flat = false,
  opacity = 1,
}: BoneProps) {
  const from = width[0] * height;
  const to = width[1] * height;
  if (ghost) {
    if (!working) {
      return null;
    }
    const wide = (from + to) / 2;
    return (
      <View
        style={{
          position: "absolute",
          left: joint - wide / 2,
          top: joint - wide / 2,
          width: wide,
          height: length + wide,
          borderRadius: wide / 2,
          borderWidth: Math.max(1.5, GHOST_SHARE * height),
          borderColor: color.textMuted,
          borderStyle: "dashed",
        }}
      />
    );
  }
  if (!working) {
    return (
      <View style={[frameOf(joint), { opacity }]}>
        <Shape
          joint={joint}
          length={length}
          from={from}
          to={to}
          fill={color.text}
          caps={!flat}
        />
      </View>
    );
  }
  // The yellow alone is 1.4:1 on a light background: the edge in the text
  // colour is what gives the part its shape on every tone.
  const edge = Math.max(1.5, EDGE_SHARE * height);
  return (
    <View style={[frameOf(joint), { opacity }]}>
      <Shape
        joint={joint}
        length={length}
        from={from + 2 * edge}
        to={to + 2 * edge}
        fill={color.text}
        caps
      />
      <Shape
        joint={joint}
        length={length}
        from={from}
        to={to}
        fill={color.accent}
        caps
      />
    </View>
  );
}

/** How thick the mat's line under a figure on the floor is. */
export const MAT_SHARE = 0.022;
/** The room a mat seen from above leaves round the figure lying on it. */
export const MAT_MARGIN = 0.07;
