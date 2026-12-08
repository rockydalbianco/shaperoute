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
  type FrontPose,
  mirrorFront,
  mirrorFrontBreath,
} from "../stretch/posesFront";
import { YOGA_MORE_EXERCISES } from "./exercisesYogaMore";
import {
  BODY_SCAN,
  FOREARM_SIDE_PLANK,
  FOREARM_SIDE_PLANK_BREATH,
  GATE,
  GATE_BREATH,
  HALF_SIDE_PLANK,
  HALF_SIDE_PLANK_BREATH,
  RECLINED_EAGLE_TWIST,
  REVOLVED_HEAD_TO_KNEE,
  REVOLVED_HEAD_TO_KNEE_BREATH,
  SEATED_SIDE_BEND,
  SEATED_SIDE_BEND_BREATH,
  SEATED_WIDE_ANGLE,
  STAR,
  STAR_BREATH,
  WILD_THING,
  WILD_THING_BREATH,
} from "./posesYogaMoreFront";

const LEG = FRONT_LENGTH.thighLeft + FRONT_LENGTH.shinLeft;
/** How close counts as touching, in shares of the height. */
const ON = 0.02;

const fronts = YOGA_MORE_EXERCISES.filter((exercise) => exercise.front !== undefined);
/** The poses of part A3 seen from above, lying or folded on the floor. */
const SEEN_FROM_ABOVE = ["seatedWideAngle", "reclinedEagleTwist", "bodyScan"];

