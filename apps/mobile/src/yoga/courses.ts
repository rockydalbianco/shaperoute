import { compose, type Composed, type Level } from "../stretch/compose";
import { flowSession, SUN_HALF } from "../stretch/flows";
import type { PracticeLevel } from "./practices";

/**
 * The yoga courses (TASK-531 part C, ADR-0426): the nine the user approved
 * on 2026-12-02, each a number of days with one session a day.
 *
 * Nobody wrote the days one by one. A course is a few stages, each some days
 * in a row with a title («Day 4 · Standing strong») and its list of poses,
 * the ones that matter most first; a day's session is made from its stage's
 * list by the rule of the practices (`stretch/compose.ts`), the list turned
 * by one pose more than the day before (two, or more, when one gives the
 * same session again). So two days in a row are not alike,
 * the same day is always the same session, and a course grows with its
 * stages: the later ones ask more.
 *
 * A course's key, and the key of each of its days (`course_toes_d07`), are
 * never changed: a day done is saved on the server under it, as the routine
 * of the session. Letters, digits and underscores, forty at most
 * (`ROUTINE_PATTERN` in stretch_sessions.py); each begins with `course_`, so
 * that none is ever a practice's (`yoga_`) or a stretching category's.
 */

export type Stage = {
  /** Its title, in English: the key of its translation (`courseText.ts`). */
  title: string;
  /** How many days in a row it lasts. */
  days: number;
  /** Whether its sessions take in the intense poses. */
  intense: boolean;
  /** Its poses by key, the ones that matter most first. */
  exercises: readonly string[];
  /** A day's minutes, when not the course's first length (part D). */
  minutes?: number;
  /**
   * Its poses chained into sun salutations (part D, `stretch/flows.ts`),
   * each held this many breaths; `exercises` then lists the poses of half a
   * salutation once each. Its days are all the same session: a sequence is
   * learned by doing it again.
   */
  breaths?: number;
};

export type Course = {
  key: string;
  /** The minutes of a day: one length, or the shortest and the longest. */
  minutes: readonly number[];
  /** What its page says it is: «Gentle», «Moderate», «Intense». */
  level: PracticeLevel;
  /** Shown on the stretching home too (choice 2 of the user). */
  alsoStretching: boolean;
  /** Not open yet: none since part D; the tile says «Soon». */
  soon: boolean;
  /** Its days, stage by stage; none for a course not open yet. */
  stages: readonly Stage[];
  /** The pose drawn on its tile. */
  face: string;
};

