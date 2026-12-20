import {
  FRAMES,
  framesOf,
  type Joint,
  type MachinePart,
  type Move,
  type Point,
  type Pose,
} from "./moves";

/**
 * What the figure of an exercise is drawn with, frame by frame: the
 * machine first, then the far limbs, the body and what moves in front.
 * The app (ExerciseFigure) and the gallery that checks the moves draw the
 * same parts, so what is looked at is what the phone shows.
 *
 * Every part has one value per frame (`FRAMES` + 1); a part that never
 * moves has the same value in each.
 */
export type Shade =
  /** The tubes of a machine and its levers. */
  | "frame"
  /** Seats, backs and pads: the soft parts of a machine. */
  | "pad"
  /** A cable, thin. */
  | "cable"
  /** The plates of a weight stack that stay down. */
  | "plate"
  /** The near limbs, the body and the head. */
  | "near"
  /** The far arm and leg, fainter. */
  | "far"
  /** What is lifted: in yellow, as the app's accent. */
  | "load";

/** A capsule from one point to another. */
export type Stroke = {
  kind: "stroke";
  shade: Shade;
  width: number;
  from: readonly Point[];
  to: readonly Point[];
};

/** A round dot, or a ring when `ring` gives its line's width. */
export type Disc = {
  kind: "disc";
  shade: Shade;
  radius: number;
  at: readonly Point[];
  ring?: number;
};

/** A rounded box round `at`, turned by `angle` degrees. */
export type Block = {
  kind: "block";
  shade: Shade;
  width: number;
  height: number;
  angle: number;
  at: readonly Point[];
};

export type Part = Stroke | Disc | Block;

/** The widths of the body, in the box's units. */
export const WIDTH = {
  torso: 5.2,
  limb: 3.8,
  head: 5.2,
  tube: 2.6,
  prop: 3.2,
  lever: 2.4,
  cable: 1,
} as const;

const LOAD_RADIUS = { plate: 6, dumbbell: 3.5, handle: 2.5 } as const;

/** How high the top plates of a stack go at the hardest point. */
const STACK_LIFT = 8;
/** The plates of a stack, in the box's units. */
const PLATE = 3.2;
const PLATE_GAP = 0.8;

const FAR_BONES: readonly (readonly [Joint, Joint])[] = [
  ["neck", "elbow2"],
  ["elbow2", "hand2"],
  ["hip", "knee2"],
  ["knee2", "foot2"],
];

const NEAR_LEGS: readonly (readonly [Joint, Joint])[] = [
  ["hip", "knee"],
  ["knee", "foot"],
  ["foot", "toe"],
];

const NEAR_ARM: readonly (readonly [Joint, Joint])[] = [
  ["neck", "elbow"],
  ["elbow", "hand"],
];

function still<T>(value: T): T[] {
  return Array.from({ length: FRAMES + 1 }, () => value);
}

function track(frames: readonly Pose[], joint: Joint): Point[] | null {
  if (frames[0][joint] === undefined) {
    return null;
  }
  return frames.map((pose) => pose[joint] as Point);
}

/**
 * How hard the move is at each frame, from 0 to 1: how far `joint` is from
 * where it starts, the first pose being the easy one.
 */
export function effortOf(frames: readonly Pose[], joint: Joint): number[] {
  const path = track(frames, joint);
  if (path === null) {
    return still(0);
  }
  const start = path[0];
  const away = path.map((point) =>
    Math.hypot(point[0] - start[0], point[1] - start[1]),
  );
  const most = Math.max(...away);
  return most === 0 ? still(0) : away.map((value) => value / most);
}

/** The top of a stack's moving plates at each frame. */
function stackTop(
  part: Extract<MachinePart, { kind: "stack" }>,
  frames: readonly Pose[],
) {
  const effort = effortOf(frames, part.by);
  const [x, y] = part.at;
  const [width] = part.size;
  return effort.map((value): Point => [x + width / 2, y - value * STACK_LIFT]);
}

