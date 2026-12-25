/**
 * The plane geometry of the moving figure (TASK-676 part P). Lengths are
 * shares of the body's height, x to the right and y up, angles in degrees
 * with 0 to the right and 90 up. Nothing here knows about React Native.
 */

export type Point = { readonly x: number; readonly y: number };

const RAD = Math.PI / 180;

export function step(from: Point, degrees: number, length: number): Point {
  return {
    x: from.x + Math.cos(degrees * RAD) * length,
    y: from.y + Math.sin(degrees * RAD) * length,
  };
}

export function mix(a: number, b: number, share: number): number {
  return a + (b - a) * share;
}

export function between(a: Point, b: Point, share: number): Point {
  return { x: mix(a.x, b.x, share), y: mix(a.y, b.y, share) };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** The direction from `a` to `b`, in degrees. */
export function direction(a: Point, b: Point): number {
  return Math.atan2(b.y - a.y, b.x - a.x) / RAD;
}

/** How far `p` is from the segment `a`–`b`. */
export function toSegment(p: Point, a: Point, b: Point): number {
  const squared = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (squared === 0) {
    return distance(p, a);
  }
  const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / squared;
  return distance(p, between(a, b, Math.max(0, Math.min(1, along))));
}

/** The straightest a limb gets: a hair short of its whole length. */
const STRAIGHTEST = 0.998;

/**
 * An arm or a leg of two bones from `root` towards `target`: the middle
 * joint bends to the left of the way there with `side` 1, to the right with
 * -1. The bones keep their lengths, so what is too far is not reached.
 */
export function reach(
  root: Point,
  target: Point,
  first: number,
  second: number,
  side: 1 | -1,
): { joint: Point; end: Point } {
  const away = Math.max(
    Math.abs(first - second) + 1e-6,
    Math.min(distance(root, target), (first + second) * STRAIGHTEST),
  );
  const towards = direction(root, target);
  const cosine = (first ** 2 + away ** 2 - second ** 2) / (2 * first * away);
  const bend = Math.acos(Math.max(-1, Math.min(1, cosine))) / RAD;
  return {
    joint: step(root, towards + side * bend, first),
    end: step(root, towards, away),
  };
}

/** A key pose: its moment in the cycle, 0 to 1, and its numbers. */
export type Key<K extends string> = { readonly t: number } & Readonly<
  Record<K, number>
>;

/**
 * The numbers at `t`, on one smooth curve through the key poses (a monotone
 * cubic): it never stops at a pose on its way and never goes past one. It
 * rests at the first and the last, so a cycle closes without a jerk.
 */
export function along<K extends string>(
  names: readonly K[],
  keys: readonly Key<K>[],
  t: number,
): Record<K, number> {
  let i = 1;
  while (i < keys.length - 1 && t > keys[i].t) {
    i += 1;
  }
  const from = keys[i - 1];
  const to = keys[i];
  const wide = to.t - from.t;
  const u = (t - from.t) / wide;
  const out = {} as Record<K, number>;
  for (const name of names) {
    const slope = (n: number): number =>
      n < 1 || n >= keys.length
        ? 0
        : (keys[n][name] - keys[n - 1][name]) / (keys[n].t - keys[n - 1].t);
    const tangent = (n: number): number => {
      const before = slope(n);
      const after = slope(n + 1);
      return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    };
    out[name] =
      from[name] * (2 * u ** 3 - 3 * u ** 2 + 1) +
      wide * tangent(i - 1) * (u ** 3 - 2 * u ** 2 + u) +
      to[name] * (3 * u ** 2 - 2 * u ** 3) +
      wide * tangent(i) * (u ** 3 - u ** 2);
  }
  return out;
}

/** From 0 to 1 with a soft start and a soft end. */
export function ease(share: number): number {
  const u = Math.max(0, Math.min(1, share));
  return u ** 3 * (u * (u * 6 - 15) + 10);
}

/** A curve through `points`, with `parts` pieces between each two. */
export function smooth(points: readonly Point[], parts: number): Point[] {
  const last = points.length - 1;
  const out: Point[] = [];
  for (let i = 0; i < last; i += 1) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const d = points[Math.min(last, i + 2)];
    for (let j = 0; j < parts; j += 1) {
      const u = j / parts;
      const at = (k: "x" | "y"): number =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * u +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u ** 2 +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3);
      out.push({ x: at("x"), y: at("y") });
    }
  }
  out.push(points[last]);
  return out;
}

/** Angles made to follow one another the short way, with no jump of a turn. */
export function unwound(angles: readonly number[]): number[] {
  const out: number[] = [];
  for (const angle of angles) {
    const before = out[out.length - 1] ?? angle;
    out.push(angle - 360 * Math.round((angle - before) / 360));
  }
  return out;
}