export const COURSES: readonly Course[] = [
  {
    key: "course_beginners",
    minutes: [10],
    level: "gentle",
    alsoStretching: false,
    soon: false,
    face: "mountain",
    stages: [
      {
        title: "Breath and ground",
        days: 3,
        intense: false,
        exercises: [
          "easySeat",
          "catCow",
          "child",
          "mountain",
          "cobra",
          "puppy",
          "staff",
          "restBreath",
        ],
      },
      {
        title: "Standing strong",
        days: 4,
        intense: false,
        exercises: [
          "mountain",
          "chairPose",
          "warrior1",
          "warrior2",
          "tree",
          "highLunge",
          "forwardFold",
          "child",
        ],
      },
      {
        title: "Opening up",
        days: 4,
        intense: false,
        exercises: [
          "lowLunge",
          "triangle",
          "pyramid",
          "butterfly",
          "bridge",
          "cobra",
          "headToKnee",
          "lyingTwist",
        ],
      },
      {
        title: "All together",
        days: 3,
        intense: false,
        exercises: [
          "mountain",
          "warrior2",
          "tree",
          "triangle",
          "lowLunge",
          "cobra",
          "bridge",
          "child",
          "restBreath",
        ],
      },
    ],
  },
  {
    key: "course_sun",
    minutes: [5, 10],
    level: "moderate",
    alsoStretching: false,
    soon: false,
    face: "upDog",
    // Approved poses only (the user, 2026-12-04): first one at a time, then
    // chained slowly, then a breath each. Downward dog is an intense pose.
    stages: [
      {
        title: "Piece by piece",
        days: 2,
        intense: true,
        minutes: 5,
        exercises: ["mountain", "forwardFold", "lowLunge", "plank", "cobra", "downDog"],
      },
      {
        title: "Slow salutation",
        days: 2,
        intense: true,
        minutes: 10,
        breaths: 3,
        exercises: ["mountain", "forwardFold", "lowLunge", "plank", "cobra", "downDog"],
      },
      {
        title: "The whole salutation",
        days: 3,
        intense: true,
        minutes: 10,
        breaths: 1,
        exercises: ["mountain", "forwardFold", "lowLunge", "plank", "cobra", "downDog"],
      },
    ],
  },
  {
    key: "course_toes",
    minutes: [5],
    level: "moderate",
    alsoStretching: true,
    soon: false,
    face: "forwardFold",
    stages: [
      {
        title: "Back of the legs",
        days: 10,
        intense: false,
        exercises: [
          "lyingHamstring",
          "forwardFold",
          "calf",
          "headToKnee",
          "staff",
          "pyramid",
          "soleus",
        ],
      },
      {
        title: "Hips and spine",
        days: 10,
        intense: false,
        exercises: [
          "catCow",
          "figureFour",
          "pyramid",
          "headToKnee",
          "forwardFold",
          "lyingTwist",
          "butterfly",
          "puppy",
        ],
      },
      {
        title: "Folding deeper",
        days: 10,
        intense: true,
        exercises: [
          "seatedFold",
          "wideFold",
          "halfSplit",
          "downDog",
          "forwardFold",
          "pyramid",
          "headToKnee",
        ],
      },
    ],
  },
  {
    key: "course_splits",
    minutes: [10],
    level: "intense",
    alsoStretching: true,
    soon: false,
    face: "halfSplit",
    stages: [
      {
        title: "Hamstrings",
        days: 10,
        intense: false,
        exercises: [
          "lyingHamstring",
          "pyramid",
          "headToKnee",
          "forwardFold",
          "calf",
          "staff",
          "hamstring",
        ],
      },
      {
        title: "Front of the hips",
        days: 10,
        intense: false,
        exercises: [
          "lowLunge",
          "hipFlexor",
          "quad",
          "sideQuad",
          "highLunge",
          "butterfly",
          "figureFour",
        ],
      },
      {
        title: "Toward the floor",
        days: 10,
        intense: true,
        exercises: [
          "halfSplit",
          "lizard",
          "pigeon",
          "lowLunge",
          "pyramid",
          "seatedFold",
          "frog",
        ],
      },
    ],
  },
  {
    key: "course_hips",
    minutes: [8],
    level: "moderate",
    alsoStretching: false,
    soon: false,
    face: "butterfly",
    stages: [
      {
        title: "Gentle opening",
        days: 7,
        intense: false,
        exercises: [
          "butterfly",
          "figureFour",
          "happyBaby",
          "reclinedButterfly",
          "easySeat",
          "kneeSway",
          "hipCircles",
        ],
      },
      {
        title: "Going deeper",
        days: 7,
        intense: false,
        exercises: [
          "lowLunge",
          "ninetyNinety",
          "cowFace",
          "goddess",
          "butterfly",
          "figureFour",
          "happyBaby",
        ],
      },
      {
        title: "Longer holds",
        days: 7,
        intense: true,
        exercises: [
          "pigeon",
          "lizard",
          "frog",
          "ninetyNinety",
          "cowFace",
          "deepSquat",
          "reclinedButterfly",
        ],
      },
    ],
  },
  {
    key: "course_back",
    minutes: [8],
    level: "gentle",
    alsoStretching: false,
    soon: false,
    face: "catCow",
    stages: [
      {
        title: "Moving the spine",
        days: 5,
        intense: false,
        exercises: [
          "catCow",
          "pelvicTilt",
          "kneeHug",
          "child",
          "threadNeedle",
          "sphinx",
        ],
      },
      {
        title: "A stronger back",
        days: 5,
        intense: false,
        exercises: [
          "bridge",
          "locust",
          "sphinx",
          "cobra",
          "catCow",
          "child",
          "pelvicTilt",
        ],
      },
      {
        title: "Twist and release",
        days: 4,
        intense: false,
        exercises: [
          "lyingTwist",
          "seatedTwist",
          "openBook",
          "threadNeedle",
          "child",
          "kneeHug",
          "legsUpWall",
        ],
      },
    ],
  },
  {
    key: "course_desk",
    minutes: [5],
    level: "gentle",
    alsoStretching: true,
    soon: false,
    face: "neckSide",
    stages: [
      {
        title: "Neck and shoulders",
        days: 5,
        intense: false,
        exercises: [
          "neckSide",
          "neckTurn",
          "chinTuck",
          "shoulderRolls",
          "neck",
          "shoulder",
          "upperBack",
        ],
      },
      {
        title: "Chest and upper back",
        days: 5,
        intense: false,
        exercises: [
          "chest",
          "doorwayChest",
          "goalpost",
          "armOpeners",
          "upperBack",
          "overheadReach",
          "sideBend",
        ],
      },
    ],
  },
  {
    key: "course_runners",
    minutes: [8],
    level: "moderate",
    alsoStretching: true,
    soon: false,
    face: "lowLunge",
    stages: [
      {
        title: "Hips and calves",
        days: 7,
        intense: false,
        exercises: [
          "calf",
          "soleus",
          "hipFlexor",
          "figureFour",
          "glute",
          "lowLunge",
          "ankleCircles",
        ],
      },
      {
        title: "Legs and back",
        days: 7,
        intense: false,
        exercises: [
          "hamstring",
          "quad",
          "lyingHamstring",
          "catCow",
          "lyingTwist",
          "bridge",
          "puppy",
        ],
      },
    ],
  },
  {
    key: "course_sleep",
    minutes: [10],
    level: "gentle",
    alsoStretching: false,
    soon: false,
    face: "child",
    stages: [
      {
        title: "Slowing down",
        days: 4,
        intense: false,
        exercises: [
          "child",
          "lyingTwist",
          "happyBaby",
          "reclinedButterfly",
          "legsUpWall",
          "catCow",
          "kneeHug",
        ],
      },
      {
        title: "Long breaths",
        days: 3,
        intense: false,
        exercises: [
          "restBreath",
          "legsUpWall",
          "reclinedButterfly",
          "child",
          "lyingTwist",
          "easySeat",
        ],
      },
    ],
  },
  // TASK-584 part B: the eight courses the user approved on 2026-12-08.
  {
    key: "course_core",
    minutes: [10],
    level: "moderate",
    alsoStretching: false,
    soon: false,
    face: "forearmPlank",
    stages: [
      {
        title: "Knees down",
        days: 5,
        intense: false,
        exercises: [
          "halfSidePlank",
          "tiger",
          "eightPoints",
          "bridge",
          "forearmPlank",
          "catCow",
          "child",
        ],
      },
      {
        title: "Full planks",
        days: 5,
        intense: false,
        exercises: [
          "forearmPlank",
          "plank",
          "forearmSidePlank",
          "halfBoat",
          "upwardPlank",
          "bridge",
          "child",
        ],
      },
      {
        title: "Boat and side plank",
        days: 4,
        intense: true,
        exercises: [
          "boat",
          "sidePlank",
          "forearmSidePlank",
          "halfBoat",
          "lowPlank",
          "upwardPlank",
          "plank",
          "child",
        ],
      },
    ],
  },
  {
    key: "course_balance",
    minutes: [8],
    level: "moderate",
    alsoStretching: false,
    soon: false,
    face: "tree",
    stages: [
      {
        title: "Steady feet",
        days: 4,
        intense: false,
        exercises: [
          "mountain",
          "tree",
          "warrior3",
          "eagle",
          "chairPose",
          "highLunge",
          "child",
        ],
      },
      {
        title: "On one leg",
        days: 3,
        intense: true,
        exercises: [
          "tree",
          "warrior3",
          "standingSplit",
          "handToBigToe",
          "eagle",
          "dancer",
          "mountain",
        ],
      },
      {
        title: "Into Half moon",
        days: 3,
        intense: true,
        exercises: [
          "halfMoon",
          "revolvedHalfMoon",
          "standingSplit",
          "handToBigToe",
          "warrior3",
          "tree",
          "child",
        ],
      },
    ],
  },
  {
    key: "course_heart",
    minutes: [10],
    level: "moderate",
    alsoStretching: false,
    soon: false,
    face: "camel",
    stages: [
      {
        title: "Small backbends",
        days: 5,
        intense: false,
        exercises: [
          "babyCobra",
          "sphinx",
          "cobra",
          "crocodile",
          "supportedFish",
          "bridge",
          "child",
        ],
      },
      {
        title: "Kneeling backbends",
        days: 5,
        intense: false,
        exercises: [
          "halfCamel",
          "upDog",
          "bridge",
          "fish",
          "locust",
          "supportedBridge",
          "child",
        ],
      },
      {
        title: "Toward the wheel",
        days: 4,
        intense: true,
        exercises: ["camel", "bow", "wheel", "bridge", "upDog", "fish", "child"],
      },
    ],
  },
  {
    key: "course_breathe",
    minutes: [5],
    level: "gentle",
    alsoStretching: false,
    soon: false,
    face: "easySeat",
    stages: [
      {
        title: "A breath a day",
        days: 7,
        intense: false,
        exercises: [
          "oceanBreath",
          "alternateNostrilBreath",
          "beeBreath",
          "boxBreath",
          "coolingBreath",
          "lion",
          "bodyScan",
        ],
      },
    ],
  },
  {
    key: "course_twists",
    minutes: [8],
    level: "moderate",
    alsoStretching: false,
    soon: false,
    face: "seatedTwist",
    stages: [
      {
        title: "Standing twists",
        days: 3,
        intense: false,
        exercises: [
          "revolvedChair",
          "revolvedHighLunge",
          "revolvedTriangle",
          "trunkTurns",
          "mountain",
          "forwardFold",
        ],
      },
      {
        title: "Seated and lying",
        days: 4,
        intense: false,
        exercises: [
          "seatedTwist",
          "revolvedHeadToKnee",
          "garlandTwist",
          "revolvedLowLunge",
          "reclinedEagleTwist",
          "lyingTwist",
          "threadNeedle",
        ],
      },
    ],
  },
  {
    key: "course_upside",
    minutes: [15],
    level: "intense",
    alsoStretching: false,
    soon: false,
    face: "crow",
    stages: [
      {
        title: "Strong arms",
        days: 7,
        intense: false,
        exercises: [
          "plank",
          "forearmPlank",
          "dolphin",
          "eightPoints",
          "halfSidePlank",
          "forearmSidePlank",
          "puppy",
          "child",
        ],
      },
      {
        title: "Crow and side crow",
        days: 7,
        intense: true,
        exercises: [
          "crow",
          "sideCrow",
          "lowPlank",
          "sidePlank",
          "dolphin",
          "deepSquat",
          "garlandTwist",
          "child",
        ],
      },
      {
        title: "Upside down",
        days: 7,
        intense: true,
        exercises: [
          "supportedShoulderstand",
          "plow",
          "headstandPrep",
          "dolphin",
          "crow",
          "fish",
          "legsUpWall",
          "child",
        ],
      },
    ],
  },
  {
    key: "course_cyclists",
    minutes: [8],
    level: "gentle",
    alsoStretching: false,
    soon: false,
    face: "hipFlexor",
    stages: [
      {
        title: "Hips and thighs",
        days: 4,
        intense: false,
        exercises: [
          "lowLunge",
          "hipFlexor",
          "quad",
          "figureFour",
          "butterfly",
          "fireLog",
          "child",
        ],
      },
      {
        title: "Back and neck",
        days: 3,
        intense: false,
        exercises: [
          "catCow",
          "sphinx",
          "babyCobra",
          "threadNeedle",
          "neckSide",
          "seatedCatCow",
          "lyingTwist",
          "child",
        ],
      },
    ],
  },
  {
    key: "course_journey",
    minutes: [10, 20],
    level: "moderate",
    alsoStretching: false,
    soon: false,
    face: "warrior2",
    stages: [
      {
        title: "Grounding",
        days: 7,
        intense: false,
        minutes: 10,
        exercises: [
          "mountain",
          "tree",
          "warrior1",
          "warrior2",
          "triangle",
          "child",
          "easySeat",
          "oceanBreath",
        ],
      },
      {
        title: "Building strength",
        days: 7,
        intense: false,
        minutes: 15,
        exercises: [
          "plank",
          "forearmPlank",
          "chairPose",
          "boat",
          "halfBoat",
          "warrior3",
          "bridge",
          "halfSidePlank",
        ],
      },
      {
        title: "Hips and heart",
        days: 7,
        intense: false,
        minutes: 15,
        exercises: [
          "lowLunge",
          "butterfly",
          "fireLog",
          "babyCobra",
          "halfCamel",
          "seatedWideAngle",
          "headToKnee",
          "bridge",
        ],
      },
      {
        title: "Balance and twists",
        days: 7,
        intense: true,
        minutes: 20,
        exercises: [
          "tree",
          "standingSplit",
          "halfMoon",
          "revolvedTriangle",
          "revolvedChair",
          "seatedTwist",
          "crow",
          "eagle",
        ],
      },
      {
        title: "The whole month",
        days: 2,
        intense: true,
        minutes: 20,
        exercises: [
          "warrior2",
          "triangle",
          "crow",
          "camel",
          "sidePlank",
          "halfLotus",
          "bodyScan",
          "mountain",
        ],
      },
    ],
  },
];

