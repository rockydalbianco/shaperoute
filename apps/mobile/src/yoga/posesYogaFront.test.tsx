import { act, render, screen } from "@testing-library/react-native";

import { POSE_MS } from "../stretch/Figure";
import { FigureFront } from "../stretch/FigureFront";
import { BREATH_MAX_DEGREES } from "../stretch/poses";
import {
  deepenFront,
  FRONT_LENGTH,
  FRONT_SEGMENTS,
  frontBones,
  frontBox,
  frontDrift,
  frontGrounding,
  type FrontPoint,
  type FrontPose,
  HIP_HALF,
  mirrorFront,
  mirrorFrontBreath,
} from "../stretch/posesFront";
import { YOGA_EXERCISES } from "./exercisesYoga";
import {
  COW_FACE,
  COW_FACE_BREATH,
  EAGLE,
  EAGLE_BREATH,
  GODDESS,
  GODDESS_BREATH,
  HALF_MOON,
  HALF_MOON_BREATH,
  RECLINED_BUTTERFLY,
  RECLINED_BUTTERFLY_BREATH,
  REVERSE_WARRIOR,
  REVERSE_WARRIOR_BREATH,
  SIDE_ANGLE,
  SIDE_ANGLE_BREATH,
  SIDE_PLANK,
  TREE,
  TREE_BREATH,
  TRIANGLE,
  TRIANGLE_BREATH,
  WARRIOR_TWO,
  WARRIOR_TWO_BREATH,
} from "./posesYogaFront";

const LEG = FRONT_LENGTH.thighLeft + FRONT_LENGTH.shinLeft;
/** How close counts as touching, in shares of the height. */
const ON = 0.02;

