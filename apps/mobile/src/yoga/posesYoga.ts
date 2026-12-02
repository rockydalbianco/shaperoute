import type { Breath, Pose } from "../stretch/poses";

/**
 * The yoga poses seen from the side (TASK-531 part A, ADR-0426), for
 * `Figure`: the same twelve segments and the same directions as
 * `stretch/poses.ts` (0 down, 90 forward, 180 up, -90 back). Each was drawn
 * on a sheet before it was written here, and `posesYoga.test.ts` checks
 * that it stands, sits or lies on the floor and stays whole on a narrow
 * phone.
 *
 * A hand or a foot that must be on the floor, or on the body, has the
 * angle that puts it there, to a tenth of a degree. The arms are drawn from
 * a little below the neck: a hand on the floor is placed half way between
 * the two.
 */

/** Standing tall, the feet together, the arms long by the sides. */
export const MOUNTAIN: Pose = {
  torso: 180,
  head: 180,
  upperArmFar: 0,
  forearmFar: 0,
  upperArmNear: 0,
  forearmNear: 0,
  thighFar: 0,
  shinFar: 0,
  footFar: 90,
  thighNear: 0,
  shinNear: 0,
  footNear: 90,
};

/** The arms open a little back as the chest lifts. */
export const MOUNTAIN_BREATH: Breath = {
  upperArmFar: -4,
  forearmFar: -4,
  upperArmNear: -4,
  forearmNear: -4,
};

/** The knees bent as if sitting back on a chair, both feet flat; the back
 * long and leaning forward, the arms up in line with it. */
export const CHAIR: Pose = {
  torso: 152,
  head: 158,
  upperArmFar: 154,
  forearmFar: 158,
  upperArmNear: 156,
  forearmNear: 160,
  thighFar: 62,
  shinFar: -22,
  footFar: 90,
  thighNear: 62,
  shinNear: -22,
  footNear: 90,
};

/** Sat a little lower, the feet where they are. */
export const CHAIR_BREATH: Breath = {
  torso: -3,
  head: -3,
  upperArmFar: -3,
  forearmFar: -3,
  upperArmNear: -3,
  forearmNear: -3,
  thighFar: 4,
  shinFar: -2,
  thighNear: 4,
  shinNear: -2,
};

/** A long step: the near knee bent over its ankle, the far leg straight
 * behind with the heel down; the body upright, both arms up. */
export const WARRIOR_ONE: Pose = {
  torso: 180,
  head: -176,
  upperArmFar: 174,
  forearmFar: 176,
  upperArmNear: 176,
  forearmNear: 178,
  thighFar: -51.6,
  shinFar: -51.6,
  footFar: 90,
  thighNear: 75,
  shinNear: 0,
  footNear: 90,
};

/** Sunk a little deeper into the front knee. */
export const WARRIOR_ONE_BREATH: Breath = {
  thighFar: -2.5,
  shinFar: -2.5,
  thighNear: 4,
};

/** Standing on the far leg, tipped forward: the body and the near leg one
 * level line, the arms back along the sides. */
export const WARRIOR_THREE: Pose = {
  torso: 94,
  head: 100,
  upperArmFar: -80,
  forearmFar: -80,
  upperArmNear: -84,
  forearmNear: -84,
  thighFar: 0,
  shinFar: 0,
  footFar: 90,
  thighNear: -86,
  shinNear: -86,
  footNear: 0,
};

/** The back leg a little higher, the chest reaching forward. */
export const WARRIOR_THREE_BREATH: Breath = {
  torso: 2,
  head: 2,
  thighNear: -4,
  shinNear: -4,
  footNear: -4,
};

/** A short step, both legs straight and both feet flat; folded from the
 * hips over the near leg, the back long, the hands down by the front foot. */
export const PYRAMID: Pose = {
  torso: 62,
  head: 55,
  upperArmFar: -18.2,
  forearmFar: -0.6,
  upperArmNear: -16.3,
  forearmNear: -8.3,
  thighFar: -22,
  shinFar: -22,
  footFar: 90,
  thighNear: 22,
  shinNear: 22,
  footNear: 90,
};

/** The head lets go toward the shin. */
export const PYRAMID_BREATH: Breath = {
  head: -6,
};

/** The near foot flat in front with its knee over the ankle, the far knee
 * and shin on the floor behind; the hips low, the chest lifted, both arms up. */
export const LOW_LUNGE: Pose = {
  torso: -176,
  head: -172,
  upperArmFar: 178,
  forearmFar: 180,
  upperArmNear: 180,
  forearmNear: -178,
  thighFar: -40,
  shinFar: -90,
  footFar: -90,
  thighNear: 101.1,
  shinNear: 0,
  footNear: 90,
};

