import {
  between,
  direction,
  distance,
  type Point,
  reach,
  smooth,
  step,
  unwound,
} from "./geometry";

/**
 * What an exercise of the moving figure is (TASK-676 part P, ADR-0492): the
 * body at any moment of one cycle, and what surrounds it. `BodyFigure.tsx`
 * draws it from `KEYFRAMES` moments worked out once, which the native side
 * then plays: no drawing again while it moves.
 */

/** The bones' lengths, in shares of the body's height. */
export const LENGTH = {
  /** One of the three parts of the back. */
  back: 0.1,
  upperArm: 0.15,
  forearm: 0.14,
  thigh: 0.24,
  shin: 0.23,
  foot: 0.075,
  /** From the top of the back to the middle of the head: a long neck. */
  neck: 0.13,
} as const;

/** Half widths, in shares of the body's height. */
export const HALF = {
  sleeve: 0.028,
  neck: 0.02,
  headWide: 0.054,
  headTall: 0.064,
} as const;

/** How much of the upper arm the short sleeve covers. */
export const SLEEVE = 0.45;

export type Arm = { shoulder: Point; elbow: Point; hand: Point };
export type Leg = { hip: Point; knee: Point; ankle: Point; foot: number };

/** A ring or a ball at one moment: its middle, half its two sizes as they are
 * seen, and how it leans. */
export type Round = { at: Point; turn: number; wide: number; tall: number };

/** The body at one moment. */
export type Body = {
  /** The hip, two points of the back and its top. */
  spine: readonly Point[];
  /** Where the neck and the head point. */
  head: number;
  armNear: Arm;
  armFar: Arm;
  legNear: Leg;
  /** None when the two legs lie side by side and one hides the other. */
  legFar?: Leg;
  /** How much each part works, 0 to 1: the yellow. */
  belly: number;
  thigh: number;
  /** The other side of the trunk from the belly: the back, or the waist. */
  back?: number;
  /** The hip's place along the reformer. */
  carriage?: number;
  /** What it holds, in every moment of the cycle or in none. */
  ring?: Round;
  ball?: Round;
  /** A band or a strap, from a point to another. */
  bands?: readonly { from: Point; to: Point }[];
};

export type Motion = {
  id: string;
  /** One cycle, there and back. */
  ms: number;
  /** The moment that says the exercise best: where a still figure is. */
  shown: number;
  /**
   * Which side the face and the belly are on: 1 to the right of who stands,
   * so up for who lies on the back with the head to the left; -1 the other.
   */
  facing: 1 | -1;
  /** The face towards who looks: a body seen from the front, not its side. */
  look?: "front";
  /** All that is drawn is inside this. */
  box: { left: number; right: number; top: number; bottom: number };
  /** The legs in front of the trunk, or behind it. */
  legsInFront: boolean;
  /** The mat, seen from its side or, lying on the side, from above. */
  mat?: { left: number; right: number; top: number; bottom: number };
  reformer?: boolean;
  /** With the straps, which come from a post behind the head. */
  straps?: boolean;
  /** Where the hand or the foot passes. */
  trail: readonly Point[];
  at: (t: number) => Body;
};

/** The back from the hip, one direction for each of its parts. */
export function backFrom(hip: Point, turns: readonly number[]): Point[] {
  const out = [hip];
  for (const turn of turns) {
    out.push(step(out[out.length - 1], turn, LENGTH.back));
  }
  return out;
}

/** The shoulder: below the top of the back, so the neck is seen above it. */
export function shoulderOf(spine: readonly Point[]): Point {
  return between(spine[2], spine[3], 0.6);
}

export function armTo(shoulder: Point, target: Point, side: 1 | -1): Arm {
  const { joint, end } = reach(shoulder, target, LENGTH.upperArm, LENGTH.forearm, side);
  return { shoulder, elbow: joint, hand: end };
}

export function legTo(hip: Point, target: Point, foot: number, side: 1 | -1): Leg {
  const { joint, end } = reach(hip, target, LENGTH.thigh, LENGTH.shin, side);
  return { hip, knee: joint, ankle: end, foot };
}

/**
 * A leg by the directions of its two bones. `long` is how much of it is seen
 * when it leaves the picture's plane, towards who looks or away: 1 is all.
 */
export function legBy(
  hip: Point,
  thigh: number,
  shin: number,
  foot: number,
  long = 1,
): Leg {
  const knee = step(hip, thigh, LENGTH.thigh * long);
  return { hip, knee, ankle: step(knee, shin, LENGTH.shin * long), foot };
}

/** The other arm or leg starts a little further away, up and to the right. */
export function beyond(p: Point): Point {
  return { x: p.x + 0.012, y: p.y + 0.008 };
}

export function headOf(body: Body): Point {
  return step(body.spine[body.spine.length - 1], body.head, LENGTH.neck);
}

/** How many pieces the back is drawn in, for each of its three parts. */
const PIECES = 4;
/** The back's half width from the hip (0) to its top (1). */
export function backHalf(share: number): number {
  return 0.052 - 0.009 * Math.sin(Math.PI * Math.min(1, share * 1.5)) - 0.008 * share;
}
/** The pieces of the back that carry the belly's yellow. */
export const BELLY = { first: 1, last: 8 } as const;
/** How far the belly's yellow is from the middle of the back. */
export const BELLY_OUT = 0.55;

export function backCurve(body: Body): Point[] {
  return smooth(body.spine, PIECES);
}

/** How many steps a cycle is played in. */
export const KEYFRAMES = 90;
export const MOMENTS: readonly number[] = Array.from(
  { length: KEYFRAMES + 1 },
  (_, i) => i / KEYFRAMES,
);