describe("the yoga poses of TASK-584 seen from the front, on either side", () => {
  it("are the star, the gate, the side planks and the seated and lying ones, each with every segment and a breath of a few degrees", () => {
    expect(fronts.map((exercise) => exercise.key)).toEqual([
      "star",
      "gate",
      "halfSidePlank",
      "forearmSidePlank",
      "wildThing",
      "seatedSideBend",
      "seatedWideAngle",
      "revolvedHeadToKnee",
      "reclinedEagleTwist",
      "bodyScan",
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

  it("stand, kneel or sit on the lowest point, never deeper than a leg, the hip still on a breath", () => {
    for (const exercise of fronts.filter(({ key }) => !SEEN_FROM_ABOVE.includes(key))) {
      const front = exercise.front as FrontPose;
      const deep = deepenFront(front, exercise.frontBreath ?? {});
      for (const pose of [front, deep]) {
        expect(pose.above).toBeUndefined();
        expect(pose.planted).toBeUndefined();
        expect(frontGrounding(pose)).toBeLessThanOrEqual(LEG + 0.001);
      }
      expect(Math.abs(frontGrounding(deep) - frontGrounding(front))).toBeLessThan(0.05);
    }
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

describe("the star and the gate", () => {
  it("open both feet wide for the star, the legs straight, the arms wide and up", () => {
    for (const pose of [STAR, deepenFront(STAR, STAR_BREATH)]) {
      const { forearmLeft, forearmRight, head, shinLeft, shinRight } = frontBones(pose);
      const ground = frontGrounding(pose);
      expect(ground - shinLeft.to.y).toBeLessThan(ON);
      expect(ground - shinRight.to.y).toBeLessThan(ON);
      expect(shinLeft.to.x).toBeLessThan(-0.15);
      expect(shinRight.to.x).toBeGreaterThan(0.15);
      expect(forearmLeft.to.x).toBeLessThan(-0.25);
      expect(forearmRight.to.x).toBeGreaterThan(0.25);
      // Wide and up, as high as the head and far out to its sides.
      expect(Math.abs(forearmLeft.to.y - head.to.y)).toBeLessThan(0.05);
      expect(Math.abs(forearmRight.to.y - head.to.y)).toBeLessThan(0.05);
    }
    // The same on both sides.
    expect(mirrorFront(STAR)).toEqual(STAR);
  });

  it("kneel on one knee for the gate, the other leg out to the side, leaning over it", () => {
    for (const pose of [GATE, deepenFront(GATE, GATE_BREATH)]) {
      const { head, shinLeft, thighLeft, thighRight, upperArmRight, forearmRight } =
        frontBones(pose);
      const ground = frontGrounding(pose);
      // The knee and the side foot on the floor, the foot out to the side.
      expect(ground - thighRight.to.y).toBeLessThan(ON);
      expect(ground - shinLeft.to.y).toBeLessThan(ON);
      expect(shinLeft.to.x).toBeLessThan(thighLeft.from.x - 0.25);
      // The head over the straight leg, the top arm over the head.
      expect(head.to.x).toBeLessThan(-0.1);
      expect(forearmRight.to.y).toBeLessThan(upperArmRight.from.y);
      expect(forearmRight.to.x).toBeLessThan(upperArmRight.from.x);
    }
  });
});

describe("the side planks of part A2", () => {
  it("lift the hips on one hand and the knee below it for the half side plank, the top arm up", () => {
    for (const pose of [
      HALF_SIDE_PLANK,
      deepenFront(HALF_SIDE_PLANK, HALF_SIDE_PLANK_BREATH),
    ]) {
      const { forearmLeft, forearmRight, head, shinRight, thighLeft } =
        frontBones(pose);
      const ground = frontGrounding(pose);
      expect(ground - forearmLeft.to.y).toBeLessThan(ON);
      expect(ground - thighLeft.to.y).toBeLessThan(ON);
      expect(ground - shinRight.to.y).toBeLessThan(ON);
      expect(forearmRight.to.y).toBeLessThan(head.to.y);
    }
  });

  it("rest on one forearm for the forearm side plank, the feet stacked, the top arm up", () => {
    for (const pose of [
      FOREARM_SIDE_PLANK,
      deepenFront(FOREARM_SIDE_PLANK, FOREARM_SIDE_PLANK_BREATH),
    ]) {
      const { forearmRight, head, shinLeft, shinRight, upperArmLeft } =
        frontBones(pose);
      const ground = frontGrounding(pose);
      expect(ground - upperArmLeft.to.y).toBeLessThan(ON);
      expect(ground - shinLeft.to.y).toBeLessThan(ON);
      expect(ground - shinRight.to.y).toBeLessThan(ON);
      expect(forearmRight.to.y).toBeLessThan(head.to.y);
    }
    expect(FOREARM_SIDE_PLANK.thighLeft).toBe(FOREARM_SIDE_PLANK.thighRight);
  });

  it("step the top foot behind for the wild thing, the hips high, the top arm over the head", () => {
    for (const pose of [WILD_THING, deepenFront(WILD_THING, WILD_THING_BREATH)]) {
      const { forearmLeft, forearmRight, head, shinLeft, shinRight } = frontBones(pose);
      const ground = frontGrounding(pose);
      expect(ground - forearmLeft.to.y).toBeLessThan(ON);
      expect(ground - shinLeft.to.y).toBeLessThan(ON);
      expect(ground - shinRight.to.y).toBeLessThan(ON);
      // The top arm reaches past the head, the way the body leans.
      expect(forearmRight.to.x).toBeLessThan(head.to.x);
    }
  });
});

describe("the seated and lying poses of part A3", () => {
  it("lean over to one side for the seated side bend, a hand on the floor, the other arm over", () => {
    for (const pose of [
      SEATED_SIDE_BEND,
      deepenFront(SEATED_SIDE_BEND, SEATED_SIDE_BEND_BREATH),
    ]) {
      const { forearmLeft, forearmRight, head, upperArmRight } = frontBones(pose);
      const ground = frontGrounding(pose);
      expect(ground - forearmLeft.to.y).toBeLessThan(0.05);
      expect(head.to.x).toBeLessThan(-0.1);
      expect(forearmRight.to.y).toBeLessThan(upperArmRight.from.y);
      expect(forearmRight.to.x).toBeLessThan(upperArmRight.from.x);
    }
  });

  it("sit with one leg long on the floor for the revolved head to knee, leaning over it, the top arm over", () => {
    for (const pose of [
      REVOLVED_HEAD_TO_KNEE,
      deepenFront(REVOLVED_HEAD_TO_KNEE, REVOLVED_HEAD_TO_KNEE_BREATH),
    ]) {
      const { forearmLeft, forearmRight, head, shinLeft } = frontBones(pose);
      const ground = frontGrounding(pose);
      expect(ground - shinLeft.to.y).toBeLessThan(ON);
      expect(ground - forearmLeft.to.y).toBeLessThan(0.05);
      expect(shinLeft.to.x).toBeLessThan(-0.4);
      expect(head.to.x).toBeLessThan(-0.2);
      expect(forearmRight.to.x).toBeLessThan(head.to.x);
    }
  });

  it("are seen from above when lying or folded on the floor: the wide fold, the eagle twist and the body scan", () => {
    for (const pose of [SEATED_WIDE_ANGLE, RECLINED_EAGLE_TWIST, BODY_SCAN]) {
      expect(pose.above).toBe(true);
    }
    // The wide fold: the legs wide in a V, the body and the arms forward between them.
    const fold = frontBones(SEATED_WIDE_ANGLE);
    expect(fold.shinLeft.to.x).toBeLessThan(-0.25);
    expect(fold.shinRight.to.x).toBeGreaterThan(0.25);
    expect(Math.abs(fold.head.to.x)).toBeLessThan(0.05);
    expect(fold.head.to.y).toBeGreaterThan(0.3);
    // The eagle twist: both knees fallen to the same side, the arms wide.
    const twist = frontBones(RECLINED_EAGLE_TWIST);
    expect(twist.thighLeft.to.x).toBeLessThan(0);
    expect(twist.thighRight.to.x).toBeLessThan(0);
    expect(twist.forearmLeft.to.x).toBeLessThan(-0.3);
    expect(twist.forearmRight.to.x).toBeGreaterThan(0.3);
    // The body scan: long and still, the same on both sides.
    expect(mirrorFront(BODY_SCAN)).toEqual(BODY_SCAN);
  });
});