/** The hips a little lower and further forward. */
export const LOW_LUNGE_BREATH: Breath = {
  torso: 2,
  head: 2,
  upperArmFar: 2,
  forearmFar: 2,
  upperArmNear: 2,
  forearmNear: 2,
  thighFar: -4,
  thighNear: 2.7,
};

/** The near knee bent over its ankle, the far leg straight behind on its
 * toes, the heel up; the body upright, both arms up. */
export const HIGH_LUNGE: Pose = {
  torso: 180,
  head: -178,
  upperArmFar: 176,
  forearmFar: 178,
  upperArmNear: 178,
  forearmNear: 180,
  thighFar: -58.3,
  shinFar: -58.3,
  footFar: 35,
  thighNear: 72,
  shinNear: 0,
  footNear: 90,
};

/** Sunk a little deeper, the back leg still straight. */
export const HIGH_LUNGE_BREATH: Breath = {
  thighFar: -2.3,
  shinFar: -2.3,
  thighNear: 4,
};

/** Standing on the far leg, tipped a little forward: the near foot kicked
 * up behind into the near hand, the far arm reaching forward and up. */
export const DANCER: Pose = {
  torso: 166,
  head: 172,
  upperArmFar: 122,
  forearmFar: 126,
  upperArmNear: -57,
  forearmNear: -79.6,
  thighFar: 0,
  shinFar: 0,
  footFar: 90,
  thighNear: -70,
  shinNear: 177.7,
  footNear: -174.3,
};

/** The foot kicks a little higher, the chest tips with it. */
export const DANCER_BREATH: Breath = {
  torso: -3,
  head: -2,
  upperArmFar: 2,
  forearmFar: 2,
  upperArmNear: -3.8,
  forearmNear: -3.8,
  thighNear: -4,
  shinNear: -2.9,
  footNear: -2.9,
};

/** Hands under the shoulders and toes on the floor, the arms straight:
 * one line from the heels to the head. */
export const PLANK: Pose = {
  torso: 110.2,
  head: 106.2,
  upperArmFar: 0,
  forearmFar: 0,
  upperArmNear: 0,
  forearmNear: 0,
  thighFar: -69.8,
  shinFar: -69.8,
  footFar: 45,
  thighNear: -69.8,
  shinNear: -69.8,
  footNear: 45,
};

/** The eyes a little further forward. */
export const PLANK_BREATH: Breath = {
  head: 5,
};

/** A plank lowered halfway: the body one line just above the floor, the
 * elbows bent back along the ribs, the forearms upright. */
export const LOW_PLANK: Pose = {
  torso: 99.7,
  head: 97.7,
  upperArmFar: -80.3,
  forearmFar: 0,
  upperArmNear: -80.3,
  forearmNear: 0,
  thighFar: -80.3,
  shinFar: -80.3,
  footFar: 45,
  thighNear: -80.3,
  shinNear: -80.3,
  footNear: 45,
};

/** The eyes a little further forward. */
export const LOW_PLANK_BREATH: Breath = {
  head: 5,
};

/** Lying on the belly, the legs long behind; the hands under the shoulders
 * and the chest lifted, the elbows still bent. */
export const COBRA: Pose = {
  torso: 136,
  head: 162,
  upperArmFar: -41.6,
  forearmFar: 55.3,
  upperArmNear: -46,
  forearmNear: 51.3,
  thighFar: -90,
  shinFar: -90,
  footFar: -90,
  thighNear: -90,
  shinNear: -90,
  footNear: -90,
};

/** The chest a little higher, the hands where they are. */
export const COBRA_BREATH: Breath = {
  torso: 5,
  head: 5,
  upperArmFar: 8.8,
  forearmFar: -0.7,
  upperArmNear: 8.9,
};

/** The arms straight under the shoulders and the chest forward between
 * them; the legs long behind, the thighs off the floor, the tops of the feet down. */
export const UPWARD_DOG: Pose = {
  torso: 138.1,
  head: 170,
  upperArmFar: 0,
  forearmFar: 0,
  upperArmNear: 0,
  forearmNear: 0,
  thighFar: -78,
  shinFar: -78,
  footFar: -90,
  thighNear: -78,
  shinNear: -78,
  footNear: -90,
};

/** The eyes a little higher. */
export const UPWARD_DOG_BREATH: Breath = {
  head: 6,
};

/** Lying on the belly: the chest, the arms and both legs lifted off the
 * floor, the arms long back by the sides. */
export const LOCUST: Pose = {
  torso: 112,
  head: 124,
  upperArmFar: -76,
  forearmFar: -76,
  upperArmNear: -80,
  forearmNear: -80,
  thighFar: -98,
  shinFar: -98,
  footFar: -98,
  thighNear: -101,
  shinNear: -101,
  footNear: -101,
};