/** A bone along the cycle: where it starts, where it points, how long. */
export type Track = {
  x: number[];
  y: number[];
  turn: number[];
  length: number;
  /** The share of its length seen, only for a bone that leaves the plane. */
  long?: number[];
};

function bone(from: readonly Point[], to: readonly Point[]): Track {
  return {
    x: from.map((p) => p.x),
    y: from.map((p) => p.y),
    turn: unwound(from.map((p, i) => direction(p, to[i]))),
    // The pieces of the back stretch a little on a bend: the longest, so
    // that no gap opens.
    length: Math.max(...from.map((p, i) => distance(p, to[i]))),
  };
}

/** A bone of an arm or a leg: seen shorter when it leaves the plane. */
function limb(from: readonly Point[], to: readonly Point[]): Track {
  const track = bone(from, to);
  const long = from.map((p, i) => distance(p, to[i]) / track.length);
  return Math.min(...long) > 0.999 ? track : { ...track, long };
}

function pointing(from: readonly Point[], turns: readonly number[], length: number) {
  return bone(
    from,
    from.map((p, i) => step(p, turns[i], length)),
  );
}

/** A ring or a ball along the cycle. */
export type RoundTrack = {
  x: number[];
  y: number[];
  turn: number[];
  wide: number[];
  tall: number[];
};

function round(rounds: readonly Round[]): RoundTrack {
  return {
    x: rounds.map(({ at }) => at.x),
    y: rounds.map(({ at }) => at.y),
    turn: rounds.map(({ turn }) => turn),
    wide: rounds.map(({ wide }) => wide),
    tall: rounds.map(({ tall }) => tall),
  };
}

export type LegTracks = { thigh: Track; shin: Track; foot: Track };
export type ArmTracks = { upper: Track; lower: Track };
export type Tracks = {
  back: Track[];
  neck: Track;
  armNear: ArmTracks;
  armFar: ArmTracks;
  legNear: LegTracks;
  legFar: LegTracks | null;
  belly: number[];
  thigh: number[];
  /** The yellow of the back; null in an exercise where it does not work. */
  spine: number[] | null;
  carriage: number[] | null;
  ring: RoundTrack | null;
  ball: RoundTrack | null;
  bands: Track[];
};

/**
 * How much of the yellow shows for how much a part works: it comes and goes
 * quickly, so it is not a muddy half colour for long.
 */
export function glow(effort: number): number {
  const u = Math.max(0, Math.min(1, (effort - 0.3) / 0.3));
  return u * u * (3 - 2 * u);
}

function armTracks(arms: readonly Arm[]): ArmTracks {
  const elbows = arms.map((a) => a.elbow);
  return {
    upper: limb(
      arms.map((a) => a.shoulder),
      elbows,
    ),
    lower: limb(
      elbows,
      arms.map((a) => a.hand),
    ),
  };
}

function legTracks(legs: readonly Leg[]): LegTracks {
  const knees = legs.map((l) => l.knee);
  const ankles = legs.map((l) => l.ankle);
  return {
    thigh: limb(
      legs.map((l) => l.hip),
      knees,
    ),
    shin: limb(knees, ankles),
    foot: pointing(
      ankles,
      legs.map((l) => l.foot),
      LENGTH.foot,
    ),
  };
}

/** A whole cycle worked out, bone by bone, at `moments`. */
export function tracksOf(motion: Motion, moments = MOMENTS): Tracks {
  const bodies = moments.map(motion.at);
  const curves = bodies.map(backCurve);
  const far = bodies.flatMap((b) => (b.legFar === undefined ? [] : [b.legFar]));
  const rings = bodies.flatMap((b) => (b.ring === undefined ? [] : [b.ring]));
  const balls = bodies.flatMap((b) => (b.ball === undefined ? [] : [b.ball]));
  const carriage = bodies.flatMap((b) =>
    b.carriage === undefined ? [] : [b.carriage],
  );
  return {
    back: curves[0].slice(1).map((_, i) =>
      bone(
        curves.map((c) => c[i]),
        curves.map((c) => c[i + 1]),
      ),
    ),
    neck: pointing(
      bodies.map((b) => b.spine[b.spine.length - 1]),
      bodies.map((b) => b.head),
      LENGTH.neck,
    ),
    armNear: armTracks(bodies.map((b) => b.armNear)),
    armFar: armTracks(bodies.map((b) => b.armFar)),
    legNear: legTracks(bodies.map((b) => b.legNear)),
    legFar: far.length === bodies.length ? legTracks(far) : null,
    belly: bodies.map((b) => glow(b.belly)),
    thigh: bodies.map((b) => glow(b.thigh)),
    spine: bodies.some((b) => (b.back ?? 0) > 0)
      ? bodies.map((b) => glow(b.back ?? 0))
      : null,
    carriage: carriage.length === bodies.length ? carriage : null,
    ring: rings.length === bodies.length ? round(rings) : null,
    ball: balls.length === bodies.length ? round(balls) : null,
    bands: (bodies[0].bands ?? []).map((_, i) =>
      limb(
        bodies.map((b) => (b.bands ?? [])[i].from),
        bodies.map((b) => (b.bands ?? [])[i].to),
      ),
    ),
  };
}

/** Points `gap` apart along the way `at` goes from `from` to `to`. */
export function trailOf(
  at: (t: number) => Point,
  from: number,
  to: number,
  gap = 0.03,
): Point[] {
  const out = [at(from)];
  for (let i = 1; i <= 400; i += 1) {
    const p = at(from + ((to - from) * i) / 400);
    if (distance(p, out[out.length - 1]) >= gap) {
      out.push(p);
    }
  }
  return out;
}
