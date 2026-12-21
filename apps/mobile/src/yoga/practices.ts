import { exerciseByKey } from "../stretch/allExercises";
import type { Category, CategoryGroup } from "../stretch/categories";
import { type Choice, compose, type Composed, type Level } from "../stretch/compose";
import type { Exercise } from "../stretch/exercises";
import { SANSKRIT_KEYS } from "./sanskrit";

/**
 * The yoga practices (TASK-531 part B3, ADR-0426), as the sketch the user
 * approved on 2026-12-02 gathers them: six goals, three times of the day
 * and three levels. A practice is what a category is to stretching: an
 * ordered list of poses, the ones that matter most first, and the routine
 * is made from it by the same rule (`stretch/compose.ts`), so the same
 * practice and length always give the same session.
 *
 * Unlike a stretching category, a practice has its level: nothing to choose
 * but the length. «Gentle» and «Moderate» leave the intense poses out;
 * «Intense» takes them in. A pose only for intense sessions may still be in
 * a goal's list: the goal is what the pose's page says it is good for.
 *
 * A key is never changed: a session done is saved under it, and the last
 * length chosen is remembered by it. Letters, digits and underscores, forty
 * at most (`ROUTINE_PATTERN` in stretch_sessions.py); every one begins with
 * `yoga_`, so that none is ever a stretching category's.
 */

export type PracticeGroup = "goals" | "timeOfDay" | "level";
export type PracticeLevel = "gentle" | "moderate" | "intense";

export type Practice = {
  key: string;
  group: PracticeGroup;
  level: PracticeLevel;
  /** The lengths it comes in, in minutes. */
  minutes: readonly number[];
  /** Its poses by key, the ones that matter most first. */
  exercises: readonly string[];
  /** The pose drawn on its tile, one of its own: the first of several
   * practices is «Mountain», and nine tiles must not look alike. */
  face: string;
};

/** The lengths of a goal, and of a level (the sketch's «5 · 10 · 20 min»). */
const GOAL_LENGTHS: readonly number[] = [5, 10, 15];
const LEVEL_LENGTHS: readonly number[] = [5, 10, 20];