/** The days of each course, as the user approved them (Allegato A). */
export const COURSE_DAYS: Readonly<Record<string, number>> = {
  course_beginners: 14,
  course_sun: 7,
  course_toes: 30,
  course_splits: 30,
  course_hips: 21,
  course_back: 14,
  course_desk: 10,
  course_runners: 14,
  course_sleep: 7,
  // TASK-584 part B.
  course_core: 14,
  course_balance: 10,
  course_heart: 14,
  course_breathe: 7,
  course_twists: 7,
  course_upside: 21,
  course_cyclists: 7,
  course_journey: 30,
};

const BY_KEY: ReadonlyMap<string, Course> = new Map(
  COURSES.map((course) => [course.key, course]),
);

/** The course with this key; none for any other key. */
export function courseByKey(key: string): Course | undefined {
  return BY_KEY.get(key);
}

/** How many days a course lasts. */
export function daysOf(course: Course): number {
  return course.soon
    ? (COURSE_DAYS[course.key] ?? 0)
    : course.stages.reduce((sum, stage) => sum + stage.days, 0);
}

/** The courses the stretching home shows too, in the list's order. */
export function stretchingCourses(): Course[] {
  return COURSES.filter((course) => course.alsoStretching);
}

/** The key of a day of a course (from 1), the routine it is saved as:
 * `course_toes_d07`. */
