import { DOUBLE_LEG_STRETCH } from "./doubleLegStretch";
import { direction, distance, type Point, step } from "./geometry";
import { HUNDRED, HUNDRED_BEATS } from "./hundred";
import { type Body, LENGTH, MOMENTS, type Motion } from "./motion";
import { checkMotion, lowestOf } from "./motionChecks.testing";
import { ROLLING_LIKE_A_BALL } from "./rollingLikeABall";
import { SHOULDER_BRIDGE } from "./shoulderBridge";
import { SIDE_PLANK } from "./sidePlank";
import { SINGLE_LEG_CIRCLES } from "./singleLegCircles";
import { SINGLE_LEG_STRETCH } from "./singleLegStretch";
import { SPINE_STRETCH } from "./spineStretch";
import { SWIMMING } from "./swimming";
import { TEASER } from "./teaser";

// TASK-676 part C2: the ten figures on the mat besides Roll-up and Side kick.

const ALL: readonly Motion[] = [
  HUNDRED,
  SINGLE_LEG_CIRCLES,
  ROLLING_LIKE_A_BALL,
  SINGLE_LEG_STRETCH,
  DOUBLE_LEG_STRETCH,
  SPINE_STRETCH,
  SHOULDER_BRIDGE,
  SWIMMING,
  TEASER,
  SIDE_PLANK,
];
/** Where a limb comes towards who looks. */
const OUT_OF_PLANE: readonly Motion[] = [SINGLE_LEG_CIRCLES];

const all = (motion: Motion): Body[] => MOMENTS.map(motion.at);
const turns = (body: Body): number[] =>
  [0, 1, 2].map((i) => direction(body.spine[i], body.spine[i + 1]));
const still = (points: readonly Point[]): void => {
  for (const p of points) {
    expect(distance(p, points[0])).toBeLessThan(1e-6);
  }
};
/** Which part of the body is yellow at any moment. */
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
    }
  });
});

test("the yellow is on what each exercise works", () => {
  expect(ALL.map((m) => [m.id, works(m), m.facing])).toEqual([
    ["hundred", ["belly"], 1],
    ["single-leg-circles", ["thigh"], 1],
    ["rolling-like-a-ball", ["belly"], 1],
    ["single-leg-stretch", ["belly"], 1],
    ["double-leg-stretch", ["belly"], 1],
    ["spine-stretch", ["belly"], 1],
    ["shoulder-bridge", ["thigh"], 1],
    ["swimming", ["back"], -1],
    ["teaser", ["belly"], 1],
    // The waist on the side of the mat, the face being up.
    ["side-plank", ["back"], 1],
  ]);
});

test("Hundred: ten small beats of the arms, the rest is still", () => {
  const bodies = all(HUNDRED);
  still(bodies.map((b) => b.legNear.ankle));
  still(bodies.map((b) => b.spine[3]));
  const hands = Array.from(
    { length: 1000 },
    (_, i) => HUNDRED.at(i / 1000).armNear.hand.y,
  );
  const tops = hands.filter(
    (y, i) => y > hands[(i + 999) % 1000] && y >= hands[(i + 1) % 1000],
  );
  expect(tops).toHaveLength(HUNDRED_BEATS);
  expect(Math.max(...hands) - Math.min(...hands)).toBeLessThan(0.1);
});

test("Single leg circles: one leg goes round, the hips and the other leg are still", () => {
  const bodies = all(SINGLE_LEG_CIRCLES);
  still(bodies.map((b) => b.legNear.hip));
  still(bodies.map((b) => b.legFar?.ankle ?? { x: NaN, y: NaN }));
  // A circle, not a line there and back: down and up are two ways.
  const across = SINGLE_LEG_CIRCLES.at(0.25).legNear.ankle;
  const out = SINGLE_LEG_CIRCLES.at(0.75).legNear.ankle;
  expect(across.y - out.y).toBeGreaterThan(0.08);
});

test("Rolling like a ball: the shape never changes, the back stays on the mat", () => {
  const bodies = all(ROLLING_LIKE_A_BALL);
  const shape = (b: Body) => distance(b.spine[3], b.legNear.ankle);
  for (const body of bodies) {
    expect(shape(body)).toBeCloseTo(shape(bodies[0]));
  }
  // Balanced, the feet are off the mat; then it rolls to the shoulders.
  const { legNear } = bodies[0];
  expect(step(legNear.ankle, legNear.foot, LENGTH.foot).y).toBeGreaterThan(0.013);
  const back = ROLLING_LIKE_A_BALL.at(0.49);
  expect(back.spine[3].y).toBeLessThan(back.spine[0].y);
  expect(back.spine[3].x).toBeLessThan(bodies[0].spine[3].x - 0.2);
  expect(back.spine[0].x).toBeLessThan(bodies[0].spine[0].x - 0.05);
});

