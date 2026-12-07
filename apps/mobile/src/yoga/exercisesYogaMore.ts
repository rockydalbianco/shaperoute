import { tLater } from "../i18n";
import type { Exercise } from "../stretch/exercises";
import { STAND } from "../stretch/poses";
import {
  HALF_CAMEL,
  HALF_CAMEL_BREATH,
  HALF_FOLD,
  HALF_FOLD_BREATH,
  HAND_TO_BIG_TOE,
  HAND_TO_BIG_TOE_BREATH,
  HUMBLE_WARRIOR,
  HUMBLE_WARRIOR_BREATH,
  RABBIT,
  RABBIT_BREATH,
  REVOLVED_CHAIR,
  REVOLVED_CHAIR_BREATH,
  REVOLVED_HALF_MOON,
  REVOLVED_HALF_MOON_BREATH,
  REVOLVED_HIGH_LUNGE,
  REVOLVED_HIGH_LUNGE_BREATH,
  REVOLVED_LOW_LUNGE,
  REVOLVED_LOW_LUNGE_BREATH,
  REVOLVED_SIDE_ANGLE,
  REVOLVED_SIDE_ANGLE_BREATH,
  REVOLVED_TRIANGLE,
  REVOLVED_TRIANGLE_BREATH,
  STANDING_SPLIT,
  STANDING_SPLIT_BREATH,
  THREE_LEGGED_DOG,
  THREE_LEGGED_DOG_BREATH,
  THUNDERBOLT,
  THUNDERBOLT_BREATH,
  TIGER,
  TIGER_BREATH,
} from "./posesYogaMore";
import { GATE, GATE_BREATH, STAR, STAR_BREATH } from "./posesYogaMoreFront";

/**
 * The yoga poses TASK-584 adds (yoga v2, note to ADR-0426), as exercises of
 * the stretching engine, after the 37 of `exercisesYoga.ts`. Names and
 * lines are the ones the user approved on 2026-12-07
 * (`out/yoga-corsi/v2/TESTI-A1.md`), word for word, in the order of that
 * list: standing, then kneeling and on all fours. The Sanskrit names are in
 * `sanskrit.ts`.
 *
 * «Raised arms» and «Standing figure four» of the approved list are not
 * here: they are the stretching «Overhead reach» and «Glute stretch»,
 * which get their Sanskrit names instead.
 *
 * Easy and moderate poses are `gentle`, in every routine; the hard ones are
 * `intense`. A key is never changed once a routine can name it.
 */
