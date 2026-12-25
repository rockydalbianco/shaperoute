import { exerciseByKey, type PilatesExercise, type Tool } from "./exercises";

/**
 * The ten pilates sessions the user approved on 2026-12-23 (TASK-676,
 * ADR-0492): what each needs, its level, its minutes and its exercises in
 * their order. The minutes are a goal: the repetitions, and the rounds when
 * one is not enough, are worked out here to come near it, always the same.
 *
 * A key is never changed: a session done is saved under it. Letters, digits
 * and underscores, forty at most (`ROUTINE_PATTERN` in stretch_sessions.py);
 * every one begins with `pilates_`, so that none is a stretching or a yoga
 * routine's.
 */

export type PilatesLevel = "gentle" | "moderate" | "intense";

export type PilatesSession = {
  key: string;
  tool: Tool;
  level: PilatesLevel;
  /** The goal, in minutes. */
  minutes: number;
  /** Its exercises by key, in order. */
  exercises: readonly string[];
};

export const SESSIONS: readonly PilatesSession[] = [
  {
    key: "pilates_firstSteps",
    tool: "mat",
    level: "gentle",
    minutes: 10,
    exercises: [
      "shoulderBridge",
      "singleLegCircles",
      "spineStretch",
      "singleLegStretch",
      "sideKick",
      "swimming",
    ],
  },
  {
    key: "pilates_core",
    tool: "mat",
    level: "moderate",
    minutes: 10,
    exercises: [
      "hundred",
      "rollUp",
      "singleLegStretch",
      "doubleLegStretch",
      "rollingLikeABall",
      "spineStretch",
    ],
  },
  {
    key: "pilates_strongCore",
    tool: "mat",
    level: "intense",
    minutes: 15,
    exercises: [
      "hundred",
      "rollUp",
      "doubleLegStretch",
      "teaser",
      "sidePlank",
      "swimming",
      "rollingLikeABall",
    ],
  },
  {
    key: "pilates_legsGlutes",
    tool: "mat",
    level: "moderate",
    minutes: 10,
    exercises: [
      "shoulderBridge",
      "singleLegCircles",
      "sideKick",
      "swimming",
      "spineStretch",
    ],
  },
  {
    key: "pilates_fullBody",
    tool: "mat",
    level: "moderate",
    minutes: 20,
    exercises: [
      "hundred",
      "rollUp",
      "singleLegCircles",
      "rollingLikeABall",
      "singleLegStretch",
      "doubleLegStretch",
      "spineStretch",
      "shoulderBridge",
      "sideKick",
      "swimming",
      "sidePlank",
    ],
  },
  {
    key: "pilates_ring",
    tool: "ring",
    level: "moderate",
    minutes: 15,
    exercises: [
      "hundredRing",
      "rollUp",
      "bridgeRing",
      "sideRingPress",
      "swimming",
      "spineStretch",
    ],
  },
  {
    key: "pilates_ball",
    tool: "ball",
    level: "gentle",
    minutes: 15,
    exercises: [
      "supportedCurl",
      "bridgeBall",
      "legLowersBall",
      "sideKick",
      "swimming",
      "spineStretch",
    ],
  },
  {
    key: "pilates_band",
    tool: "band",
    level: "gentle",
    minutes: 15,
    exercises: [
      "rollDownBand",
      "seatedRow",
      "legPressBand",
      "singleLegCircles",
      "shoulderBridge",
      "spineStretch",
    ],
  },
  {
    key: "pilates_reformerBasics",
    tool: "reformer",
    level: "gentle",
    minutes: 15,
    exercises: ["footwork", "legCirclesStraps", "elephant", "runningInPlace"],
  },
  {
    key: "pilates_reformerFull",
    tool: "reformer",
    level: "moderate",
    minutes: 20,
    exercises: [
      "footwork",
      "legCirclesStraps",
      "elephant",
      "kneeStretch",
      "longStretch",
      "runningInPlace",
    ],
  },
];

export function sessionByKey(key: string): PilatesSession | undefined {
  return SESSIONS.find((session) => session.key === key);
}

/** The sessions that can be done with `owned`: those on the mat always. */
export function sessionsWith(owned: readonly Tool[]): PilatesSession[] {
  return SESSIONS.filter(({ tool }) => tool === "mat" || owned.includes(tool));
}

/** One exercise of a session, with its repetitions (on each side). */
export type SessionStep = { exercise: PilatesExercise; reps: number };

/** A session worked out: the same steps, `rounds` times over. */
export type SessionPlan = {
  rounds: number;
  steps: readonly SessionStep[];
  /** About how long it takes, in seconds. */
  seconds: number;
};

/** To get in place before an exercise, in seconds. */
export const SETTLE_SECONDS = 15;
const MOST_ROUNDS = 4;
/** How finely the repetitions go from the fewest to the most. */
const SHARES = 20;
/** Near enough to its minutes, as a share of them. */
const NEAR = 0.05;

export function stepSeconds({ exercise, reps }: SessionStep): number {
  return SETTLE_SECONDS + (reps * exercise.sides * exercise.repMs) / 1000;
}

/**
 * The session with the fewest rounds that come near its minutes; within a
 * round all the exercises go the same way from their fewest to their most
 * repetitions. When none is near, the nearest.
 */
export function planOf(session: PilatesSession): SessionPlan {
  const exercises = session.exercises
    .map(exerciseByKey)
    .filter((exercise): exercise is PilatesExercise => exercise !== undefined);
  const goal = session.minutes * 60;
  let best: SessionPlan | null = null;
  for (let rounds = 1; rounds <= MOST_ROUNDS; rounds += 1) {
    for (let share = 0; share <= SHARES; share += 1) {
      const steps = exercises.map((exercise) => ({
        exercise,
        reps: Math.round(
          exercise.reps.min +
            ((exercise.reps.max - exercise.reps.min) * share) / SHARES,
        ),
      }));
      const seconds = rounds * steps.reduce((sum, step) => sum + stepSeconds(step), 0);
      if (best === null || Math.abs(seconds - goal) < Math.abs(best.seconds - goal)) {
        best = { rounds, steps, seconds };
      }
    }
    if (best !== null && Math.abs(best.seconds - goal) <= NEAR * goal) {
      break;
    }
  }
  return best ?? { rounds: 1, steps: [], seconds: 0 };
}