export function dayKey(course: Course, day: number): string {
  return `${course.key}_d${String(day).padStart(2, "0")}`;
}

const DAY_KEY = /^(course_[A-Za-z0-9]+)_d(\d{2})$/;

/** The course and the day a routine is, if it is a day of a course. */
export function dayOfRoutine(routine: string): { course: Course; day: number } | null {
  const found = DAY_KEY.exec(routine);
  if (found === null) {
    return null;
  }
  const course = BY_KEY.get(found[1]);
  const day = Number(found[2]);
  if (course === undefined || course.soon || day < 1 || day > daysOf(course)) {
    return null;
  }
  return { course, day };
}

/** The stage a day (from 1) is in, and which of its days it is (from 0). */
export function stageOf(course: Course, day: number): { stage: Stage; index: number } {
  let first = 1;
  for (const stage of course.stages) {
    if (day < first + stage.days) {
      return { stage, index: day - first };
    }
    first += stage.days;
  }
  throw new Error(`no day ${day} in ${course.key}`);
}

/** A list turned by `by`: its first `by` poses go to the end. */
function turned(list: readonly string[], by: number): string[] {
  const at = by % list.length;
  return [...list.slice(at), ...list.slice(0, at)];
}

/** The level `compose` is asked for on a day: its stage's. */
export function dayLevel(course: Course, day: number): Level {
  return stageOf(course, day).stage.intense ? "intense" : "gentle";
}