export const YOGA_MORE_EXERCISES: readonly Exercise[] = [
  // Standing.
  {
    key: "halfFold",
    name: tLater("Half forward fold"),
    howTo: tLater(
      "From a forward fold, lift your chest halfway, back flat, hands on your shins.",
    ),
    sides: false,
    seconds: 20,
    pose: HALF_FOLD,
    breath: HALF_FOLD_BREATH,
    position: "standing",
    level: "gentle",
  },
  {
    key: "star",
    name: tLater("Star"),
    howTo: tLater(
      "Step your feet wide and reach your arms out to the sides, like a star.",
    ),
    sides: false,
    seconds: 30,
    pose: STAND,
    front: STAR,
    frontBreath: STAR_BREATH,
    position: "standing",
    level: "gentle",
  },
  {
    key: "humbleWarrior",
    name: tLater("Humble warrior"),
    howTo: tLater(
      "From Warrior I, clasp your hands behind you and bow your chest inside the front knee.",
    ),
    sides: true,
    seconds: 30,
    pose: HUMBLE_WARRIOR,
    breath: HUMBLE_WARRIOR_BREATH,
    position: "standing",
    level: "gentle",
  },
  {
    key: "revolvedChair",
    name: tLater("Revolved chair"),
    howTo: tLater(
      "Sit low in Chair, palms together, and twist to hook one elbow outside the opposite knee.",
    ),
    sides: true,
    seconds: 20,
    pose: REVOLVED_CHAIR,
    breath: REVOLVED_CHAIR_BREATH,
    position: "standing",
    level: "gentle",
  },
  {
    key: "revolvedTriangle",
    name: tLater("Revolved triangle"),
    howTo: tLater(
      "Feet apart, hips facing forward. Bring the opposite hand to the front foot and reach the other arm up.",
    ),
    sides: true,
    seconds: 30,
    pose: REVOLVED_TRIANGLE,
    breath: REVOLVED_TRIANGLE_BREATH,
    position: "standing",
    level: "gentle",
  },
  {
    key: "revolvedHighLunge",
    name: tLater("Revolved high lunge"),
    howTo: tLater(
      "In a high lunge, palms together, twist toward the front leg, elbow outside the knee.",
    ),
    sides: true,
    seconds: 30,
    pose: REVOLVED_HIGH_LUNGE,
    breath: REVOLVED_HIGH_LUNGE_BREATH,
    position: "standing",
    level: "gentle",
  },
  {
    key: "revolvedSideAngle",
    name: tLater("Revolved side angle"),
    howTo: tLater(
      "In a deep lunge, twist and bring the opposite hand down outside the front foot. Other arm up.",
    ),
    sides: true,
    seconds: 20,
    pose: REVOLVED_SIDE_ANGLE,
    breath: REVOLVED_SIDE_ANGLE_BREATH,
    position: "standing",
    level: "intense",
  },
  {
    key: "standingSplit",
    name: tLater("Standing split"),
    howTo: tLater(
      "Fold forward on one leg, hands on the floor or shins, and lift the other leg high behind you.",
    ),
    sides: true,
    seconds: 20,
    pose: STANDING_SPLIT,
    breath: STANDING_SPLIT_BREATH,
    position: "standing",
    level: "intense",
  },
  {
    key: "handToBigToe",
    name: tLater("Hand to big toe"),
    howTo: tLater(
      "Stand on one leg, hold the other big toe and straighten that leg in front. A strap helps.",
    ),
    sides: true,
    seconds: 20,
    pose: HAND_TO_BIG_TOE,
    breath: HAND_TO_BIG_TOE_BREATH,
    position: "standing",
    level: "intense",
  },
  {
    key: "revolvedHalfMoon",
    name: tLater("Revolved half moon"),
    howTo: tLater(
      "Balance on one leg, the other lifted behind. Twist, opposite hand to the floor, other arm up.",
    ),
    sides: true,
    seconds: 20,
    pose: REVOLVED_HALF_MOON,
    breath: REVOLVED_HALF_MOON_BREATH,
    position: "standing",
    level: "intense",
  },
  // Kneeling and on all fours.
  {
    key: "gate",
    name: tLater("Gate"),
    howTo: tLater(
      "Kneel, stretch one leg out to the side and lean over it, the other arm reaching overhead.",
    ),
    sides: true,
    seconds: 30,
    pose: STAND,
    front: GATE,
    frontBreath: GATE_BREATH,
    position: "floor",
    level: "gentle",
  },
  {
    key: "tiger",
    name: tLater("Tiger"),
    howTo: tLater(
      "On hands and knees, reach one arm forward and the opposite leg back, long and level.",
    ),
    sides: true,
    seconds: 20,
    pose: TIGER,
    breath: TIGER_BREATH,
    position: "floor",
    level: "gentle",
  },
  {
    key: "thunderbolt",
    name: tLater("Thunderbolt"),
    howTo: tLater(
      "Kneel and sit back on your heels, back tall, hands on your thighs. A cushion helps the knees.",
    ),
    sides: false,
    seconds: 60,
    pose: THUNDERBOLT,
    breath: THUNDERBOLT_BREATH,
    position: "floor",
    level: "gentle",
  },
  {
    key: "halfCamel",
    name: tLater("Half camel"),
    howTo: tLater(
      "Kneel, reach one hand back to the heel and the other arm up. Lift the chest.",
    ),
    sides: true,
    seconds: 20,
    pose: HALF_CAMEL,
    breath: HALF_CAMEL_BREATH,
    position: "floor",
    level: "gentle",
  },
  {
    key: "revolvedLowLunge",
    name: tLater("Revolved low lunge"),
    howTo: tLater(
      "Back knee down, twist toward the front leg, hand on the knee or the floor, other arm up.",
    ),
    sides: true,
    seconds: 30,
    pose: REVOLVED_LOW_LUNGE,
    breath: REVOLVED_LOW_LUNGE_BREATH,
    position: "floor",
    level: "gentle",
  },
  {
    key: "rabbit",
    name: tLater("Rabbit"),
    howTo: tLater(
      "From Child's pose, hold your heels and roll forward onto the top of your head, hips up.",
    ),
    sides: false,
    seconds: 20,
    pose: RABBIT,
    breath: RABBIT_BREATH,
    position: "floor",
    level: "gentle",
  },
  {
    key: "threeLeggedDog",
    name: tLater("Three-legged dog"),
    howTo: tLater("From Downward dog, lift one leg high behind you, hips level."),
    sides: true,
    seconds: 20,
    pose: THREE_LEGGED_DOG,
    breath: THREE_LEGGED_DOG_BREATH,
    position: "floor",
    level: "gentle",
  },
];
