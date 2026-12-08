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

// TASK-584 part A2.

/** On the left hand and the left knee, the shin hidden behind the thigh;
 * the right leg long to the side, the body one sloping line, the right
 * arm straight up. */
export const HALF_SIDE_PLANK: FrontPose = {
  torso: 143.5,
  head: 143.5,
  upperArmLeft: 0,
  forearmLeft: 0,
  upperArmRight: 180,
  forearmRight: 180,
  thighLeft: -55,
  shinLeft: 125,
  thighRight: -73,
  shinRight: -73,
};

/** The eyes go up to the top hand. */
export const HALF_SIDE_PLANK_BREATH: FrontBreath = {
  head: 8,
};

/** On the left forearm, the elbow under the shoulder, the forearm hidden
 * behind the upper arm; the body one sloping line on the sides of the
 * feet, the right arm straight up. */
export const FOREARM_SIDE_PLANK: FrontPose = {
  torso: 108.2,
  head: 108.2,
  upperArmLeft: 0,
  forearmLeft: 180,
  upperArmRight: 180,
  forearmRight: 180,
  thighLeft: -71.8,
  shinLeft: -71.8,
  thighRight: -71.8,
  shinRight: -71.8,
};

/** The eyes go up to the top hand. */
export const FOREARM_SIDE_PLANK_BREATH: FrontBreath = {
  head: 8,
};

/** On the left hand and the left foot, the right foot stepped behind with
 * the knee bent, the hips high; the right arm reaching over the head. */
export const WILD_THING: FrontPose = {
  torso: 100,
  head: 92,
  upperArmLeft: 0,
  forearmLeft: 0,
  upperArmRight: 95,
  forearmRight: 78,
  thighLeft: -44.2,
  shinLeft: -44.2,
  thighRight: -55,
  shinRight: 29.9,
};

/** The top arm reaches a little further, the head turns with it. */
export const WILD_THING_BREATH: FrontBreath = {
  head: 5,
  upperArmRight: -4,
  forearmRight: -4,
};

// TASK-584 part A3.

/** Sitting cross-legged, the left hand on the floor, the body leaning
 * left, the right arm up and over the head. */
export const SEATED_SIDE_BEND: FrontPose = {
  torso: 155,
  head: 150,
  upperArmLeft: 6,
  forearmLeft: 6,
  upperArmRight: 160,
  forearmRight: 128,
  thighLeft: 68,
  shinLeft: -80,
  thighRight: -68,
  shinRight: 80,
};

/** A little further over, the arm with it. */
export const SEATED_SIDE_BEND_BREATH: FrontBreath = {
  torso: -5,
  head: -6,
  upperArmRight: -6,
  forearmRight: -6,
};

/** Sitting with the left leg long to the side, the right foot in; leaning
 * over the left leg, the left hand along it, the right arm over the head. */
export const REVOLVED_HEAD_TO_KNEE: FrontPose = {
  torso: 125,
  head: 118,
  upperArmLeft: 62,
  forearmLeft: 80,
  upperArmRight: 148,
  forearmRight: 112,
  thighLeft: 90,
  shinLeft: 90,
  thighRight: -88,
  shinRight: 92,
};

/** The top arm reaches a little further, the head with it. */
export const REVOLVED_HEAD_TO_KNEE_BREATH: FrontBreath = {
  head: -5,
  upperArmRight: -6,
  forearmRight: -6,
};

/** Seen from above: sitting with the legs wide, the body folded forward
 * between them, the arms reaching ahead. */
export const SEATED_WIDE_ANGLE: FrontPose = {
  torso: 0,
  head: 0,
  upperArmLeft: 12,
  forearmLeft: 8,
  upperArmRight: -12,
  forearmRight: -8,
  thighLeft: 38,
  shinLeft: 38,
  thighRight: -38,
  shinRight: -38,
  above: true,
};

/** The hands reach a little further. */
export const SEATED_WIDE_ANGLE_BREATH: FrontBreath = {
  upperArmLeft: 4,
  forearmLeft: 4,
  upperArmRight: -4,
  forearmRight: -4,
};

/** Lying on the back, seen from above: the arms wide, the thighs crossed
 * and both knees dropped to one side. */
export const RECLINED_EAGLE_TWIST: FrontPose = {
  torso: 180,
  head: -174,
  upperArmLeft: 92,
  forearmLeft: 95,
  upperArmRight: -92,
  forearmRight: -95,
  thighLeft: 72,
  shinLeft: -10,
  thighRight: 92,
  shinRight: -38,
  above: true,
};

/** The knees sink a little, the head turns away. */
export const RECLINED_EAGLE_TWIST_BREATH: FrontBreath = {
  head: 4,
  thighLeft: 5,
  thighRight: 5,
};

/** Lying on the back, seen from above: the arms a little away from the
 * body, palms up, the legs long and loose. */
export const BODY_SCAN: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: 24,
  forearmLeft: 26,
  upperArmRight: -24,
  forearmRight: -26,
  thighLeft: 7,
  shinLeft: 7,
  thighRight: -7,
  shinRight: -7,
  above: true,
};

/** The arms rest a little closer. */
export const BODY_SCAN_BREATH: FrontBreath = {
  upperArmLeft: -3,
  upperArmRight: 3,
};
