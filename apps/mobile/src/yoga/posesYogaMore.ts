import type { Breath, Pose } from "../stretch/poses";

/**
 * The poses of TASK-584 (yoga v2, part A, note to ADR-0426) seen from the
 * side, for `Figure`: the twelve segments and the directions of
 * `stretch/poses.ts` (0 down, 90 forward, 180 up, -90 back), drawn as
 * `posesYoga.ts` draws the first 37. A hand or a foot on the floor has the
 * angle that puts it there; `posesYogaMore.test.ts` checks that each stands,
 * kneels or sits on the floor and stays whole on a narrow phone.
 */

/** Standing, the knees soft; the back flat and level, the hands just below
 * the knees, on the shins. */
export const HALF_FOLD: Pose = {
  torso: 88,
  head: 96,
  upperArmFar: 12,
  forearmFar: -12,
  upperArmNear: 14,
  forearmNear: -10,
  thighFar: 12,
  shinFar: -8,
  footFar: 90,
  thighNear: 12,
  shinNear: -8,
  footNear: 90,
};

/** The chest lifts a little further. */
export const HALF_FOLD_BREATH: Breath = {
  torso: 3,
  head: 3,
};

/** The legs of warrior I; the chest bowed down inside the front knee, the
 * hands clasped behind the back and lifted high. */
export const HUMBLE_WARRIOR: Pose = {
  torso: 58,
  head: 40,
  upperArmFar: -150,
  forearmFar: -160,
  upperArmNear: -146,
  forearmNear: -158,
  thighFar: -51.6,
  shinFar: -51.6,
  footFar: 90,
  thighNear: 75,
  shinNear: 0,
  footNear: 90,
};

/** The chest a little lower, the hands further over. */
export const HUMBLE_WARRIOR_BREATH: Breath = {
  torso: -4,
  head: -4,
  upperArmFar: -4,
  forearmFar: -4,
  upperArmNear: -4,
  forearmNear: -4,
};

/** The legs of the chair; the body low and forward, the palms together at
 * the chest, an elbow down toward the knee. */
export const REVOLVED_CHAIR: Pose = {
  torso: 140,
  head: 150,
  upperArmFar: 40,
  forearmFar: 150,
  upperArmNear: 30,
  forearmNear: 155,
  thighFar: 62,
  shinFar: -22,
  footFar: 90,
  thighNear: 62,
  shinNear: -22,
  footNear: 90,
};

/** Sat a little lower, the feet where they are. */
export const REVOLVED_CHAIR_BREATH: Breath = {
  torso: -3,
  head: -3,
  thighFar: 3,
  shinFar: -2,
  thighNear: 3,
  shinNear: -2,
};

/** The legs of the pyramid; folded over the front leg, the near hand down
 * by the front foot, the far arm straight up. */
export const REVOLVED_TRIANGLE: Pose = {
  torso: 70,
  head: 62,
  upperArmFar: 180,
  forearmFar: 180,
  upperArmNear: 0,
  forearmNear: 0,
  thighFar: -22,
  shinFar: -22,
  footFar: 90,
  thighNear: 22,
  shinNear: 22,
  footNear: 90,
};

/** The body a little lower over the front leg. */
export const REVOLVED_TRIANGLE_BREATH: Breath = {
  torso: -4,
  head: -4,
};

/** The legs of the high lunge; the body leaning over the front thigh, the
 * palms together, an elbow by the knee. */
export const REVOLVED_HIGH_LUNGE: Pose = {
  torso: 128,
  head: 138,
  upperArmFar: 35,
  forearmFar: 160,
  upperArmNear: 25,
  forearmNear: 165,
  thighFar: -58.3,
  shinFar: -58.3,
  footFar: 35,
  thighNear: 72,
  shinNear: 0,
  footNear: 90,
};

/** Sunk a little deeper, leaning a little further. */
export const REVOLVED_HIGH_LUNGE_BREATH: Breath = {
  torso: -4,
  head: -4,
  thighFar: -2,
  shinFar: -2,
  thighNear: 3,
};

/** A deep lunge, the back heel up; the body low over the front thigh, the
 * near hand on the floor by the front foot, the far arm up. */
export const REVOLVED_SIDE_ANGLE: Pose = {
  torso: 96,
  head: 100,
  upperArmFar: 170,
  forearmFar: 172,
  upperArmNear: 2,
  forearmNear: 40,
  thighFar: -62,
  shinFar: -62,
  footFar: 35,
  thighNear: 78.6,
  shinNear: 0,
  footNear: 90,
};

/** The top arm reaches a little further, the head turns up. */
export const REVOLVED_SIDE_ANGLE_BREATH: Breath = {
  head: 4,
  upperArmFar: -4,
  forearmFar: -4,
};

/** Standing on the far leg, folded down, both hands on the floor; the near
 * leg lifted high behind. */
export const STANDING_SPLIT: Pose = {
  torso: 40,
  head: 20,
  upperArmFar: 36,
  forearmFar: 42.4,
  upperArmNear: 38,
  forearmNear: 40.5,
  thighFar: 0,
  shinFar: 0,
  footFar: 90,
  thighNear: -145,
  shinNear: -145,
  footNear: -60,
};

/** The back leg a little higher. */
export const STANDING_SPLIT_BREATH: Breath = {
  head: -3,
  thighNear: -5,
  shinNear: -5,
  footNear: -5,
};