export const PRACTICES: readonly Practice[] = [
  {
    key: "yoga_flexibility",
    group: "goals",
    level: "gentle",
    minutes: GOAL_LENGTHS,
    exercises: [
      "pyramid",
      "lowLunge",
      "triangle",
      "headToKnee",
      "butterfly",
      "cowFace",
      "puppy",
      "forwardFold",
      "sideAngle",
      "hero",
      "lyingTwist",
      "happyBaby",
      "reclinedButterfly",
      "halfSplit",
      "pigeon",
      "lizard",
      "seatedFold",
      "wideFold",
      "frog",
      "dancer",
      "bow",
      "camel",
      // TASK-584 part A1.
      "halfFold",
      "humbleWarrior",
      "gate",
      "revolvedTriangle",
      "rabbit",
      "standingSplit",
      "handToBigToe",
      // TASK-584 part A2.
      "babyCobra",
      "wheel",
      // TASK-584 part A3.
      "seatedSideBend",
      "seatedWideAngle",
      "revolvedHeadToKnee",
      "fireLog",
      "halfLotus",
      "garlandTwist",
      "reclinedHero",
      "plow",
    ],
    face: "pyramid",
  },
  {
    key: "yoga_strength",
    group: "goals",
    level: "moderate",
    minutes: GOAL_LENGTHS,
    exercises: [
      "chairPose",
      "plank",
      "warrior2",
      "highLunge",
      "boat",
      "goddess",
      "locust",
      "warrior1",
      "dolphin",
      "reverseTable",
      "upDog",
      "warrior3",
      "bridge",
      "sideAngle",
      "cobra",
      "lowPlank",
      "sidePlank",
      "crow",
      // TASK-584 part A1.
      "revolvedChair",
      "tiger",
      "revolvedHighLunge",
      "threeLeggedDog",
      "revolvedSideAngle",
      // TASK-584 part A2.
      "forearmPlank",
      "halfSidePlank",
      "eightPoints",
      "halfBoat",
      "forearmSidePlank",
      "upwardPlank",
      "sideCrow",
      "wildThing",
      // TASK-584 part A3.
      "headstandPrep",
      "supportedShoulderstand",
    ],
    face: "warrior2",
  },
  {
    key: "yoga_balancing",
    group: "goals",
    level: "moderate",
    minutes: GOAL_LENGTHS,
    exercises: [
      "mountain",
      "tree",
      "warrior3",
      "eagle",
      "highLunge",
      "chairPose",
      "triangle",
      "reverseWarrior",
      "boat",
      "goddess",
      "halfMoon",
      "dancer",
      "sidePlank",
      "crow",
      // TASK-584 part A1.
      "tiger",
      "handToBigToe",
      "standingSplit",
      "revolvedHalfMoon",
      // TASK-584 part A2.
      "halfSidePlank",
      "sideCrow",
    ],
    face: "tree",
  },
  {
    key: "yoga_relax",
    group: "goals",
    level: "gentle",
    minutes: GOAL_LENGTHS,
    exercises: [
      "easySeat",
      "catCow",
      "child",
      "puppy",
      "happyBaby",
      "lyingTwist",
      "reclinedButterfly",
      "legsUpWall",
      "hero",
      "butterfly",
      "restBreath",
      // TASK-584 part A1.
      "thunderbolt",
      "rabbit",
      // TASK-584 part A2.
      "crocodile",
      "supportedBridge",
      "supportedFish",
      // TASK-584 part A3.
      "alternateNostrilBreath",
      "beeBreath",
      "boxBreath",
      "reclinedEagleTwist",
      "bodyScan",
      "coolingBreath",
    ],
    face: "child",
  },
  {
    key: "yoga_energy",
    group: "goals",
    level: "moderate",
    minutes: GOAL_LENGTHS,
    exercises: [
      "mountain",
      "chairPose",
      "warrior1",
      "warrior2",
      "reverseWarrior",
      "sideAngle",
      "highLunge",
      "goddess",
      "cobra",
      "upDog",
      "fish",
      "locust",
      "catCow",
      "camel",
      "bow",
      // TASK-584 part A1.
      "star",
      "halfFold",
      "humbleWarrior",
      "revolvedHighLunge",
      // TASK-584 part A2.
      "babyCobra",
      "upwardPlank",
      "wildThing",
      // TASK-584 part A3.
      "seatedCatCow",
      "lion",
      "oceanBreath",
    ],
    face: "warrior1",
  },
  {
    key: "yoga_backCare",
    group: "goals",
    level: "gentle",
    minutes: GOAL_LENGTHS,
    exercises: [
      "catCow",
      "child",
      "sphinx",
      "cobra",
      "locust",
      "bridge",
      "puppy",
      "lyingTwist",
      "seatedTwist",
      "staff",
      "happyBaby",
      "fish",
      "reverseTable",
      // TASK-584 part A1.
      "tiger",
      "halfFold",
      "gate",
      "halfCamel",
      "revolvedLowLunge",
      // TASK-584 part A2.
      "babyCobra",
      "crocodile",
      "supportedBridge",
      // TASK-584 part A3.
      "seatedSideBend",
      "seatedCatCow",
      "reclinedEagleTwist",
    ],
    face: "bridge",
  },
  {
    key: "yoga_morning",
    group: "timeOfDay",
    level: "gentle",
    minutes: [10],
    exercises: [
      "mountain",
      "forwardFold",
      "catCow",
      "lowLunge",
      "warrior1",
      "chairPose",
      "cobra",
      "child",
      "seatedTwist",
      "puppy",
      "easySeat",
    ],
    face: "forwardFold",
  },
  {
    key: "yoga_midday",
    group: "timeOfDay",
    level: "moderate",
    minutes: [5],
    exercises: [
      "mountain",
      "chairPose",
      "warrior2",
      "triangle",
      "eagle",
      "tree",
      "forwardFold",
      "goddess",
      "pyramid",
    ],
    face: "chairPose",
  },
  {
    key: "yoga_evening",
    group: "timeOfDay",
    level: "gentle",
    minutes: [8],
    exercises: [
      "easySeat",
      "catCow",
      "child",
      "puppy",
      "headToKnee",
      "butterfly",
      "lyingTwist",
      "happyBaby",
      "reclinedButterfly",
      "legsUpWall",
      "restBreath",
    ],
    face: "easySeat",
  },
  {
    key: "yoga_gentle",
    group: "level",
    level: "gentle",
    minutes: LEVEL_LENGTHS,
    exercises: [
      "mountain",
      "catCow",
      "child",
      "lowLunge",
      "cobra",
      "sphinx",
      "staff",
      "hero",
      "butterfly",
      "headToKnee",
      "easySeat",
      "bridge",
      "happyBaby",
      "lyingTwist",
      "puppy",
      "cowFace",
      "reclinedButterfly",
      "seatedTwist",
      "restBreath",
      // TASK-584 part A1.
      "halfFold",
      "gate",
      "thunderbolt",
      // TASK-584 part A2.
      "babyCobra",
      "crocodile",
      "halfSidePlank",
      "supportedBridge",
      "supportedFish",
      // TASK-584 part A3.
      "seatedSideBend",
      "seatedCatCow",
      "lion",
      "oceanBreath",
      "alternateNostrilBreath",
      "beeBreath",
      "boxBreath",
      "coolingBreath",
      "reclinedEagleTwist",
      "bodyScan",
    ],
    face: "child",
  },
  {
    key: "yoga_moderate",
    group: "level",
    level: "moderate",
    minutes: LEVEL_LENGTHS,
    exercises: [
      "mountain",
      "warrior1",
      "warrior2",
      "reverseWarrior",
      "triangle",
      "sideAngle",
      "pyramid",
      "highLunge",
      "goddess",
      "chairPose",
      "tree",
      "eagle",
      "warrior3",
      "forwardFold",
      "boat",
      "lowLunge",
      "cobra",
      // TASK-584 part A1.
      "humbleWarrior",
      "revolvedChair",
      "revolvedTriangle",
      "tiger",
      "threeLeggedDog",
      // TASK-584 part A2.
      "forearmPlank",
      "eightPoints",
      "halfBoat",
      "forearmSidePlank",
      "upwardPlank",
      // TASK-584 part A3.
      "seatedWideAngle",
      "revolvedHeadToKnee",
      "fireLog",
      "halfLotus",
      "garlandTwist",
      "reclinedHero",
    ],
    face: "warrior2",
  },
  {
    key: "yoga_intense",
    group: "level",
    level: "intense",
    minutes: LEVEL_LENGTHS,
    exercises: [
      "plank",
      "lowPlank",
      "sidePlank",
      "crow",
      "camel",
      "upDog",
      "bow",
      "boat",
      "dolphin",
      "halfMoon",
      "dancer",
      "warrior3",
      "locust",
      "downDog",
      "pigeon",
      "reverseTable",
      "fish",
      "chairPose",
      "highLunge",
      "goddess",
      "lizard",
      "halfSplit",
      "cobra",
      // TASK-584 part A1.
      "revolvedSideAngle",
      "standingSplit",
      "handToBigToe",
      "revolvedHalfMoon",
      // TASK-584 part A2.
      "sideCrow",
      "wildThing",
      "wheel",
      // TASK-584 part A3.
      "supportedShoulderstand",
      "plow",
      "headstandPrep",
    ],
    face: "crow",
  },
];