/** A day's minutes: its stage's, or the course's first length. */
export function dayMinutes(course: Course, day: number): number {
  return stageOf(course, day).stage.minutes ?? course.minutes[0];
}

function made(course: Course, day: number, by: number): Composed {
  const { stage } = stageOf(course, day);
  const minutes = dayMinutes(course, day);
  const level = dayLevel(course, day);
  if (stage.breaths !== undefined) {
    const flow = flowSession(SUN_HALF, minutes, stage.breaths);
    return { ...flow, choice: { ...flow.choice, level } };
  }
  return compose(
    {
      key: dayKey(course, day),
      group: "body",
      minutes: [minutes],
      exercises: turned(stage.exercises, by),
    },
    { minutes, level, where: "any" },
  );
}

const sameSession = (a: Composed, b: Composed) =>
  a.exercises.map((exercise) => exercise.key).join() ===
  b.exercises.map((exercise) => exercise.key).join();

// The session of each day already made, by its key.
const madeDays = new Map<string, { by: number; session: Composed }>();

function dayMade(course: Course, day: number): { by: number; session: Composed } {
  const key = dayKey(course, day);
  const known = madeDays.get(key);
  if (known !== undefined) {
    return known;
  }
  const { stage, index } = stageOf(course, day);
  let out: { by: number; session: Composed };
  if (index === 0) {
    out = { by: 0, session: made(course, day, 0) };
  } else if (stage.breaths !== undefined) {
    // A sequence: the same session every day of its stage.
    out = dayMade(course, day - 1);
  } else {
    // One pose further than the day before; further still while that makes
    // the same session (a standing pose sent to the end still comes first).
    const before = dayMade(course, day - 1);
    let by = before.by + 1;
    let session = made(course, day, by);
    for (
      let tries = 1;
      tries < stage.exercises.length && sameSession(session, before.session);
      tries += 1
    ) {
      by += 1;
      session = made(course, day, by);
    }
    out = { by, session };
  }
  madeDays.set(key, out);
  return out;
}

/** The session of a day of a course (from 1): always the same one, and
 * never the one of the day before in the same stage, but in a sequence. */
export function composeDay(course: Course, day: number): Composed {
  return dayMade(course, day).session;
}