/** Standing on the far leg, the near leg straight forward and level, the
 * near hand along it, the far hand on the hip. */
export const HAND_TO_BIG_TOE: Pose = {
  torso: 160,
  head: 166,
  upperArmFar: -20,
  forearmFar: 60,
  upperArmNear: 25,
  forearmNear: 25,
  thighFar: 0,
  shinFar: 0,
  footFar: 90,
  thighNear: 88,
  shinNear: 88,
  footNear: 178,
};

/** The leg a little higher. */
export const HAND_TO_BIG_TOE_BREATH: Breath = {
  thighNear: 3,
  shinNear: 3,
  footNear: 3,
};

/** Standing on the far leg, the body tipped down, the near hand on the
 * floor, the far arm up; the near leg lifted behind. */
export const REVOLVED_HALF_MOON: Pose = {
  torso: 55,
  head: 63,
  upperArmFar: 176,
  forearmFar: 176,
  upperArmNear: 16,
  forearmNear: 16,
  thighFar: 0,
  shinFar: 0,
  footFar: 90,
  thighNear: -118,
  shinNear: -118,
  footNear: -28,
};

/** The top arm opens, the back leg lifts. */
export const REVOLVED_HALF_MOON_BREATH: Breath = {
  upperArmFar: 4,
  forearmFar: 4,
  thighNear: -3,
  shinNear: -3,
  footNear: -3,
};

/** On hands and knees: the near arm reaching forward and up, the near leg
 * back and up. */
export const TIGER: Pose = {
  torso: 103,
  head: 95,
  upperArmFar: 0,
  forearmFar: 0,
  upperArmNear: 130,
  forearmNear: 130,
  thighFar: 0,
  shinFar: -90,
  footFar: -90,
  thighNear: -130,
  shinNear: -130,
  footNear: -40,
};

/** The arm and the leg reach a little higher. */
export const TIGER_BREATH: Breath = {
  upperArmNear: 4,
  forearmNear: 4,
  thighNear: -4,
  shinNear: -4,
  footNear: -4,
};

/** Kneeling, sat back on the heels; the back tall, the hands on the thighs. */
export const THUNDERBOLT: Pose = {
  torso: 180,
  head: 180,
  upperArmFar: 12,
  forearmFar: 22.6,
  upperArmNear: 14,
  forearmNear: 21.3,
  thighFar: 80,
  shinFar: -90,
  footFar: -90,
  thighNear: 80,
  shinNear: -90,
  footNear: -90,
};

/** The chin lifts, the hands slide back. */
export const THUNDERBOLT_BREATH: Breath = {
  head: 4,
  upperArmFar: -3,
  upperArmNear: -3,
};

/** Kneeling upright and leaning back; the near hand reaching back toward
 * the heel, the far arm up and back. */
export const HALF_CAMEL: Pose = {
  torso: -170,
  head: -158,
  upperArmFar: -165,
  forearmFar: -160,
  upperArmNear: -28,
  forearmNear: -20,
  thighFar: -8,
  shinFar: -90,
  footFar: -90,
  thighNear: -8,
  shinNear: -90,
  footNear: -90,
};

/** A little further back, the top arm with it. */
export const HALF_CAMEL_BREATH: Breath = {
  torso: 4,
  head: 4,
  upperArmFar: 4,
  forearmFar: 4,
};

/** The legs of the low lunge; the body leaning over the front thigh, the
 * near hand on the knee, the far arm up. */
export const REVOLVED_LOW_LUNGE: Pose = {
  torso: 145,
  head: 150,
  upperArmFar: 170,
  forearmFar: 172,
  upperArmNear: 60,
  forearmNear: 10,
  thighFar: -40,
  shinFar: -90,
  footFar: -90,
  thighNear: 101.1,
  shinNear: 0,
  footNear: 90,
};

/** Sunk a little deeper, the top arm further. */
export const REVOLVED_LOW_LUNGE_BREATH: Breath = {
  upperArmFar: -4,
  forearmFar: -4,
  thighFar: -3,
  thighNear: 3,
};

/** Kneeling, the top of the head on the floor by the knees, the hips high,
 * the arms back toward the heels. */
export const RABBIT: Pose = {
  torso: 60,
  head: 46,
  upperArmFar: -75,
  forearmFar: -95,
  upperArmNear: -73,
  forearmNear: -93,
  thighFar: 0,
  shinFar: -90,
  footFar: -90,
  thighNear: 0,
  shinNear: -90,
  footNear: -90,
};

/** The hands pull a little toward the heels. */
export const RABBIT_BREATH: Breath = {
  upperArmFar: -4,
  forearmFar: -4,
  upperArmNear: -4,
  forearmNear: -4,
};

/** Downward dog, the near leg lifted high behind in line with the back. */
export const THREE_LEGGED_DOG: Pose = {
  torso: 50,
  head: 48,
  upperArmFar: 46.3,
  forearmFar: 46.3,
  upperArmNear: 46.3,
  forearmNear: 46.3,
  thighFar: -30,
  shinFar: -30,
  footFar: 90,
  thighNear: -125,
  shinNear: -125,
  footNear: -35,
};

/** The leg a little higher. */
export const THREE_LEGGED_DOG_BREATH: Breath = {
  thighNear: -5,
  shinNear: -5,
  footNear: -5,
};