function apart(a: FrontPoint, b: FrontPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** How far two directions are from each other, in degrees: 0 to 180. */
function turn(a: number, b: number): number {
  return Math.abs(((((a - b) % 360) + 540) % 360) - 180);
}

/** How far `point` is from the bar between `from` and `to`. */
function offBar(point: FrontPoint, from: FrontPoint, to: FrontPoint): number {
  const length = apart(from, to);
  const along =
    ((point.x - from.x) * (to.x - from.x) + (point.y - from.y) * (to.y - from.y)) /
    (length * length);
  const share = Math.max(0, Math.min(1, along));
  return apart(point, {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
  });
}

const fronts = YOGA_EXERCISES.filter((exercise) => exercise.front !== undefined);

describe("the yoga poses seen from the front, on either side", () => {
  it("are eleven, each with a breath of a few degrees", () => {
    expect(fronts.map((exercise) => exercise.key)).toEqual([
      "warrior2",
      "reverseWarrior",
      "triangle",
      "sideAngle",
      "goddess",
      "tree",
      "eagle",
      "halfMoon",
      "sidePlank",
      "cowFace",
      "reclinedButterfly",
    ]);
    for (const exercise of fronts) {
      const turns = Object.values(exercise.frontBreath ?? {});
      expect(turns.length).toBeGreaterThan(0);
      for (const degrees of turns) {
        expect(Math.abs(degrees ?? 0)).toBeGreaterThan(0);
        expect(Math.abs(degrees ?? 0)).toBeLessThanOrEqual(BREATH_MAX_DEGREES);
      }
      for (const segment of FRONT_SEGMENTS) {
        expect(typeof exercise.front?.[segment]).toBe("number");
      }
    }
  });

  it("stay whole on a narrow phone and in their box, at rest and on a breath", () => {
    for (const exercise of fronts) {
      const front = exercise.front as FrontPose;
      const breath = exercise.frontBreath ?? {};
      for (const [pose, way] of [
        [front, breath],
        [mirrorFront(front), mirrorFrontBreath(breath)],
      ] as const) {
        const slid = frontDrift(pose);
        for (const each of [pose, deepenFront(pose, way)]) {
          const { left, right, top, bottom } = frontBox(each);
          // Half a narrow phone is about half the figure's height.
          expect({ key: exercise.key, ok: right + slid < 0.48 }).toEqual({
            key: exercise.key,
            ok: true,
          });
          expect({ key: exercise.key, ok: left + slid > -0.48 }).toEqual({
            key: exercise.key,
            ok: true,
          });
          expect(bottom - top).toBeLessThan(1.1);
        }
      }
    }
  });

  it("stand or sit on the lowest point, never deeper than a leg, unless seen from above", () => {
    for (const exercise of fronts) {
      const front = exercise.front as FrontPose;
      const deep = deepenFront(front, exercise.frontBreath ?? {});
      for (const pose of [front, deep]) {
        if (pose.above === true) {
          const { top, bottom } = frontBox(pose);
          expect(frontGrounding(pose)).toBeCloseTo(
            bottom + (1 - (bottom - top)) / 2,
            6,
          );
        } else {
          expect({
            key: exercise.key,
            ok: frontGrounding(pose) <= LEG + 0.001,
          }).toEqual({ key: exercise.key, ok: true });
        }
      }
      expect(Math.abs(frontGrounding(deep) - frontGrounding(front))).toBeLessThan(0.05);
    }
    // Only the reclined butterfly is seen from above; none keeps its feet planted.
    expect(fronts.filter((e) => e.front?.above).map((e) => e.key)).toEqual([
      "reclinedButterfly",
    ]);
    expect(fronts.filter((e) => e.front?.planted)).toEqual([]);
  });

  it("are drawn, breathing, on either side", async () => {
    jest.useFakeTimers();
    try {
      for (const exercise of fronts) {
        const { rerender, unmount } = await render(
          <FigureFront
            pose={exercise.front as FrontPose}
            breath={exercise.frontBreath}
            breathing
            height={300}
            testID="pose"
          />,
        );
        await act(() => jest.advanceTimersByTimeAsync(POSE_MS * 2));
        await rerender(
          <FigureFront
            pose={exercise.front as FrontPose}
            breath={exercise.frontBreath}
            breathing
            height={300}
            mirrored
            testID="pose"
          />,
        );
        await act(() => jest.advanceTimersByTimeAsync(POSE_MS * 3));
        expect(
          screen.getByTestId("pose", { includeHiddenElements: true }),
        ).toBeTruthy();
        await unmount();
      }
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("the three poses on the legs of the second warrior", () => {
  it("bend one knee out over its foot and keep the other leg straight, both feet on the floor", () => {
    for (const pose of [
      WARRIOR_TWO,
      deepenFront(WARRIOR_TWO, WARRIOR_TWO_BREATH),
      REVERSE_WARRIOR,
      SIDE_ANGLE,
    ]) {
      const { shinLeft, shinRight, thighLeft } = frontBones(pose);
      expect(Math.abs(shinLeft.to.x - thighLeft.to.x)).toBeLessThan(0.01);
      expect(thighLeft.to.x).toBeLessThan(-0.2);
      expect(pose.shinRight).toBeCloseTo(pose.thighRight, 6);
      expect(Math.abs(shinLeft.to.y - shinRight.to.y)).toBeLessThan(0.005);
      expect(shinRight.to.x - shinLeft.to.x).toBeGreaterThan(0.6);
    }
    expect(REVERSE_WARRIOR.thighLeft).toBe(WARRIOR_TWO.thighLeft);
    expect(SIDE_ANGLE.thighRight).toBe(WARRIOR_TWO.thighRight);
  });

  it("hold both arms out level for the second warrior, the body upright", () => {
    const deep = deepenFront(WARRIOR_TWO, WARRIOR_TWO_BREATH);
    for (const pose of [WARRIOR_TWO, deep]) {
      const { forearmLeft, forearmRight, upperArmLeft } = frontBones(pose);
      expect(pose.torso).toBe(180);
      expect(forearmLeft.to.y).toBeCloseTo(upperArmLeft.from.y, 6);
      expect(forearmRight.to.y).toBeCloseTo(upperArmLeft.from.y, 6);
      expect(forearmLeft.to.x).toBeLessThan(-0.35);
      expect(forearmRight.to.x).toBeGreaterThan(0.35);
    }
    // The head leans toward the bent knee, and the hip sinks on a breath.
    expect(frontBones(WARRIOR_TWO).head.to.x).toBeLessThan(0);
    expect(frontGrounding(deep)).toBeLessThan(frontGrounding(WARRIOR_TWO));
  });

  it("lean back over the straight leg for the reverse warrior, one hand down it and one up and over", () => {
    const deep = deepenFront(REVERSE_WARRIOR, REVERSE_WARRIOR_BREATH);
    for (const pose of [REVERSE_WARRIOR, deep]) {
      const { forearmLeft, forearmRight, head, thighRight, torso } = frontBones(pose);
      expect(torso.to.x).toBeGreaterThan(0.05);
      expect(forearmLeft.to.y).toBeLessThan(head.to.y);
      expect(forearmLeft.to.x).toBeGreaterThan(0);
      // The lower hand is on the straight leg, above the knee.
      expect(offBar(forearmRight.to, thighRight.from, thighRight.to)).toBeLessThan(
        0.03,
      );
    }
    expect(frontBones(deep).torso.to.x).toBeGreaterThan(
      frontBones(REVERSE_WARRIOR).torso.to.x,
    );
    // On a breath that hand slides down the leg.
    expect(frontBones(deep).forearmRight.to.y).toBeGreaterThan(
      frontBones(REVERSE_WARRIOR).forearmRight.to.y,
    );
  });

  it("lean over the bent knee for the side angle: one line with the straight leg, the forearm on the thigh", () => {
    expect(turn(SIDE_ANGLE.torso, SIDE_ANGLE.thighRight)).toBeGreaterThan(178);
    const deep = deepenFront(SIDE_ANGLE, SIDE_ANGLE_BREATH);
    for (const pose of [SIDE_ANGLE, deep]) {
      const { forearmLeft, forearmRight, head, thighLeft, upperArmLeft } =
        frontBones(pose);
      expect(offBar(upperArmLeft.to, thighLeft.from, thighLeft.to)).toBeLessThan(0.03);
      expect(offBar(forearmLeft.to, thighLeft.from, thighLeft.to)).toBeLessThan(0.03);
      // The top hand is past the head, on the side the body leans to.
      expect(forearmRight.to.x).toBeLessThan(head.to.x);
      expect(forearmRight.to.y).toBeLessThan(head.to.y);
    }
  });
});

describe("the other yoga poses seen from the front, one by one", () => {
  it("tip the body level over one straight leg for the triangle, a hand on that shin and one straight up", () => {
    const deep = deepenFront(TRIANGLE, TRIANGLE_BREATH);
    for (const pose of [TRIANGLE, deep]) {
      const { forearmLeft, forearmRight, shinLeft, shinRight, thighLeft, torso } =
        frontBones(pose);
      expect(pose.shinLeft).toBe(pose.thighLeft);
      expect(pose.shinRight).toBe(pose.thighRight);
      expect(shinLeft.to.y).toBeCloseTo(shinRight.to.y, 6);
      expect(shinRight.to.x - shinLeft.to.x).toBeGreaterThan(0.5);
      expect(torso.to.x).toBeLessThan(-0.25);
      // The lower hand on the shin, above the floor; the other arm upright.
      expect(offBar(forearmLeft.to, thighLeft.to, shinLeft.to)).toBeLessThan(0.04);
      expect(frontGrounding(pose) - forearmLeft.to.y).toBeGreaterThan(0.02);
      expect(pose.upperArmRight).toBe(180);
      expect(pose.forearmRight).toBe(180);
      expect(forearmRight.to.y).toBeLessThan(-0.4);
    }
  });

  it("bend both knees out for the goddess, the elbows at shoulder height and the hands up", () => {
    const deep = deepenFront(GODDESS, GODDESS_BREATH);
    for (const pose of [GODDESS, deep]) {
      const { forearmLeft, head, shinLeft, shinRight, thighLeft, thighRight } =
        frontBones(pose);
      const { upperArmLeft, upperArmRight } = frontBones(pose);
      expect(pose.thighLeft).toBe(-pose.thighRight);
      expect(thighLeft.to.x).toBeLessThan(-0.2);
      expect(thighRight.to.x).toBeGreaterThan(0.2);
      expect(shinLeft.to.y).toBeCloseTo(shinRight.to.y, 6);
      for (const arm of [upperArmLeft, upperArmRight]) {
        expect(Math.abs(arm.to.y - arm.from.y)).toBeLessThan(0.02);
      }
      expect(forearmLeft.to.y).toBeLessThan(head.from.y);
    }
    expect(frontGrounding(deep)).toBeLessThan(frontGrounding(GODDESS));
  });

  it("stand on one leg for the tree, the other foot on the inner thigh and the hands together", () => {
    const deep = deepenFront(TREE, TREE_BREATH);
    for (const pose of [TREE, deep]) {
      const { forearmLeft, forearmRight, shinLeft, shinRight, thighLeft, thighRight } =
        frontBones(pose);
      expect(shinRight.to.y).toBeCloseTo(LEG, 6);
      expect(shinRight.to.x).toBeCloseTo(HIP_HALF, 6);
      expect(thighLeft.to.x).toBeLessThan(-0.15);
      // On the thigh, above the knee: never on the knee itself.
      expect(offBar(shinLeft.to, thighRight.from, thighRight.to)).toBeLessThan(0.035);
      expect(shinLeft.to.y).toBeLessThan(thighRight.to.y - 0.05);
      expect(apart(forearmLeft.to, forearmRight.to)).toBeLessThan(ON);
      expect(forearmLeft.to.y).toBeLessThan(-0.1);
      expect(forearmLeft.to.y).toBeGreaterThan(-0.27);
    }
    expect(frontBones(deep).thighLeft.to.x).toBeLessThan(
      frontBones(TREE).thighLeft.to.x,
    );
  });

  it("wrap one leg over the other for the eagle and cross the arms in front, the forearms up", () => {
    const deep = deepenFront(EAGLE, EAGLE_BREATH);
    for (const pose of [EAGLE, deep]) {
      const { left, right } = frontBox(pose);
      expect(right - left).toBeLessThan(0.3);
      const b = frontBones(pose);
      // The thigh drawn on the left crosses to the right of the other knee.
      expect(b.thighLeft.to.x).toBeGreaterThan(b.thighRight.to.x);
      expect(frontGrounding(pose) - b.shinRight.to.y).toBeLessThan(0.001);
      expect(frontGrounding(pose) - b.shinLeft.to.y).toBeGreaterThan(0.02);
      // Each elbow is across the middle, and each hand above its elbow.
      expect(b.upperArmLeft.to.x).toBeGreaterThan(0);
      expect(b.upperArmRight.to.x).toBeLessThan(0);
      expect(b.forearmLeft.to.y).toBeLessThan(b.upperArmLeft.to.y - 0.1);
      expect(b.forearmRight.to.y).toBeLessThan(b.upperArmRight.to.y - 0.1);
    }
    expect(frontGrounding(deep)).toBeLessThan(frontGrounding(EAGLE));
  });

  it("tip over one leg for the half moon: that hand on the floor, the other leg level", () => {
    const deep = deepenFront(HALF_MOON, HALF_MOON_BREATH);
    for (const pose of [HALF_MOON, deep]) {
      const { forearmLeft, forearmRight, shinLeft, shinRight, torso } =
        frontBones(pose);
      expect(shinLeft.to.y).toBeCloseTo(LEG, 6);
      expect(frontGrounding(pose)).toBeCloseTo(LEG, 6);
      expect(frontGrounding(pose) - forearmLeft.to.y).toBeLessThan(ON);
      expect(torso.to.x).toBeLessThan(-0.25);
      expect(pose.shinRight).toBe(pose.thighRight);
      expect(shinRight.to.x).toBeGreaterThan(0.45);
      expect(Math.abs(shinRight.to.y)).toBeLessThan(0.13);
      expect(forearmRight.to.y).toBeLessThan(-0.25);
    }
    // The lifted leg goes past the edge: the figure slides to stay whole.
    expect(frontDrift(HALF_MOON)).toBeLessThan(0);
    expect(frontBones(deep).shinRight.to.y).toBeLessThan(
      frontBones(HALF_MOON).shinRight.to.y,
    );
  });

  it("hold one sloping line for the side plank, on a straight arm and both feet", () => {
    const { forearmLeft, forearmRight, head, shinLeft, shinRight, torso } =
      frontBones(SIDE_PLANK);
    const floor = frontGrounding(SIDE_PLANK);
    expect(turn(SIDE_PLANK.torso, SIDE_PLANK.thighLeft)).toBeGreaterThan(179.9);
    expect(SIDE_PLANK.shinLeft).toBe(SIDE_PLANK.thighLeft);
    expect(SIDE_PLANK.shinRight).toBe(SIDE_PLANK.thighRight);
    for (const y of [forearmLeft.to.y, shinLeft.to.y, shinRight.to.y]) {
      expect(floor - y).toBeLessThan(ON);
    }
    expect(SIDE_PLANK.upperArmLeft).toBe(0);
    expect(SIDE_PLANK.forearmLeft).toBe(0);
    // The feet to one side, the head to the other, the top hand highest.
    expect(shinRight.to.x).toBeGreaterThan(0.35);
    expect(head.to.x).toBeLessThan(torso.to.x);
    expect(forearmRight.to.y).toBeLessThan(head.to.y - 0.2);
  });

  it("stack the knees for the cow face, the hands meeting behind the back", () => {
    const deep = deepenFront(COW_FACE, COW_FACE_BREATH);
    for (const pose of [COW_FACE, deep]) {
      const b = frontBones(pose);
      expect(pose.torso).toBe(180);
      // The knees cross the middle, and each foot is out by the other hip.
      expect(b.thighLeft.to.x).toBeGreaterThan(0);
      expect(b.thighRight.to.x).toBeLessThan(0);
      expect(b.shinLeft.to.x).toBeGreaterThan(0.2);
      expect(b.shinRight.to.x).toBeLessThan(-0.2);
      // One elbow above its shoulder, one below; the hands on the spine.
      expect(b.upperArmRight.to.y).toBeLessThan(b.upperArmRight.from.y - 0.1);
      expect(b.upperArmLeft.to.y).toBeGreaterThan(b.upperArmLeft.from.y + 0.1);
      expect(Math.abs(b.forearmLeft.to.x)).toBeLessThan(ON);
      expect(Math.abs(b.forearmRight.to.x)).toBeLessThan(ON);
      expect(apart(b.forearmLeft.to, b.forearmRight.to)).toBeLessThan(0.05);
    }
  });

  it("let the knees fall open for the reclined butterfly, seen from above, the soles together", () => {
    expect(RECLINED_BUTTERFLY.above).toBe(true);
    const deep = deepenFront(RECLINED_BUTTERFLY, RECLINED_BUTTERFLY_BREATH);
    for (const pose of [RECLINED_BUTTERFLY, deep]) {
      const { forearmLeft, forearmRight, shinLeft, shinRight, thighLeft, thighRight } =
        frontBones(pose);
      expect(Math.abs(shinLeft.to.x)).toBeLessThan(0.01);
      expect(Math.abs(shinRight.to.x)).toBeLessThan(0.01);
      expect(shinLeft.to.y).toBeGreaterThan(thighLeft.to.y);
      expect(thighLeft.to.x).toBeLessThan(-0.15);
      expect(thighRight.to.x).toBeGreaterThan(0.15);
      // The arms rest away from the body, the same on both sides.
      expect(forearmLeft.to.x).toBeLessThan(-0.15);
      expect(forearmRight.to.x).toBeCloseTo(-forearmLeft.to.x, 6);
    }
    expect(frontBones(deep).thighLeft.to.x).toBeLessThan(
      frontBones(RECLINED_BUTTERFLY).thighLeft.to.x,
    );
  });
});
