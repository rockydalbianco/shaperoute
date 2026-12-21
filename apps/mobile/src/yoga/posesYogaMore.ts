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

// TASK-584 part A2: planks, the belly and the backbends.

/** Knees, chest and chin on the floor, the hips up; the hands by the chest,
 * the elbows bent back along the ribs. */
export const EIGHT_POINTS: Pose = {
  torso: 50.7,
  head: 85,
  upperArmFar: -118,
  forearmFar: 51.7,
  upperArmNear: -120,
  forearmNear: 49.3,
  thighFar: -30,
  shinFar: -90,
  footFar: -90,
  thighNear: -30,
  shinNear: -90,
  footNear: -90,
};

/** The chin slides a little forward. */
export const EIGHT_POINTS_BREATH: Breath = {
  head: -4,
};

/** On the forearms and the toes: the body one line from the heels to the
 * head, the elbows under the shoulders. */
export const FOREARM_PLANK: Pose = {
  torso: 98.3,
  head: 96,
  upperArmFar: 0,
  forearmFar: 90,
  upperArmNear: 0,
  forearmNear: 90,
  thighFar: -81.7,
  shinFar: -81.7,
  footFar: 45,
  thighNear: -81.7,
  shinNear: -81.7,
  footNear: 45,
};

/** The eyes go a little forward. */
export const FOREARM_PLANK_BREATH: Breath = {
  head: 5,
};

/** On straight arms behind and the heels: the body one line facing up, the
 * head back. */
export const UPWARD_PLANK: Pose = {
  torso: -113.7,
  head: -125,
  upperArmFar: 0,
  forearmFar: 0,
  upperArmNear: 0,
  forearmNear: 0,
  thighFar: 66.3,
  shinFar: 66.3,
  footFar: 120,
  thighNear: 66.3,
  shinNear: 66.3,
  footNear: 120,
};

/** The head drops a little further back. */
export const UPWARD_PLANK_BREATH: Breath = {
  head: -6,
};

/** Sitting, leaning back, the knees bent and the shins level; the arms
 * reaching forward. */
export const HALF_BOAT: Pose = {
  torso: -145,
  head: -160,
  upperArmFar: 88,
  forearmFar: 88,
  upperArmNear: 90,
  forearmNear: 90,
  thighFar: 132,
  shinFar: 88,
  footFar: 150,
  thighNear: 130,
  shinNear: 86,
  footNear: 148,
};

/** Leaning a little further back, the knees a little higher. */
export const HALF_BOAT_BREATH: Breath = {
  torso: -2,
  head: -2,
  thighFar: 3,
  thighNear: 3,
};

/** Balancing on the hands, the elbows bent, both knees together on one
 * upper arm, the feet up behind. */
export const SIDE_CROW: Pose = {
  torso: 74,
  head: 100,
  upperArmFar: -45,
  forearmFar: 20,
  upperArmNear: -45,
  forearmNear: 20,
  thighFar: 40,
  shinFar: -105,
  footFar: -125,
  thighNear: 40,
  shinNear: -105,
  footNear: -125,
};

/** The feet lift a little higher. */
export const SIDE_CROW_BREATH: Breath = {
  shinFar: -3,
  footFar: -4,
  shinNear: -3,
  footNear: -4,
};

/** Lying on the belly, the chest lifted by the back, lower than in the
 * cobra, the hands by the chest barely pressing. */
export const BABY_COBRA: Pose = {
  torso: 124,
  head: 140,
  upperArmFar: -43,
  forearmFar: 70.2,
  upperArmNear: -45,
  forearmNear: 68.6,
  thighFar: -90,
  shinFar: -90,
  footFar: -90,
  thighNear: -90,
  shinNear: -90,
  footNear: -90,
};

/** The chest a little higher. */
export const BABY_COBRA_BREATH: Breath = {
  torso: 4,
  head: 4,
};

/** Lying on the belly, the forehead on the stacked hands, the legs long and
 * loose. */
