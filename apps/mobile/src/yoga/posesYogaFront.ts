import type { FrontBreath, FrontPose } from "../stretch/posesFront";

/**
 * The yoga poses seen from the front (TASK-531 part A, ADR-0426), for
 * `FigureFront`: directions as on the screen (0 down, 180 up, 90 to the
 * left, -90 to the right), `Left` the limb drawn on the left, as in
 * `stretch/posesFront.ts`. They are the ones a side view cannot tell: the
 * legs wide, a knee out to the side, the body tipped over one leg. The
 * other side of each is its mirror. `posesYogaFront.test.tsx` checks that
 * each stands on the floor and stays whole on a narrow phone.
 */

/** Feet wide, one knee bent out over its foot and the other leg straight;
 * the body upright, both arms out level, the head toward the bent knee. */
export const WARRIOR_TWO: FrontPose = {
  torso: 180,
  head: 172,
  upperArmLeft: 90,
  forearmLeft: 90,
  upperArmRight: -90,
  forearmRight: -90,
  thighLeft: 75,
  shinLeft: 0,
  thighRight: -51.6,
  shinRight: -51.6,
};

/** Sunk a little deeper into the bent knee. */
export const WARRIOR_TWO_BREATH: FrontBreath = {
  thighLeft: 4,
  thighRight: -2.5,
  shinRight: -2.5,
};

/** The legs of warrior II; the body leaning back over the straight leg,
 * that hand resting on its thigh, the other arm reaching up and over. */
export const REVERSE_WARRIOR: FrontPose = {
  torso: -166,
  head: -160,
  upperArmLeft: -172,
  forearmLeft: -158,
  upperArmRight: -3,
  forearmRight: 3,
  thighLeft: 75,
  shinLeft: 0,
  thighRight: -51.6,
  shinRight: -51.6,
};

/** A little further over: the top arm with it, the lower hand sliding down the leg. */
export const REVERSE_WARRIOR_BREATH: FrontBreath = {
  torso: 4,
  head: 4,
  upperArmLeft: 5,
  forearmLeft: 6,
};

/** Feet wide and both legs straight; the body tipped level over one leg,
 * the lower hand on that shin and the other arm straight up. */
export const TRIANGLE: FrontPose = {
  torso: 105,
  head: 112,
  upperArmLeft: 0,
  forearmLeft: 0,
  upperArmRight: 180,
  forearmRight: 180,
  thighLeft: 35,
  shinLeft: 35,
  thighRight: -35,
  shinRight: -35,
};

/** The body a little lower, the arms still one upright line. */
export const TRIANGLE_BREATH: FrontBreath = {
  torso: -4,
  head: -4,
};

/** The legs of warrior II; the body leaning over the bent knee in one
 * line with the straight leg, the forearm on that thigh, the top arm over the ear. */
export const SIDE_ANGLE: FrontPose = {
  torso: 128,
  head: 136,
  upperArmLeft: 0,
  forearmLeft: -105,
  upperArmRight: 128,
  forearmRight: 130,
  thighLeft: 75,
  shinLeft: 0,
  thighRight: -51.6,
  shinRight: -51.6,
};

/** The top arm reaches a little further over. */
export const SIDE_ANGLE_BREATH: FrontBreath = {
  torso: -3,
  head: -3,
  upperArmRight: -5,
  forearmRight: -6,
};

/** Feet wide, the knees bent out over them and the body upright; the
 * elbows out at shoulder height, the hands up. */
export const GODDESS: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: 92,
  forearmLeft: 178,
  upperArmRight: -92,
  forearmRight: -178,
  thighLeft: 60,
  shinLeft: -4,
  thighRight: -60,
  shinRight: 4,
};

/** Sat a little lower between the knees. */
export const GODDESS_BREATH: FrontBreath = {
  thighLeft: 5,
  thighRight: -5,
};

/** Standing on one leg, the other knee out to the side with its foot on
 * the inner thigh; the hands together at the chest. */
export const TREE: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: 20,
  forearmLeft: -116.7,
  upperArmRight: -20,
  forearmRight: 116.7,
  thighLeft: 40,
  shinLeft: -100,
  thighRight: 0,
  shinRight: 0,
};

/** The knee opens a little further out. */
export const TREE_BREATH: FrontBreath = {
  thighLeft: 4,
  shinLeft: -3,
};

/** Standing on one bent leg with the other thigh crossed over it, that foot
 * hooked behind the calf; the arms crossed in front, the forearms up. */
export const EAGLE: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: -62,
  forearmLeft: 170,
  upperArmRight: 62,
  forearmRight: -170,
  thighLeft: -30,
  shinLeft: 20,
  thighRight: 8,
  shinRight: -8,
};

/** Sunk a little lower, the legs still wrapped. */
export const EAGLE_BREATH: FrontBreath = {
  thighLeft: -3,
  shinLeft: 3,
  thighRight: 3,
  shinRight: -3,
};

/** Standing on one leg with the body tipped level over it: that hand on
 * the floor, the other arm straight up, the other leg lifted level behind. */
export const HALF_MOON: FrontPose = {
  torso: 72,
  head: 82,
  upperArmLeft: 0,
  forearmLeft: 0,
  upperArmRight: 180,
  forearmRight: 180,
  thighLeft: 0,
  shinLeft: 0,
  thighRight: -96,
  shinRight: -96,
};

/** The lifted leg a little higher, the head with it. */
export const HALF_MOON_BREATH: FrontBreath = {
  head: 4,
  thighRight: -4,
  shinRight: -4,
};

/** On one straight arm and the sides of the feet: the body one sloping
 * line from the heels to the head, the other arm straight up. */
export const SIDE_PLANK: FrontPose = {
  torso: 120.4,
  head: 120.4,
  upperArmLeft: 0,
  forearmLeft: 0,
  upperArmRight: 180,
  forearmRight: 180,
  thighLeft: -59.6,
  shinLeft: -59.6,
  thighRight: -59.6,
  shinRight: -59.6,
};

/** The eyes go up to the top hand. */
export const SIDE_PLANK_BREATH: FrontBreath = {
  head: 8,
};

/** Sitting with one knee stacked over the other, the feet out by the hips;
 * one elbow up by the head and one down by the ribs, the hands meeting behind the back. */
export const COW_FACE: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: -14,
  forearmLeft: -166,
  upperArmRight: 176,
  forearmRight: 25.2,
  thighLeft: -25,
  shinLeft: -115,
  thighRight: 25,
  shinRight: 115,
};

/** The elbows draw a little closer to the middle. */
export const COW_FACE_BREATH: FrontBreath = {
  upperArmLeft: -3,
  forearmLeft: -3.2,
  upperArmRight: -3,
  forearmRight: -3.5,
};

/** Lying on the back, seen from above: the soles together and the knees
 * fallen open to the sides, the arms resting a little away from the body. */
export const RECLINED_BUTTERFLY: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: 30,
  forearmLeft: 22,
  upperArmRight: -30,
  forearmRight: -22,
  thighLeft: 40,
  shinLeft: -60,
  thighRight: -40,
  shinRight: 60,
  above: true,
};

/** The knees fall a little more open, the feet together. */
export const RECLINED_BUTTERFLY_BREATH: FrontBreath = {
  thighLeft: 4,
  shinLeft: -7,
  thighRight: -4,
  shinRight: 7,
};
