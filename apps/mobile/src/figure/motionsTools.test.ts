import { BRIDGE_BALL } from "./bridgeBall";
import { BRIDGE_RING } from "./bridgeRing";
import { distance, type Point, step } from "./geometry";
import { HUNDRED_RING } from "./hundredRing";
import { LEG_LOWERS_BALL } from "./legLowersBall";
import { LEG_PRESS_BAND } from "./legPressBand";
import { backHalf, type Body, LENGTH, MOMENTS, type Motion, tracksOf } from "./motion";
import { checkMotion, lowestOf } from "./motionChecks.testing";
import { ROLL_DOWN_BAND } from "./rollDownBand";
import { SEATED_ROW } from "./seatedRow";
import { SIDE_RING_PRESS } from "./sideRingPress";
import { SUPPORTED_CURL } from "./supportedCurl";

// TASK-676 part C3: the nine figures with the ring, the small ball, the band.

const ALL: readonly Motion[] = [
  BRIDGE_RING,
  HUNDRED_RING,
  SIDE_RING_PRESS,
  SUPPORTED_CURL,
  BRIDGE_BALL,
  LEG_LOWERS_BALL,
  ROLL_DOWN_BAND,
  SEATED_ROW,
  LEG_PRESS_BAND,
];
/** Where the knees are seen apart. */
const OUT_OF_PLANE: readonly Motion[] = [BRIDGE_RING, BRIDGE_BALL];

const all = (motion: Motion): Body[] => MOMENTS.map(motion.at);
const still = (points: readonly Point[]): void => {
  for (const p of points) {
    expect(distance(p, points[0])).toBeLessThan(1e-6);
  }
};
const works = (motion: Motion): string[] => {
  const bodies = all(motion);
  const parts: [string, boolean][] = [
    ["belly", bodies.some((b) => b.belly > 0.3)],
    ["thigh", bodies.some((b) => b.thigh > 0.3)],
    ["back", bodies.some((b) => (b.back ?? 0) > 0.3)],
  ];
  return parts.filter(([, on]) => on).map(([part]) => part);
};

describe.each(ALL.map((m) => [m.id, m] as const))("%s", (_, motion) => {
  checkMotion(motion, OUT_OF_PLANE.includes(motion));

  test("nothing goes under the mat", () => {
    for (const body of all(motion)) {
      expect(lowestOf(body)).toBeGreaterThan(-0.016);
      for (const round of [body.ring, body.ball]) {
        if (round !== undefined) {
          expect(round.at.y - round.tall).toBeGreaterThan(-0.002);
        }
      }
    }
  });
});

test("the yellow and the tool of each", () => {
  const tool = (motion: Motion) => {
    const { ring, ball, bands } = tracksOf(motion);
    return [ring && "ring", ball && "ball", bands.length > 0 && "band"].filter(Boolean);
  };
  expect(ALL.map((m) => [m.id, works(m), tool(m)])).toEqual([
    ["bridge-ring", ["thigh"], ["ring"]],
    ["hundred-ring", ["belly", "thigh"], ["ring"]],
    ["side-ring-press", ["thigh"], ["ring"]],
    ["supported-curl", ["belly"], ["ball"]],
    ["bridge-ball", ["thigh"], ["ball"]],
    ["leg-lowers-ball", ["belly"], ["ball"]],
    ["roll-down-band", ["belly"], ["band"]],
    ["seated-row", ["back"], ["band"]],
    ["leg-press-band", ["thigh"], ["band"]],
  ]);
});

test.each([BRIDGE_RING, BRIDGE_BALL].map((m) => [m.id, m] as const))(
  "%s: the hips stay high, the knees press the tool breathing out",
  (_, motion) => {
    const bodies = all(motion);
    still(bodies.map((b) => b.spine[0]));
    const { spine, legNear } = bodies[0];
    expect(spine[0].y).toBeGreaterThan(spine[3].y + 0.1);
    expect(legNear.knee.y).toBeGreaterThan(spine[0].y);
    const at = (t: number) => {
      const b = motion.at(t);
      return {
        knees: b.legNear.knee.x - (b.legFar?.knee.x ?? NaN),
        tool: (b.ring ?? b.ball)?.wide ?? NaN,
        thigh: b.thigh,
      };
    };
    expect(at(0.92).knees).toBeLessThan(at(0.42).knees * 0.7);
    expect(at(0.92).tool).toBeLessThan(at(0.42).tool * 0.8);
    expect(at(0.92).thigh).toBeGreaterThan(at(0.42).thigh);
  },
);

test("Hundred with ring: the ankles hold the ring, squeezed in the second five", () => {
  for (const { legNear, legFar, ring } of all(HUNDRED_RING)) {
    const gap = distance(legNear.ankle, legFar?.ankle ?? legNear.ankle);
    expect(Math.abs(gap / 2 - (ring?.tall ?? 0))).toBeLessThan(0.012);
  }
  const tall = (t: number) => HUNDRED_RING.at(t).ring?.tall ?? NaN;
  expect(tall(0.7)).toBeLessThan(tall(0.25) * 0.75);
});