export const CROCODILE: Pose = {
  torso: 108,
  head: 96,
  upperArmFar: 70,
  forearmFar: -110,
  upperArmNear: 72,
  forearmNear: -108,
  thighFar: -92,
  shinFar: -92,
  footFar: -170,
  thighNear: -90,
  shinNear: -90,
  footNear: -170,
};

/** The back rises a little with the breath. */
export const CROCODILE_BREATH: Breath = {
  torso: 2,
  head: 2,
};

/** On the back, the hips resting a little up on a block, the knees bent,
 * the feet and the arms on the floor. */
export const SUPPORTED_BRIDGE: Pose = {
  torso: -70.5,
  head: -90,
  upperArmFar: 88,
  forearmFar: 90,
  upperArmNear: 90,
  forearmNear: 90,
  thighFar: 110,
  shinFar: 37.6,
  footFar: 90,
  thighNear: 112,
  shinNear: 34.3,
  footNear: 90,
};

/** The chin tucks a little, the arms press. */
export const SUPPORTED_BRIDGE_BREATH: Breath = {
  head: 3,
  upperArmFar: 3,
  upperArmNear: 3,
};

/** On the back over a rolled blanket: the chest lifted, the head down on the
 * floor, the arms resting by the sides. */
export const SUPPORTED_FISH: Pose = {
  torso: -105,
  head: -53.3,
  upperArmFar: 98,
  forearmFar: 102,
  upperArmNear: 100,
  forearmNear: 104,
  thighFar: 90,
  shinFar: 90,
  footFar: 160,
  thighNear: 90,
  shinNear: 90,
  footNear: 160,
};

/** The arms open a little more. */
export const SUPPORTED_FISH_BREATH: Breath = {
  upperArmFar: 4,
  forearmFar: 4,
  upperArmNear: 4,
  forearmNear: 4,
};

/** An arch on the hands and the feet, the hips the highest point, the arms
 * and the legs straight, the head hanging. */
export const WHEEL: Pose = {
  torso: -60,
  head: -20,
  upperArmFar: -25.4,
  forearmFar: -25.4,
  upperArmNear: -25.4,
  forearmNear: -25.4,
  thighFar: 25,
  shinFar: 22.5,
  footFar: 90,
  thighNear: 25,
  shinNear: 22.5,
  footNear: 90,
};

/** The chest pushes a little further over the hands. */
export const WHEEL_BREATH: Breath = {
  torso: 3,
  head: 3,
  thighFar: -3,
  thighNear: -3,
};

// TASK-584 part A3: seated, upside down, breath and closing.

/** Sitting cross-legged, the hands on the knees, the chest lifted and the
 * head up: the cow; on the breath out the back rounds into the cat. */
export const SEATED_CAT_COW: Pose = {
  torso: 184,
  head: 196,
  upperArmFar: 20,
  forearmFar: 86,
  upperArmNear: 37,
  forearmNear: 48,
  thighFar: 115,
  shinFar: -62,
  footFar: 90,
  thighNear: 98,
  shinNear: -82,
  footNear: 90,
};

/** The back rounds, the head drops. */
export const SEATED_CAT_COW_BREATH: Breath = {
  torso: -10,
  head: -12,
};

/** Sitting on the heels, leaning forward, the arms straight to the knees,
 * the head up with the mouth wide. */
export const LION: Pose = {
  torso: 160,
  head: 200,
  upperArmFar: 16.7,
  forearmFar: 16.7,
  upperArmNear: 18.7,
  forearmNear: 18.7,
  thighFar: 80,
  shinFar: -90,
  footFar: -90,
  thighNear: 80,
  shinNear: -90,
  footNear: -90,
};

/** The head lifts a little more, the chest with it. */
export const LION_BREATH: Breath = {
  torso: -3,
  head: 6,
};

/** Sitting with the shins stacked, the back long and leaning a little
 * forward, the hands resting on the shins. */
export const FIRE_LOG: Pose = {
  torso: 160,
  head: 166,
  upperArmFar: 63.5,
  forearmFar: -7.4,
  upperArmNear: 71.9,
  forearmNear: -13.1,
  thighFar: 100,
  shinFar: -86,
  footFar: 90,
  thighNear: 106,
  shinNear: -80,
  footNear: 90,
};

