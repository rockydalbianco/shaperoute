import type { FrontBreath, FrontPose } from "../stretch/posesFront";

/**
 * The poses of TASK-584 (yoga v2, part A) seen from the front, for
 * `FigureFront`: directions as on the screen (0 down, 180 up, 90 to the
 * left), as in `posesYogaFront.ts`. The other side of each is its mirror.
 */

/** Feet wide and both legs straight; the arms wide and up, like a star. */
export const STAR: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: 125,
  forearmLeft: 125,
  upperArmRight: -125,
  forearmRight: -125,
  thighLeft: 24,
  shinLeft: 24,
  thighRight: -24,
  shinRight: -24,
};

/** The arms open a little higher. */
export const STAR_BREATH: FrontBreath = {
  upperArmLeft: 4,
  forearmLeft: 4,
  upperArmRight: -4,
  forearmRight: -4,
};

/** Kneeling on the right knee, the shin hidden behind the thigh, the left
 * leg out to the side; the body leaning over it, the left hand on the
 * leg, the right arm over the head. */
export const GATE: FrontPose = {
  torso: 150,
  head: 140,
  upperArmLeft: 20,
  forearmLeft: 25,
  upperArmRight: 145,
  forearmRight: 120,
  thighLeft: 60,
  shinLeft: 60,
  thighRight: 0,
  shinRight: 178,
};

/** A little further over, the top arm with it. */
export const GATE_BREATH: FrontBreath = {
  torso: -4,
  head: -4,
  upperArmRight: -4,
  forearmRight: -4,
};
