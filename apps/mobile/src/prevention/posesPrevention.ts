import { type Breath, type Pose, STAND } from "../stretch/poses";
import type { FrontBreath, FrontPose } from "../stretch/posesFront";

/**
 * The poses of the eighteen exercises «Prevention» adds (TASK-634 part B,
 * ADR-0481), for the stretching figure: degrees as in `stretch/poses.ts`
 * (0 down, 90 forward, 180 up) and, seen from the front, as in
 * `stretch/posesFront.ts` (90 toward the left of the screen). The figure
 * has no band, wall or step: the line under the name says them.
 */

/** Standing, seen from the front: the arm on the left bent at the elbow. */
const FRONT_STAND: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: 4,
  forearmLeft: 4,
  upperArmRight: -4,
  forearmRight: -4,
  thighLeft: 4,
  shinLeft: 0,
  thighRight: -4,
  shinRight: 0,
};

/** The elbow at the side, the hand across the belly. */
export const SHOULDER_OUT: FrontPose = { ...FRONT_STAND, forearmLeft: -72 };
/** The hand turns out, away from the belly; the elbow stays. */
export const SHOULDER_OUT_MOVE: FrontBreath = { forearmLeft: 150 };

/** The elbow at the side, the hand out to the side. */
export const SHOULDER_IN: FrontPose = { ...FRONT_STAND, forearmLeft: 78 };
/** The hand comes in across the belly; the elbow stays. */
export const SHOULDER_IN_MOVE: FrontBreath = { forearmLeft: -150 };

/** The hands in front of the chest, elbows a little out. */
export const PULL_APART: FrontPose = {
  ...FRONT_STAND,
  upperArmLeft: 55,
  forearmLeft: 125,
  upperArmRight: -55,
  forearmRight: -125,
};
/** The arms open to the sides, in one line. */
export const PULL_APART_MOVE: FrontBreath = {
  upperArmLeft: 35,
  forearmLeft: -35,
  upperArmRight: -35,
  forearmRight: 35,
};

/** Against the wall, the arms as a goalpost. */
export const WALL_SLIDE: FrontPose = {
  ...FRONT_STAND,
  upperArmLeft: 92,
  forearmLeft: 178,
  upperArmRight: -92,
  forearmRight: -178,
};
/** The arms slide up the wall. */
export const WALL_SLIDE_MOVE: FrontBreath = { upperArmLeft: 56, upperArmRight: -56 };

/** Lying face down, the arms long on the floor past the head. */
export const YTW: Pose = {
  torso: 90,
  head: 84,
  upperArmFar: 90,
  forearmFar: 90,
  upperArmNear: 90,
  forearmNear: 90,
  thighFar: -90,
  shinFar: -90,
  footFar: -90,
  thighNear: -90,
  shinNear: -90,
  footNear: -90,
};
/** The arms and the chest lift off the floor. */
export const YTW_MOVE: Breath = {
  torso: 5,
  head: 8,
  upperArmFar: 22,
  forearmFar: 22,
  upperArmNear: 22,
  forearmNear: 22,
};

/**
 * The same, seen from above (the photos of 2026-12-22: from the side the
 * arms were one flat line): the arms in a Y past the head.
 */
export const YTW_ABOVE: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: 140,
  forearmLeft: 140,
  upperArmRight: -140,
  forearmRight: -140,
  thighLeft: 5,
  shinLeft: 3,
  thighRight: -5,
  shinRight: -3,
  above: true,
};
/** The elbows come down and bend: through the T into the W. */
export const YTW_ABOVE_MOVE: FrontBreath = {
  upperArmLeft: -42,
  forearmLeft: 22,
  upperArmRight: 42,
  forearmRight: -22,
};

/** On the far leg, the near heel forward and down, off the step. */
export const STEP_DOWN: Pose = {
  ...STAND,
  upperArmFar: 20,
  forearmFar: 60,
  upperArmNear: 20,
  forearmNear: 60,
  thighNear: 14,
  shinNear: 14,
  footNear: 110,
};
/** The far knee bends, the hips go back a little. */
export const STEP_DOWN_MOVE: Breath = { torso: -8, thighFar: 38, shinFar: -34 };

/** Standing, the near knee a little bent against the band. */
export const KNEE_EXTENSION: Pose = { ...STAND, thighNear: 22, shinNear: -16 };
/** The knee straightens. */
export const KNEE_EXTENSION_MOVE: Breath = { thighNear: -22, shinNear: 16 };

/** Lying on the side, knees bent, the head on the far arm. */
export const CLAMSHELL: Pose = {
  torso: -90,
  head: -90,
  upperArmFar: -90,
  forearmFar: -90,
  upperArmNear: 120,
  forearmNear: 60,
  thighFar: 95,
  shinFar: 72,
  footFar: 90,
  thighNear: 97,
  shinNear: 70,
  footNear: 90,
};
/** The top knee opens; the feet stay together. */
export const CLAMSHELL_MOVE: Breath = { thighNear: 28, shinNear: -12 };

/**
 * The same, seen from above (the photos of 2026-12-22: from the side it was
 * a line on the floor): on a side across the screen, the head on the lower
 * arm, the knees bent in front, one leg on the other.
 */
export const CLAMSHELL_ABOVE: FrontPose = {
  torso: 92,
  head: 96,
  upperArmLeft: 92,
  forearmLeft: 96,
  upperArmRight: -24,
  forearmRight: 62,
  thighLeft: -45,
  shinLeft: -135,
  thighRight: -45,
  shinRight: -135,
  above: true,
};
/** The top knee lifts away from the other; the feet stay close. */
export const CLAMSHELL_ABOVE_MOVE: FrontBreath = { thighRight: -24, shinRight: 9 };