/** The groups of «Practice», in the page's order. */
export const PRACTICE_GROUPS: readonly PracticeGroup[] = [
  "goals",
  "timeOfDay",
  "level",
];

/**
 * The stretching group whose colour a group of practices wears
 * (`color.stretch`): the three of the approved sketch, so that yoga needs
 * no colour of its own.
 */
export const GROUP_TINT: Readonly<Record<PracticeGroup, CategoryGroup>> = {
  goals: "body",
  timeOfDay: "moments",
  level: "sports",
};

const BY_KEY: ReadonlyMap<string, Practice> = new Map(
  PRACTICES.map((practice) => [practice.key, practice]),
);

/** The practice with this key; none for any other key. */
export function practiceByKey(key: string): Practice | undefined {
  return BY_KEY.get(key);
}

/** The practices of a group, in the list's order. */
export function practicesOf(group: PracticeGroup): Practice[] {
  return PRACTICES.filter((practice) => practice.group === group);
}

/** The pose a practice's tile draws. */
export function faceOfPractice(practice: Practice): Exercise {
  const exercise = exerciseByKey(practice.face);
  if (exercise === undefined) {
    throw new Error(`no pose ${practice.face}`);
  }
  return exercise;
}

/** A practice as the category `compose` makes a routine from. */
export function asCategory(practice: Practice): Category {
  return {
    key: practice.key,
    group: GROUP_TINT[practice.group],
    minutes: practice.minutes,
    exercises: practice.exercises,
  };
}

/** What `compose` is asked for a level: only «Intense» has intense poses. */
export function composeLevel(level: PracticeLevel): Level {
  return level === "intense" ? "intense" : "gentle";
}

/** The length a practice opens on: 10 minutes where it has them, else its
 * only one. */
export function firstMinutes(practice: Practice): number {
  return practice.minutes.includes(10) ? 10 : practice.minutes[0];
}

/** The choice of a practice at a length: its own level, with a mat. */
export function choiceOf(practice: Practice, minutes: number): Choice {
  return { minutes, level: composeLevel(practice.level), where: "any" };
}

/** The session of a practice at a length, or at the nearest it comes in:
 * always the same one. */
export function composePractice(
  practice: Practice,
  minutes: number = firstMinutes(practice),
): Composed {
  return compose(asCategory(practice), choiceOf(practice, minutes));
}

/** The goals a pose is in, by key, in the list's order: what its page says
 * it is good for. */
export function goalsOf(exercise: string): string[] {
  return PRACTICES.filter(
    (practice) => practice.group === "goals" && practice.exercises.includes(exercise),
  ).map((practice) => practice.key);
}

/**
 * The poses of the «Poses» list: every exercise with a Sanskrit name, the
 * yoga poses first (TASK-531's, then TASK-584's) and then the stretches
 * that are yoga poses too
 * (`sanskrit.ts`), each as the app knows it.
 */
export function yogaPoses(): Exercise[] {
  return SANSKRIT_KEYS.map((key) => exerciseByKey(key)).filter(
    (exercise): exercise is Exercise => exercise !== undefined,
  );
}

/** The hours of the phone's clock «Suggested» turns on. */
export const MORNING_BEGINS = 4;
export const MIDDAY_BEGINS = 11;
export const EVENING_BEGINS = 17;

/** The practice «Today» suggests at `now`: the one of that time of the day. */
export function suggestedPractice(now: Date): Practice {
  const hour = now.getHours();
  const key =
    hour >= MORNING_BEGINS && hour < MIDDAY_BEGINS
      ? "yoga_morning"
      : hour >= MIDDAY_BEGINS && hour < EVENING_BEGINS
        ? "yoga_midday"
        : "yoga_evening";
  return BY_KEY.get(key) as Practice;
}
