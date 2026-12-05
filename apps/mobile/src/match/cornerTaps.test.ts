import type { LatLon } from "@shaperoute/shared-types";
import { PITCH_ANGLE_SLACK_DEG } from "@shaperoute/shared-types";

import { fromPlane, toPlane, type Xy } from "../mapdraw/plane";
import type { TrackFix } from "../navigation/trackRecorder";
import { mainAxis, pitchOfTaps } from "./cornerTaps";

// The pitch from two taps on its opposite corners (TASK-552 part B5c): the
// way it lies is the way the track stretches most.

const ORIGIN: LatLon = [46.0671, 11.1214];
const T0 = Date.UTC(2026, 11, 5, 18);
const RAD = Math.PI / 180;

/** A point `along` metres in the direction `deg` (from east, turning to
 * north) and `across` metres to its left. */
function at(deg: number, along: number, across: number): LatLon {
  const u: Xy = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
  return fromPlane(ORIGIN, [
    along * u[0] - across * u[1],
    along * u[1] + across * u[0],
  ]);
}

/** Up and down a pitch lying at `deg`: 90 m long, 50 wide. */
function play(deg: number): TrackFix[] {
  return Array.from({ length: 200 }, (_, i) => ({
    point: at(deg, 5 + ((i * 7) % 80), 5 + ((i * 3) % 40)),
    timeMs: T0 + i * 5000,
    accuracyM: 5,
  }));
}

function angleOf([x, y]: Xy): number {
  return (((Math.atan2(y, x) / RAD + 180) % 180) + 180) % 180;
}

function sides(corners: readonly LatLon[]): number[] {
  const xy = corners.map((corner) => toPlane(corners[0], corner));
  return xy.map((here, i) => {
    const next = xy[(i + 1) % 4];
    return Math.hypot(next[0] - here[0], next[1] - here[1]);
  });
}

function corners(corners: readonly LatLon[]): number[] {
  const xy = corners.map((corner) => toPlane(corners[0], corner));
  return xy.map((here, i) => {
    const a = xy[(i + 3) % 4];
    const b = xy[(i + 1) % 4];
    const u = [a[0] - here[0], a[1] - here[1]];
    const v = [b[0] - here[0], b[1] - here[1]];
    const cos =
      (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]));
    return Math.acos(cos) / RAD;
  });
}

test("the main axis is the way the track stretches most", () => {
  for (const deg of [0, 30, 75, 120]) {
    expect(angleOf(mainAxis(ORIGIN, play(deg), []))).toBeCloseTo(deg, -1);
  }
  // Without fixes, east.
  expect(mainAxis(ORIGIN, [], [])).toEqual([1, 0]);
});

test("two opposite corners make the pitch lying as the track", () => {
  const fixes = play(30);
  const pitch = pitchOfTaps(at(30, 0, 0), at(30, 90, 50), fixes, []);
  expect(pitch).not.toBeNull();
  expect(pitch?.source).toBe("taps");
  if (pitch === null) {
    return;
  }
  const four = pitch.corners;
  const [long, short] = sides(four);
  expect(long).toBeCloseTo(90, -0.5);
  expect(short).toBeCloseTo(50, -0.5);
  // Right angles, as the API wants them.
  for (const angle of corners(four)) {
    expect(Math.abs(angle - 90)).toBeLessThan(PITCH_ANGLE_SLACK_DEG / 10);
  }
  // The second tap is the opposite corner, kept where it was tapped.
  const c = toPlane(at(30, 90, 50), four[2]);
  expect(Math.hypot(...c)).toBeLessThan(0.05);
});

test("the corners tapped in any order make the same pitch", () => {
  const fixes = play(75);
  const one = pitchOfTaps(at(75, 90, 0), at(75, 0, 50), fixes, []);
  const other = pitchOfTaps(at(75, 0, 50), at(75, 90, 0), fixes, []);
  expect(one).not.toBeNull();
  expect(other).not.toBeNull();
  for (const pitch of [one, other]) {
    const [a, b] = sides(pitch?.corners ?? []);
    const [long, short] = a > b ? [a, b] : [b, a];
    // The axis comes from the track, a few degrees off the pitch's own.
    expect(Math.abs(long - 90)).toBeLessThan(2);
    expect(Math.abs(short - 50)).toBeLessThan(2);
  }
});

test("taps too close or too far make no pitch", () => {
  const fixes = play(0);
  // A side of 8 m: two taps almost on the same line.
  expect(pitchOfTaps(at(0, 0, 0), at(0, 60, 8), fixes, [])).toBeNull();
  // A whole park.
  expect(pitchOfTaps(at(0, 0, 0), at(0, 200, 60), fixes, [])).toBeNull();
  expect(pitchOfTaps(at(0, 0, 0), at(0, 0, 0), fixes, [])).toBeNull();
});
