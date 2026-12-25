import { t, tLater } from "../i18n";
import type { PilatesPosition, Tool } from "./exercises";
import type { PilatesLevel } from "./sessions";

/**
 * The words of pilates (TASK-676, ADR-0492), as the user approved them on
 * 2026-12-23 in the five languages: the tools, the sessions, the positions
 * and the screen (block 1), the exercises' names (block 2) and one line for
 * each breath (block 3). No promise on pain, posture or a cure.
 *
 * «Swimmer» and «Running in place» are not «Swimming» and «Running»: those
 * are the sports in the app, with another translation.
 */

/** The names, by the exercise's key. */
export const NAMES: Readonly<Record<string, string>> = {
  hundred: tLater("Hundred"),
  rollUp: tLater("Roll-up"),
  singleLegCircles: tLater("Single leg circles"),
  rollingLikeABall: tLater("Rolling like a ball"),
  singleLegStretch: tLater("Single leg stretch"),
  doubleLegStretch: tLater("Double leg stretch"),
  spineStretch: tLater("Spine stretch forward"),
  shoulderBridge: tLater("Shoulder bridge"),
  sideKick: tLater("Side kick"),
  swimming: tLater("Swimmer"),
  teaser: tLater("Teaser"),
  sidePlank: tLater("Side plank"),
  bridgeRing: tLater("Bridge with ring"),
  hundredRing: tLater("Hundred with ring"),
  sideRingPress: tLater("Side-lying ring press"),
  supportedCurl: tLater("Supported curl"),
  bridgeBall: tLater("Bridge with ball"),
  legLowersBall: tLater("Leg lowers on the ball"),
  rollDownBand: tLater("Roll-down with band"),
  seatedRow: tLater("Seated row"),
  legPressBand: tLater("Leg press with band"),
  footwork: tLater("Footwork"),
  legCirclesStraps: tLater("Leg circles in straps"),
  elephant: tLater("Elephant"),
  kneeStretch: tLater("Knee stretch"),
  longStretch: tLater("Long stretch"),
  runningInPlace: tLater("Running in place"),
};

/**
 * The classic English name, small under the translated one: the same in
 * every language, so never through `t`.
 */
const CLASSIC: Readonly<Record<string, string>> = {
  hundred: "Hundred",
  rollUp: "Roll-up",
  singleLegCircles: "Single leg circles",
  rollingLikeABall: "Rolling like a ball",
  singleLegStretch: "Single leg stretch",
  doubleLegStretch: "Double leg stretch",
  spineStretch: "Spine stretch forward",
  shoulderBridge: "Shoulder bridge",
  sideKick: "Side kick",
  swimming: "Swimming",
  teaser: "Teaser",
  sidePlank: "Side plank",
  bridgeRing: "Bridge with ring",
  hundredRing: "Hundred with ring",
  sideRingPress: "Side-lying ring press",
  supportedCurl: "Supported curl",
  bridgeBall: "Bridge with ball",
  legLowersBall: "Leg lowers on the ball",
  rollDownBand: "Roll-down with band",
  seatedRow: "Seated row",
  legPressBand: "Leg press with band",
  footwork: "Footwork",
  legCirclesStraps: "Leg circles in straps",
  elephant: "Elephant",
  kneeStretch: "Knee stretch",
  longStretch: "Long stretch",
  runningInPlace: "Running",
};