/** Everything a little higher. */
export const LOCUST_BREATH: Breath = {
  torso: 4,
  head: 4,
  upperArmFar: -4,
  forearmFar: -4,
  upperArmNear: -4,
  forearmNear: -4,
  thighFar: -4,
  shinFar: -4,
  footFar: -4,
  thighNear: -4,
  shinNear: -4,
  footNear: -4,
};

/** Lying on the belly, the knees bent and both hands back on the ankles:
 * the chest and the thighs lifted off the floor. */
export const BOW: Pose = {
  torso: 135,
  head: 160,
  upperArmFar: -82,
  forearmFar: -111.2,
  upperArmNear: -87.2,
  forearmNear: -109.8,
  thighFar: -98,
  shinFar: 145.5,
  footFar: 150,
  thighNear: -100,
  shinNear: 146.7,
  footNear: 150,
};

/** The feet kick up into the hands, the chest a little higher. */
export const BOW_BREATH: Breath = {
  torso: 3,
  head: 3,
  upperArmFar: -1.9,
  forearmFar: -1.9,
  upperArmNear: -1.8,
  forearmNear: -1.8,
  thighFar: -3,
  shinFar: 3.3,
  thighNear: -3,
  shinNear: 3.3,
};

/** Kneeling tall, the shins flat behind: the hands on the lower back, the
 * chest lifted and the body leaning gently back. */
export const CAMEL: Pose = {
  torso: -168,
  head: -156,
  upperArmFar: 51.1,
  forearmFar: -46.3,
  upperArmNear: 44.8,
  forearmNear: -45.3,
  thighFar: -6,
  shinFar: -90,
  footFar: -90,
  thighNear: -6,
  shinNear: -90,
  footNear: -90,
};

/** Leaning a little further back, the hands where they are. */
export const CAMEL_BREATH: Breath = {
  torso: 4,
  head: 5,
  upperArmFar: 5.8,
  forearmFar: 4.7,
  upperArmNear: 5.7,
  forearmNear: 4,
};

/** Forearms and feet on the floor, the hips high and back: the back and
 * the upper arms one long line, the legs straight, the head between the arms. */
export const DOLPHIN: Pose = {
  torso: 26.4,
  head: 58,
  upperArmFar: 26.4,
  forearmFar: 90,
  upperArmNear: 26.4,
  forearmNear: 90,
  thighFar: -32,
  shinFar: -32,
  footFar: 90,
  thighNear: -32,
  shinNear: -32,
  footNear: 90,
};

/** The head lets go between the arms. */
export const DOLPHIN_BREATH: Breath = {
  head: -5,
};

/** On the knees with the hips over them, the hands walked far forward:
 * the arms long on the floor, the chest low toward it. */
export const PUPPY: Pose = {
  torso: 60,
  head: 70,
  upperArmFar: 71.7,
  forearmFar: 71.7,
  upperArmNear: 71.7,
  forearmNear: 71.7,
  thighFar: 0,
  shinFar: -90,
  footFar: -90,
  thighNear: 0,
  shinNear: -90,
  footNear: -90,
};

/** The chest a little lower, the hands sliding on. */
export const PUPPY_BREATH: Breath = {
  torso: -3,
  head: -3,
  upperArmFar: 2.4,
  forearmFar: 2.4,
  upperArmNear: 2.4,
  forearmNear: 2.4,
};

/** Sitting tall on the floor with the legs crossed, each foot under the
 * other knee; the hands on the knees. */
export const EASY_SEAT: Pose = {
  torso: 180,
  head: 180,
  upperArmFar: 18.4,
  forearmFar: 84.9,
  upperArmNear: 35.1,
  forearmNear: 46.1,
  thighFar: 115,
  shinFar: -62,
  footFar: 90,
  thighNear: 98,
  shinNear: -82,
  footNear: 90,
};

/** A little taller, the chest lifting. */
export const EASY_SEAT_BREATH: Breath = {
  torso: 2,
  head: 3,
};

/** Sitting tall with both legs straight ahead on the floor, the toes up;
 * the hands on the floor by the hips. */
export const STAFF: Pose = {
  torso: 180,
  head: 180,
  upperArmFar: -29.1,
  forearmFar: 14.6,
  upperArmNear: -31.3,
  forearmNear: 8.8,
  thighFar: 90,
  shinFar: 90,
  footFar: 180,
  thighNear: 90,
  shinNear: 90,
  footNear: 180,
};

/** The toes pull back, the head a little taller. */
export const STAFF_BREATH: Breath = {
  head: 2,
  footFar: -6,
  footNear: -6,
};

/** Balanced on the seat: the body leaning back, both legs straight and
 * lifted, the arms forward level with the floor. */