function machineParts(
  move: Move,
  frames: readonly Pose[],
): { back: Part[]; front: Part[] } {
  const back: Part[] = [];
  const front: Part[] = [];
  const parts = move.machine ?? [];
  // The stacks first: a cable may start from the top of one.
  const tops: Point[][] = [];
  for (const part of parts) {
    if (part.kind === "stack") {
      tops.push(stackTop(part, frames));
    }
  }
  let stackIndex = 0;
  for (const part of parts) {
    switch (part.kind) {
      case "tube":
        back.push({
          kind: "stroke",
          shade: "frame",
          width: part.width ?? WIDTH.tube,
          from: still(part.from),
          to: still(part.to),
        });
        break;
      case "pad": {
        const [width, height] = part.size;
        back.push({
          kind: "block",
          shade: "pad",
          width,
          height,
          angle: part.angle ?? 0,
          at: still(part.at),
        });
        break;
      }
      case "stack": {
        const [x, y] = part.at;
        const [width, height] = part.size;
        const top = tops[stackIndex];
        stackIndex += 1;
        // The two rods the plates slide on.
        for (const rodX of [x + 1, x + width - 1]) {
          back.push({
            kind: "stroke",
            shade: "pad",
            width: WIDTH.cable,
            from: still<Point>([rodX, y - STACK_LIFT - 2]),
            to: still<Point>([rodX, y + height]),
          });
        }
        const count = Math.max(Math.floor(height / (PLATE + PLATE_GAP)), 3);
        for (let i = 0; i < count; i += 1) {
          const centerY = y + height - PLATE / 2 - i * (PLATE + PLATE_GAP);
          const moving = i >= count - 2;
          back.push({
            kind: "block",
            shade: moving ? "load" : "plate",
            width,
            height: PLATE,
            angle: 0,
            at: moving
              ? top.map((point): Point => [point[0], centerY - (y - point[1])])
              : still<Point>([x + width / 2, centerY]),
          });
        }
        break;
      }
      case "cable": {
        const end = track(frames, part.to);
        if (end === null) {
          break;
        }
        const points: Point[][] = [];
        if (part.fromStack === true && tops.length > 0) {
          points.push(tops[part.stack ?? 0]);
        }
        for (const point of part.via) {
          points.push(still(point));
        }
        points.push(end);
        for (let i = 0; i + 1 < points.length; i += 1) {
          back.push({
            kind: "stroke",
            shade: "cable",
            width: WIDTH.cable,
            from: points[i],
            to: points[i + 1],
          });
        }
        for (const point of part.via) {
          back.push({ kind: "disc", shade: "frame", radius: 1.8, at: still(point) });
        }
        break;
      }
      case "lever": {
        const end = track(frames, part.to);
        if (end === null) {
          break;
        }
        const offset = part.offset ?? [0, 0];
        const tip = end.map((point): Point => [
          point[0] + offset[0],
          point[1] + offset[1],
        ]);
        back.push({
          kind: "stroke",
          shade: "frame",
          width: WIDTH.lever,
          from: still(part.from),
          to: tip,
        });
        back.push({ kind: "disc", shade: "frame", radius: 2, at: still(part.from) });
        if (part.end === "roller") {
          front.push({ kind: "disc", shade: "pad", radius: 2.8, at: tip });
        } else if (part.end === "grip") {
          back.push({ kind: "disc", shade: "frame", radius: 2, at: tip });
        }
        break;
      }
      case "rider": {
        const at = track(frames, part.on);
        if (at === null) {
          break;
        }
        const offset = part.offset ?? [0, 0];
        const [width, height] = part.size;
        const list = part.inFront === true ? front : back;
        list.push({
          kind: "block",
          shade: part.shade ?? "pad",
          width,
          height,
          angle: part.angle ?? 0,
          at: at.map((point): Point => [point[0] + offset[0], point[1] + offset[1]]),
        });
        break;
      }
      case "armPad": {
        const from = track(frames, part.from);
        const to = track(frames, part.to);
        if (from === null || to === null) {
          break;
        }
        back.push({ kind: "stroke", shade: "pad", width: part.width ?? 6.5, from, to });
        break;
      }
    }
  }
  return { back, front };
}

function bone(
  frames: readonly Pose[],
  a: Joint,
  b: Joint,
  shade: Shade,
  width: number,
): Part | null {
  const from = track(frames, a);
  const to = track(frames, b);
  if (from === null || to === null) {
    return null;
  }
  return { kind: "stroke", shade, width, from, to };
}

/** Everything the figure of `move` is drawn with, back to front. */
export function partsOf(move: Move): Part[] {
  const frames = framesOf(move);
  const { back, front } = machineParts(move, frames);
  // A bench, a bar, a box: still lines behind the figure.
  const props: Part[] = (move.props ?? []).map(([x1, y1, x2, y2]) => ({
    kind: "stroke",
    shade: "frame",
    width: WIDTH.prop,
    from: still<Point>([x1, y1]),
    to: still<Point>([x2, y2]),
  }));
  const parts: Part[] = [...props, ...back];
  const farShade: Shade = move.front === true ? "near" : "far";
  const push = (part: Part | null) => {
    if (part !== null) {
      parts.push(part);
    }
  };
  const load = move.load;
  const loadRadius = load === undefined ? 0 : LOAD_RADIUS[load.kind];
  const loadAt = (joint: Joint) => {
    const at = track(frames, joint);
    if (at !== null) {
      parts.push({ kind: "disc", shade: "load", radius: loadRadius, at });
    }
  };
  for (const [a, b] of FAR_BONES) {
    push(bone(frames, a, b, farShade, WIDTH.limb));
  }
  if (load !== undefined) {
    loadAt(`${load.at}2` as Joint);
  }
  for (const [a, b] of NEAR_LEGS) {
    push(bone(frames, a, b, "near", WIDTH.limb));
  }
  push(bone(frames, "neck", "hip", "near", WIDTH.torso));
  for (const [a, b] of NEAR_ARM) {
    push(bone(frames, a, b, "near", WIDTH.limb));
  }
  const head = track(frames, "head");
  if (head !== null) {
    parts.push({ kind: "disc", shade: "near", radius: WIDTH.head, at: head });
  }
  if (load !== undefined) {
    loadAt(load.at);
  }
  parts.push(...front);
  return parts;
}

/** Whether a part stays where it is through the pass. */
export function isStill(part: Part): boolean {
  const lists: (readonly Point[])[] =
    part.kind === "stroke" ? [part.from, part.to] : [part.at];
  return lists.every((list) =>
    list.every((point) => point[0] === list[0][0] && point[1] === list[0][1]),
  );
}