/** The line while one breathes in and the one while one breathes out. */
export const GUIDES: Readonly<Record<string, { in: string; out: string }>> = {
  hundred: {
    in: tLater("Pump your arms, five small beats"),
    out: tLater("Five more beats, belly in"),
  },
  rollUp: {
    in: tLater("Reach long through your arms"),
    out: tLater("Roll slowly, one vertebra at a time"),
  },
  singleLegCircles: {
    in: tLater("Start the circle across your body"),
    out: tLater("Close the circle, hips still"),
  },
  rollingLikeABall: {
    in: tLater("Roll back to your shoulders"),
    out: tLater("Roll up and balance"),
  },
  singleLegStretch: {
    in: tLater("Switch legs"),
    out: tLater("Switch again, shoulders lifted"),
  },
  doubleLegStretch: {
    in: tLater("Reach arms and legs away"),
    out: tLater("Circle your arms, hug your knees"),
  },
  spineStretch: {
    in: tLater("Sit tall"),
    out: tLater("Round forward, one vertebra at a time"),
  },
  shoulderBridge: {
    in: tLater("Stay where you are"),
    out: tLater("Lift, then lower, one vertebra at a time"),
  },
  sideKick: {
    in: tLater("Swing the leg forward"),
    out: tLater("Swing it back, trunk still"),
  },
  swimming: {
    in: tLater("Small kicks, arms and legs"),
    out: tLater("Keep kicking, eyes on the mat"),
  },
  teaser: {
    in: tLater("Reach long through your arms"),
    out: tLater("Roll up into a V, then down slowly"),
  },
  sidePlank: {
    in: tLater("Breathe wide into your ribs"),
    out: tLater("Press the mat away, hips high"),
  },
  bridgeRing: {
    in: tLater("Hips high, let the ring open"),
    out: tLater("Squeeze the ring with your knees"),
  },
  hundredRing: {
    in: tLater("Pump your arms, five small beats"),
    out: tLater("Five more beats, squeeze the ring"),
  },
  sideRingPress: {
    in: tLater("Release the ring slowly"),
    out: tLater("Press down with the top leg"),
  },
  supportedCurl: {
    in: tLater("Lean back over the ball"),
    out: tLater("Curl up, ribs down"),
  },
  bridgeBall: {
    in: tLater("Hips high, let the ball open"),
    out: tLater("Squeeze the ball with your knees"),
  },
  legLowersBall: {
    in: tLater("Lower your legs, back still"),
    out: tLater("Bring your legs back up"),
  },
  rollDownBand: {
    in: tLater("Sit tall, keep the band firm"),
    out: tLater("Roll down, then up, with the band's help"),
  },
  seatedRow: {
    in: tLater("Let your arms go forward"),
    out: tLater("Pull your elbows back"),
  },
  legPressBand: { in: tLater("Bend your knees"), out: tLater("Press your feet away") },
  footwork: {
    in: tLater("Come back with control"),
    out: tLater("Push the carriage away"),
  },
  legCirclesStraps: {
    in: tLater("Open your legs, start the circle"),
    out: tLater("Close the circle, hips still"),
  },
  elephant: {
    in: tLater("Push the carriage back with your legs"),
    out: tLater("Pull it in, belly working"),
  },
  kneeStretch: {
    in: tLater("Push your knees back"),
    out: tLater("Pull your knees in, back still"),
  },
  longStretch: {
    in: tLater("Let the carriage slide back"),
    out: tLater("Come forward, body in one line"),
  },
  runningInPlace: {
    in: tLater("Press one heel down"),
    out: tLater("Switch heels, hips still"),
  },
};

export const TOOL_NAMES: Readonly<Record<Tool, string>> = {
  mat: tLater("Mat"),
  ring: tLater("Ring"),
  ball: tLater("Small ball"),
  band: tLater("Band"),
  reformer: tLater("Reformer"),
};

export const SESSION_NAMES: Readonly<Record<string, string>> = {
  pilates_firstSteps: tLater("First steps"),
  pilates_core: tLater("Core"),
  pilates_strongCore: tLater("Strong core"),
  pilates_legsGlutes: tLater("Legs and glutes"),
  pilates_fullBody: tLater("Full body"),
  pilates_ring: tLater("Ring"),
  pilates_ball: tLater("Small ball"),
  pilates_band: tLater("Band"),
  pilates_reformerBasics: tLater("Reformer basics"),
  pilates_reformerFull: tLater("Full reformer"),
};

export const POSITION_NAMES: Readonly<Record<PilatesPosition, string>> = {
  back: tLater("On your back"),
  side: tLater("On your side"),
  front: tLater("On your front"),
  sitting: tLater("Sitting"),
  kneeling: tLater("Kneeling"),
  plank: tLater("In a plank"),
  standing: tLater("Standing"),
};

export const LEVEL_NAMES: Readonly<Record<PilatesLevel, string>> = {
  gentle: tLater("Gentle"),
  moderate: tLater("Moderate"),
  intense: tLater("Intense"),
};

/** The words of the screen of part D, which shows them with `t`. */
export const SCREEN = {
  title: tLater("Pilates"),
  need: tLater("You need"),
  howMany: tLater("How many"),
  slowReps: tLater("{count} slow reps"),
  start: tLater("Start when ready"),
  skip: tLater("Skip this exercise"),
  previous: tLater("Previous"),
  done: tLater("Session done"),
  follow: tLater("Reps follow the figure. Pause if you need more time."),
} as const;

/** An exercise's name in the app's language; none for a key not known. */
export function exerciseName(key: string): string | null {
  const name = NAMES[key];
  return name === undefined ? null : t(name);
}

/** The classic name to show under the translated one: none when it would say
 * the same again. */
export function classicName(key: string): string | null {
  const classic = CLASSIC[key];
  return classic === undefined || classic === exerciseName(key) ? null : classic;
}

/** The line that guides one breath of an exercise. */
export function guideLine(key: string, way: "in" | "out"): string | null {
  const guide = GUIDES[key];
  return guide === undefined ? null : t(guide[way]);
}

export function sessionName(key: string): string | null {
  const name = SESSION_NAMES[key];
  return name === undefined ? null : t(name);
}