export const BOAT: Pose = {
  torso: -150,
  head: -164,
  upperArmFar: 88,
  forearmFar: 88,
  upperArmNear: 90,
  forearmNear: 90,
  thighFar: 137,
  shinFar: 137,
  footFar: 150,
  thighNear: 135,
  shinNear: 135,
  footNear: 148,
};

/** The legs a little higher, the chest more open. */
export const BOAT_BREATH: Breath = {
  torso: -2,
  head: -2,
  thighFar: 3,
  shinFar: 3,
  footFar: 3,
  thighNear: 3,
  shinNear: 3,
  footNear: 3,
};

/** Sitting with the near leg straight ahead, toes up, the far knee bent
 * and its foot in by the thigh; folded over the straight leg, hands at the foot. */
export const HEAD_TO_KNEE: Pose = {
  torso: 116,
  head: 106,
  upperArmFar: 116.5,
  forearmFar: 21.2,
  upperArmNear: 109.5,
  forearmNear: 24.2,
  thighFar: 102,
  shinFar: -78,
  footFar: 90,
  thighNear: 90,
  shinNear: 90,
  footNear: 180,
};

/** The chest a little lower over the leg. */
export const HEAD_TO_KNEE_BREATH: Breath = {
  torso: -5,
  head: -5,
  upperArmFar: 8.6,
  forearmFar: 1.1,
  upperArmNear: 8.5,
};

/** Kneeling and sat back between the heels, the shins flat on the floor;
 * the back tall, the hands on the thighs. */
export const HERO: Pose = {
  torso: 180,
  head: 180,
  upperArmFar: 4.9,
  forearmFar: 42.5,
  upperArmNear: 15.9,
  forearmNear: 32.8,
  thighFar: 78,
  shinFar: -90,
  footFar: -90,
  thighNear: 78,
  shinNear: -90,
  footNear: -90,
};

/** A little taller, the chest lifting. */
export const HERO_BREATH: Breath = {
  torso: 2,
  head: 3,
};

/** Facing up on hands and feet: the feet flat with the knees over them,
 * the hands on the floor behind, the hips lifted level with the knees. */
export const REVERSE_TABLE: Pose = {
  torso: -105,
  head: -100,
  upperArmFar: -11.5,
  forearmFar: -11.5,
  upperArmNear: -11.5,
  forearmNear: -11.5,
  thighFar: 90,
  shinFar: 0,
  footFar: 90,
  thighNear: 90,
  shinNear: 0,
  footNear: 90,
};

/** The head rests a little further back. */
export const REVERSE_TABLE_BREATH: Breath = {
  head: 6,
};

/** Lying on the back: the knees drawn down by the armpits, the shins
 * upright and the soles to the ceiling, each hand holding a foot. */
export const HAPPY_BABY: Pose = {
  torso: -90,
  head: -90,
  upperArmFar: 144.6,
  forearmFar: -160.1,
  upperArmNear: 155,
  forearmNear: -168.7,
  thighFar: -100,
  shinFar: 178,
  footFar: -90,
  thighNear: -105,
  shinNear: 180,
  footNear: -90,
};

/** The knees a little closer to the floor. */
export const HAPPY_BABY_BREATH: Breath = {
  upperArmFar: -5.8,
  forearmFar: 6.3,
  upperArmNear: -7.5,
  forearmNear: 8.8,
  thighFar: 4,
  thighNear: 4,
};

/** Lying on the back with the legs long: up on the elbows, the forearms
 * flat toward the hips, the chest lifted and the head tipped back. */
export const FISH: Pose = {
  torso: -118,
  head: -58,
  upperArmFar: 33.3,
  forearmFar: 90,
  upperArmNear: 33.3,
  forearmNear: 90,
  thighFar: 90,
  shinFar: 90,
  footFar: 180,
  thighNear: 90,
  shinNear: 90,
  footNear: 180,
};

/** The chest a little higher, the elbows where they are. */
export const FISH_BREATH: Breath = {
  torso: -3,
  head: 2,
  upperArmFar: -9.9,
  upperArmNear: -9.9,
};

/** Balanced on the hands: the elbows bent, the knees on the backs of the
 * upper arms, the body tipped forward and both feet off the floor. */
export const CROW: Pose = {
  torso: 70,
  head: 96,
  upperArmFar: -45,
  forearmFar: 20,
  upperArmNear: -45,
  forearmNear: 20,
  thighFar: 37,
  shinFar: -77,
  footFar: -58,
  thighNear: 34.4,
  shinNear: -80,
  footNear: -60,
};

/** The heels draw up a little. */
export const CROW_BREATH: Breath = {
  shinFar: -6,
  footFar: -6,
  shinNear: -6,
  footNear: -6,
};