/** On the far leg, the near knee lifted. */
export const BALANCE: Pose = {
  ...STAND,
  upperArmFar: -14,
  forearmFar: -6,
  upperArmNear: 16,
  forearmNear: 24,
  thighFar: 2,
  shinFar: -4,
  thighNear: 62,
  shinNear: -8,
  footNear: 80,
};
export const BALANCE_BREATH: Breath = { thighNear: 4, torso: 1 };

/** On all fours, the back flat. */
export const BIRD_DOG: Pose = {
  torso: 100,
  head: 80,
  upperArmFar: 0,
  forearmFar: 0,
  upperArmNear: 0,
  forearmNear: 0,
  thighFar: 0,
  shinFar: -90,
  footFar: -90,
  thighNear: 0,
  shinNear: -90,
  footNear: -90,
};
/** The near arm reaches forward, the far leg back, in one line. */
export const BIRD_DOG_MOVE: Breath = {
  upperArmNear: 98,
  forearmNear: 98,
  thighFar: -88,
  shinFar: 2,
};

/** On all fours; the near knee lifts out to the side. */
export const FIRE_HYDRANT: Pose = BIRD_DOG;
export const FIRE_HYDRANT_MOVE: Breath = { thighNear: 34 };

/** On the back, the arms up, hips and knees at right angles. */
export const DEAD_BUG: Pose = {
  torso: -90,
  head: -90,
  // The limbs that stay lean a little off the ones that move, so that the
  // figure shows two arms and two legs (the photos of 2026-12-22).
  upperArmFar: 166,
  forearmFar: 166,
  upperArmNear: 180,
  forearmNear: 180,
  thighFar: 180,
  shinFar: 90,
  footFar: 180,
  thighNear: 190,
  shinNear: 96,
  footNear: 186,
};
/** The near arm goes down past the head, the far leg long over the floor. */
export const DEAD_BUG_MOVE: Breath = {
  upperArmNear: 78,
  forearmNear: 78,
  thighFar: -78,
  shinFar: 12,
  footFar: -40,
};

/** On the far forearm and the feet, the body in one line. */
export const SIDE_PLANK: Pose = {
  torso: 102,
  head: 102,
  upperArmFar: 0,
  forearmFar: 90,
  upperArmNear: -78,
  forearmNear: -78,
  thighFar: -78,
  shinFar: -78,
  footFar: -20,
  thighNear: -78,
  shinNear: -78,
  footNear: -20,
};
export const SIDE_PLANK_BREATH: Breath = { torso: 2, thighFar: -2, thighNear: -2 };

/** The back on the wall, thighs level, hands on the thighs. */
export const WALL_SIT: Pose = {
  torso: 180,
  head: 180,
  upperArmFar: 22,
  forearmFar: 80,
  upperArmNear: 22,
  forearmNear: 80,
  thighFar: 90,
  shinFar: 0,
  footFar: 90,
  thighNear: 90,
  shinNear: 0,
  footNear: 90,
};
export const WALL_SIT_BREATH: Breath = { thighFar: -2, thighNear: -2 };

/** Sitting on the floor, the legs long, the hands behind; the near toes away. */
export const DORSIFLEXION: Pose = {
  torso: 172,
  head: 176,
  upperArmFar: -24,
  forearmFar: -6,
  upperArmNear: -24,
  forearmNear: -6,
  thighFar: 90,
  shinFar: 90,
  footFar: 170,
  thighNear: 90,
  shinNear: 90,
  footNear: 138,
};
/** The toes come back toward the shin. */
export const DORSIFLEXION_MOVE: Breath = { footNear: 52 };

/** A step on the near heel, toes up. */
export const HEEL_TOE_WALK: Pose = {
  ...STAND,
  upperArmFar: 16,
  forearmFar: 28,
  upperArmNear: -14,
  forearmNear: -4,
  thighFar: -14,
  shinFar: -22,
  footFar: 60,
  thighNear: 16,
  shinNear: 12,
  footNear: 122,
};
/** The other leg comes through. */
export const HEEL_TOE_WALK_MOVE: Breath = {
  upperArmFar: -30,
  forearmFar: -32,
  upperArmNear: 30,
  forearmNear: 32,
  thighFar: 30,
  shinFar: 34,
  footFar: 62,
  thighNear: -30,
  shinNear: -34,
  footNear: -62,
};

/** Knees soft, feet a little apart, hands on the hips. */
export const BAND_WALK: FrontPose = {
  torso: 180,
  head: 180,
  upperArmLeft: 38,
  forearmLeft: -52,
  upperArmRight: -38,
  forearmRight: 52,
  thighLeft: 14,
  shinLeft: 4,
  thighRight: -14,
  shinRight: -4,
};
/** A step to the side. */
export const BAND_WALK_MOVE: FrontBreath = { thighLeft: 16, shinLeft: 10 };

/** On the back, the far knee bent, the near leg long off the floor. */
export const SINGLE_BRIDGE: Pose = {
  torso: -90,
  head: -90,
  upperArmFar: 90,
  forearmFar: 90,
  upperArmNear: 90,
  forearmNear: 90,
  thighFar: 135,
  shinFar: 42.5,
  footFar: 90,
  thighNear: 110,
  shinNear: 110,
  footNear: 150,
};
/** The hips lift, the long leg in line with the back. */
export const SINGLE_BRIDGE_MOVE: Breath = {
  torso: 32.2,
  thighFar: -38.4,
  shinFar: -7.2,
  thighNear: 12,
  shinNear: 12,
};