test("Side-lying ring press: only the upper leg moves, onto a ring that gives", () => {
  const bodies = all(SIDE_RING_PRESS);
  still(bodies.map((b) => b.spine[3]));
  still(bodies.map((b) => b.legFar?.ankle ?? { x: NaN, y: NaN }));
  expect(SIDE_RING_PRESS.look).toBe("front");
  for (const { legNear, legFar, ring } of bodies) {
    const top = (ring?.at.y ?? NaN) + (ring?.tall ?? NaN);
    expect(Math.abs(legNear.ankle.y - 0.018 - top)).toBeLessThan(1e-6);
    expect(legNear.ankle.y).toBeGreaterThan((legFar?.ankle.y ?? NaN) + 0.1);
  }
  const [open, pressed] = [0.42, 0.92].map((t) => SIDE_RING_PRESS.at(t).ring);
  expect(pressed?.tall).toBeLessThan(open?.tall ?? NaN);
  expect(pressed?.wide).toBeGreaterThan(open?.wide ?? NaN);
});

test("Supported curl: the ball stays under the ribs, the pelvis on the mat", () => {
  const bodies = all(SUPPORTED_CURL);
  still(bodies.map((b) => b.spine[0]));
  still(bodies.map((b) => b.ball?.at ?? { x: NaN, y: NaN }));
  for (const { spine, ball } of bodies) {
    // The back's surface touches the ball: no gap, and not inside it.
    const gap =
      Math.min(...spine.map((p) => distance(p, ball?.at ?? p))) -
      (ball?.tall ?? 0) -
      backHalf(2 / 3);
    expect(Math.abs(gap)).toBeLessThan(0.03);
  }
  expect(SUPPORTED_CURL.at(0).spine[3].y).toBeGreaterThan(
    SUPPORTED_CURL.at(0.5).spine[3].y + 0.05,
  );
});

test("Leg lowers on the ball: the legs go down together, back and ball are still", () => {
  const bodies = all(LEG_LOWERS_BALL);
  still(bodies.map((b) => b.spine[0]));
  const { spine, ball } = bodies[0];
  expect((ball?.at.y ?? NaN) + (ball?.tall ?? NaN)).toBeCloseTo(
    spine[0].y - backHalf(0),
    2,
  );
  const heights = bodies.map((b) => b.legNear.ankle.y);
  expect(heights[0]).toBeCloseTo(Math.max(...heights));
  // Never lower than the back can hold.
  expect(Math.min(...heights)).toBeGreaterThan(spine[0].y + 0.3);
});

test("the band goes from the soles to the hands and longer when it is pulled", () => {
  for (const motion of [ROLL_DOWN_BAND, SEATED_ROW, LEG_PRESS_BAND]) {
    for (const { armNear, legNear, bands } of all(motion)) {
      const [band] = bands ?? [];
      const ends = [band.from, band.to];
      const toe = step(legNear.ankle, legNear.foot, LENGTH.foot);
      expect(Math.min(...ends.map((p) => distance(p, armNear.hand)))).toBeLessThan(
        1e-6,
      );
      expect(Math.min(...ends.map((p) => distance(p, toe)))).toBeLessThan(0.05);
    }
  }
  const long = (motion: Motion, t: number) => {
    const [{ from, to }] = motion.at(t).bands ?? [];
    return distance(from, to);
  };
  expect(long(ROLL_DOWN_BAND, 0.53)).toBeGreaterThan(long(ROLL_DOWN_BAND, 0) + 0.1);
  expect(long(SEATED_ROW, 0.95)).toBeGreaterThan(long(SEATED_ROW, 0.48) + 0.1);
  expect(long(LEG_PRESS_BAND, 0.95)).toBeGreaterThan(long(LEG_PRESS_BAND, 0.48) + 0.05);
});

test("Seated row: the elbows go behind the trunk, which does not move", () => {
  const bodies = all(SEATED_ROW);
  still(bodies.map((b) => b.spine[3]));
  const { armNear, spine } = SEATED_ROW.at(0.95);
  expect(armNear.elbow.x).toBeLessThan(spine[1].x - 0.04);
  expect(SEATED_ROW.at(0.95).back).toBeGreaterThan(SEATED_ROW.at(0.48).back ?? NaN);
});

test("Roll-down: the back goes down from the pelvis first", () => {
  const { spine } = ROLL_DOWN_BAND.at(0.32);
  const first = ROLL_DOWN_BAND.at(0).spine;
  const turned = (i: number) =>
    Math.abs(
      Math.atan2(spine[i + 1].y - spine[i].y, spine[i + 1].x - spine[i].x) -
        Math.atan2(first[i + 1].y - first[i].y, first[i + 1].x - first[i].x),
    );
  expect(turned(0)).toBeGreaterThan(turned(1));
  expect(turned(1)).toBeGreaterThan(turned(2));
});

test("Leg press: the trunk and the hands stay, the knees never lock", () => {
  const bodies = all(LEG_PRESS_BAND);
  still(bodies.map((b) => b.spine[3]));
  still(bodies.map((b) => b.armNear.hand));
  const reach = bodies.map((b) => distance(b.legNear.hip, b.legNear.ankle));
  expect(Math.max(...reach)).toBeGreaterThan(0.46);
  expect(Math.min(...reach)).toBeLessThan(0.36);
});