test("Single leg stretch: one knee in and one leg long, then they change", () => {
  still(all(SINGLE_LEG_STRETCH).map((b) => b.spine[3]));
  const reach = (t: number) => {
    const { legNear, legFar } = SINGLE_LEG_STRETCH.at(t);
    return [legNear, legFar ?? legNear].map((l) => distance(l.hip, l.ankle));
  };
  const [near, far] = reach(0);
  expect(far - near).toBeGreaterThan(0.1);
  const [nearAfter, farAfter] = reach(0.5);
  expect(nearAfter - farAfter).toBeGreaterThan(0.1);
});

test("Double leg stretch: arms and legs go away together, the trunk is still", () => {
  still(all(DOUBLE_LEG_STRETCH).map((b) => b.spine[3]));
  const open = (t: number) => {
    const { armNear, legNear } = DOUBLE_LEG_STRETCH.at(t);
    return distance(armNear.hand, legNear.ankle);
  };
  expect(open(0.45)).toBeGreaterThan(open(0) + 0.25);
});

test("Spine stretch: the back rounds from the head, over a pelvis that stays up", () => {
  const leaves = [2, 1, 0].map((part) =>
    MOMENTS.findIndex(
      (t) => turns(SPINE_STRETCH.at(0))[part] - turns(SPINE_STRETCH.at(t))[part] > 5,
    ),
  );
  expect(leaves[0]).toBeLessThan(leaves[1]);
  expect(leaves[1]).toBeLessThan(leaves[2]);
  expect(Math.min(...all(SPINE_STRETCH).map((b) => turns(b)[0]))).toBeGreaterThan(80);
});

test("Shoulder bridge: up from the tail to one line, the shoulders and feet still", () => {
  const bodies = all(SHOULDER_BRIDGE);
  still(bodies.map((b) => b.spine[3]));
  still(bodies.map((b) => b.legNear.ankle));
  const lifts = [0, 1, 2].map((part) =>
    MOMENTS.findIndex((t) => {
      const { spine } = SHOULDER_BRIDGE.at(t);
      return spine[part].y - spine[part + 1].y > 0.01;
    }),
  );
  expect(lifts[0]).toBeLessThan(lifts[1]);
  expect(lifts[1]).toBeLessThan(lifts[2]);
  const { spine, legNear } = SHOULDER_BRIDGE.at(0.42);
  // Neither sagging nor arched: the hip is near the line shoulder to knee.
  const line = direction(spine[3], legNear.knee);
  expect(Math.abs(direction(spine[3], spine[0]) - line)).toBeLessThan(5);
});

test("Swimming: the opposite arm and leg go up together, the back is still", () => {
  still(all(SWIMMING).map((b) => b.spine[3]));
  for (const t of [1 / 24, 3 / 24]) {
    const { armNear, armFar, legNear, legFar } = SWIMMING.at(t);
    const arm = armNear.hand.y - armFar.hand.y;
    const leg = legNear.ankle.y - (legFar?.ankle.y ?? NaN);
    expect(arm * leg).toBeLessThan(0);
  }
  // The arms are below the face, which looks at the mat.
  expect(SWIMMING.facing).toBe(-1);
});

test("Teaser: the trunk makes a V with the legs, which stay where they are", () => {
  const bodies = all(TEASER);
  still(bodies.map((b) => b.legNear.ankle));
  const { spine, armNear, legNear } = TEASER.at(0.55);
  const open = direction(spine[0], spine[3]) - direction(legNear.hip, legNear.ankle);
  expect(open).toBeGreaterThan(60);
  expect(open).toBeLessThan(90);
  // The arms along the legs.
  const arms = direction(armNear.shoulder, armNear.hand);
  expect(Math.abs(arms - direction(legNear.hip, legNear.ankle))).toBeLessThan(15);
});

test("Side plank: one line on a hand and the feet, the hips never sagging", () => {
  const bodies = all(SIDE_PLANK);
  still(bodies.map((b) => b.legNear.ankle));
  // The arm is as long as it can be: within a hair of the same place.
  for (const { armFar } of bodies) {
    expect(distance(armFar.hand, bodies[0].armFar.hand)).toBeLessThan(1e-3);
  }
  for (const { spine, legNear, armNear } of bodies) {
    const trunk = direction(spine[3], spine[0]);
    const legs = direction(spine[0], legNear.ankle);
    expect(Math.abs(trunk - legs)).toBeLessThan(12);
    expect(armNear.hand.y).toBeGreaterThan(armNear.shoulder.y + 0.25);
  }
});