/** A little further forward. */
export const FIRE_LOG_BREATH: Breath = {
  torso: -5,
  head: -5,
};

/** Sitting tall, the near foot up on the far thigh, the hands on the knees. */
export const HALF_LOTUS: Pose = {
  torso: 180,
  head: 180,
  upperArmFar: 18.4,
  forearmFar: 84.9,
  upperArmNear: 35.1,
  forearmNear: 46.1,
  thighFar: 115,
  shinFar: -62,
  footFar: 90,
  thighNear: 95,
  shinNear: -95,
  footNear: 90,
};

/** A little taller, the chest lifting. */
export const HALF_LOTUS_BREATH: Breath = {
  torso: 2,
  head: 3,
};

/** In a deep squat, the palms together at the chest, one elbow hooked
 * outside the knee. */
export const GARLAND_TWIST: Pose = {
  torso: 152,
  head: 168,
  upperArmFar: 142.9,
  forearmFar: 17.9,
  upperArmNear: 25,
  forearmNear: 150,
  thighFar: 106,
  shinFar: -29.9,
  footFar: 90,
  thighNear: 112,
  shinNear: -14,
  footNear: 90,
};

/** The chest lifts a little. */
export const GARLAND_TWIST_BREATH: Breath = {
  torso: 4,
  head: 4,
};

/** Sitting between the heels, the shins under the thighs, the back leaning
 * down onto the forearms. */
export const RECLINED_HERO: Pose = {
  torso: -112,
  head: -100,
  upperArmFar: -28.8,
  forearmFar: -90,
  upperArmNear: -30.8,
  forearmNear: -90,
  thighFar: 84,
  shinFar: -90,
  footFar: -90,
  thighNear: 84,
  shinNear: -90,
  footNear: -90,
};

/** The chest opens a little, the head with it. */
export const RECLINED_HERO_BREATH: Breath = {
  torso: -4,
  head: -4,
};

/** On the shoulders and the upper arms, the body straight up, the hands on
 * the back, the head on the floor. */
export const SUPPORTED_SHOULDERSTAND: Pose = {
  torso: 0,
  head: 90,
  upperArmFar: -90,
  forearmFar: 135,
  upperArmNear: -90,
  forearmNear: 132,
  thighFar: 180,
  shinFar: 180,
  footFar: 180,
  thighNear: 180,
  shinNear: 180,
  footNear: 180,
};

/** The legs sway a little toward the head. */
export const SUPPORTED_SHOULDERSTAND_BREATH: Breath = {
  thighFar: -3,
  shinFar: -3,
  thighNear: -3,
  shinNear: -3,
};

/** From the shoulderstand the legs go over the head to the floor, the arms
 * long on the floor behind. */
export const PLOW: Pose = {
  torso: -15,
  head: 90,
  upperArmFar: -90,
  forearmFar: -90,
  upperArmNear: -90,
  forearmNear: -90,
  thighFar: 51.9,
  shinFar: 51.9,
  footFar: 120,
  thighNear: 51.9,
  shinNear: 51.9,
  footNear: 120,
};

/** The feet slide a little further. */
export const PLOW_BREATH: Breath = {
  thighFar: 3,
  shinFar: 3,
  thighNear: 3,
  shinNear: 3,
};

/** The crown down between the forearms, the hands laced at the head, the
 * hips high over the head, the feet walked in. */
export const HEADSTAND_PREP: Pose = {
  torso: 0,
  head: 0,
  upperArmFar: -28,
  forearmFar: 90,
  upperArmNear: -30,
  forearmNear: 90,
  thighFar: -22,
  shinFar: -22,
  footFar: 90,
  thighNear: -22,
  shinNear: -22,
  footNear: 90,
};

/** The feet walk a little closer. */
export const HEADSTAND_PREP_BREATH: Breath = {
  thighFar: 3,
  shinFar: 3,
  thighNear: 3,
  shinNear: 3,
};

/**
 * The five breaths sit in «Easy seat» (TASK-531): the chest rises a little
 * more than in the pose itself.
 */
export const SEATED_BREATH: Breath = {
  torso: 3,
  head: 4,
};
