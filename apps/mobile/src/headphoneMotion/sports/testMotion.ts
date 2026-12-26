import type { MotionSample } from "./sample";
import type { Vec3 } from "./vectors";

/**
 * Made-up movements for the tests (TASK-627), as a real headphone would
 * read them: a body that turns, pitches and rolls, and a headphone lying
 * in it any way. Gravity, the rotation a second and the user's
 * acceleration come out in the headphone's own axes, as iOS gives them,
 * so a calculation that only works with the headphone lying straight
 * fails here.
 */

/** Rows of a rotation. */
export type Turn = readonly [Vec3, Vec3, Vec3];

const RADIANS = Math.PI / 180;

const STRAIGHT: Turn = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

function aboutX(degrees: number): Turn {
  const c = Math.cos(degrees * RADIANS);
  const s = Math.sin(degrees * RADIANS);
  return [
    [1, 0, 0],
    [0, c, -s],
    [0, s, c],
  ];
}

function aboutY(degrees: number): Turn {
  const c = Math.cos(degrees * RADIANS);
  const s = Math.sin(degrees * RADIANS);
  return [
    [c, 0, s],
    [0, 1, 0],
    [-s, 0, c],
  ];
}

function aboutZ(degrees: number): Turn {
  const c = Math.cos(degrees * RADIANS);
  const s = Math.sin(degrees * RADIANS);
  return [
    [c, -s, 0],
    [s, c, 0],
    [0, 0, 1],
  ];
}

function times(one: Turn, other: Turn): Turn {
  const cell = (row: number, column: number) =>
    one[row][0] * other[0][column] +
    one[row][1] * other[1][column] +
    one[row][2] * other[2][column];
  return [
    [cell(0, 0), cell(0, 1), cell(0, 2)],
    [cell(1, 0), cell(1, 1), cell(1, 2)],
    [cell(2, 0), cell(2, 1), cell(2, 2)],
  ];
}

function flipped(one: Turn): Turn {
  return [
    [one[0][0], one[1][0], one[2][0]],
    [one[0][1], one[1][1], one[2][1]],
    [one[0][2], one[1][2], one[2][2]],
  ];
}

function turned(one: Turn, vector: Vec3): Vec3 {
  return [
    one[0][0] * vector[0] + one[0][1] * vector[1] + one[0][2] * vector[2],
    one[1][0] * vector[0] + one[1][1] * vector[1] + one[1][2] * vector[2],
    one[2][0] * vector[0] + one[2][1] * vector[1] + one[2][2] * vector[2],
  ];
}

/** A way the headphone lies in the body: any three angles do. */
export function lying(aDeg: number, bDeg: number, cDeg: number): Turn {
  return times(times(aboutZ(aDeg), aboutY(bDeg)), aboutX(cDeg));
}

/** Where the body is at a moment. Its own axes: forward, left, up. */
export type Body = {
  /** Degrees to the right of where it started, seen from above. */
  headingDeg?: number;
  /** Degrees nose down. */
  pitchDeg?: number;
  /** Degrees leaning to the right. */
  rollDeg?: number;
  /** How fast it speeds up, in g: upwards, and along its heading. */
  upG?: number;
  forwardG?: number;
  leftG?: number;
};

/** From the body's axes to the world's (north, west, up). */
function bodyTurn(body: Body): Turn {
  return times(
    times(aboutZ(-(body.headingDeg ?? 0)), aboutY(body.pitchDeg ?? 0)),
    aboutX(body.rollDeg ?? 0),
  );
}

/**
 * `seconds` of samples at `hz` a second of a body moving as `at(t)` says,
 * read by a headphone lying in it as `mount` says (straight unless told).
 */
export function motion(
  seconds: number,
  at: (t: number) => Body,
  mount: Turn = STRAIGHT,
  hz = 25,
): MotionSample[] {
  const whole = (t: number) => times(bodyTurn(at(t)), mount);
  // A thousandth of a second each side: the rotation a second is how the
  // headphone's own axes move between the two.
  const step = 0.001;
  return Array.from({ length: Math.round(seconds * hz) + 1 }, (_, index) => {
    const t = index / hz;
    const body = at(t);
    const now = whole(t);
    const toOwn = flipped(now);
    const moved = times(toOwn, whole(t + step));
    const before = times(toOwn, whole(t - step));
    const rate = (row: number, column: number) =>
      (moved[row][column] -
        before[row][column] -
        (moved[column][row] - before[column][row])) /
      (4 * step) /
      RADIANS;
    const heading = aboutZ(-(body.headingDeg ?? 0));
    const speedingUp = turned(heading, [body.forwardG ?? 0, body.leftG ?? 0, 0]);
    // iOS gives the user's acceleration the other way round from the
    // movement (see `verticalG`).
    const felt = turned(toOwn, [
      -speedingUp[0],
      -speedingUp[1],
      -(speedingUp[2] + (body.upG ?? 0)),
    ]);
    const gravity = turned(toOwn, [0, 0, -1]);
    return {
      t,
      // The angles are not what these calculations read: a plain reading
      // of the headphone's own turn, not iOS's exact one.
      rollDeg: Math.atan2(now[2][1], now[2][2]) / RADIANS,
      pitchDeg: -Math.asin(Math.min(1, Math.max(-1, now[2][0]))) / RADIANS,
      yawDeg: Math.atan2(now[1][0], now[0][0]) / RADIANS,
      rotX: rate(2, 1),
      rotY: rate(0, 2),
      rotZ: rate(1, 0),
      accX: felt[0],
      accY: felt[1],
      accZ: felt[2],
      gravX: gravity[0],
      gravY: gravity[1],
      gravZ: gravity[2],
      side: "left" as const,
    };
  });
}
