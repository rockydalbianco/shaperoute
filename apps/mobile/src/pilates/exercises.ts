/**
 * The 27 pilates exercises the user approved on 2026-12-23 (TASK-676,
 * ADR-0492): with what and in which position each is done, how many
 * repetitions, how long one takes and when one breathes in it. The names and
 * the lines that guide are in `texts.ts`. A repetition is one cycle of the
 * moving figure, whose time it is.
 *
 * Paces, repetitions and breaths are the agent's: a pilates teacher checks
 * them before the switch-on (part E).
 *
 * A key is never changed: letters, digits and underscores, forty at most.
 */

export const TOOLS = ["mat", "ring", "ball", "band", "reformer"] as const;
export type Tool = (typeof TOOLS)[number];

export type PilatesPosition =
  "back" | "side" | "front" | "sitting" | "kneeling" | "plank" | "standing";

/** One breath of a repetition: from its moment, 0 to 1, to the next one's. */
export type Breath = { from: number; way: "in" | "out" };

export type PilatesExercise = {
  key: string;
  tool: Tool;
  position: PilatesPosition;
  /** 2 when it is done on one side, then on the other. */
  sides: 1 | 2;
  /** One repetition, slow, in milliseconds. */
  repMs: number;
  /** The fewest and the most of a round, on each side. */
  reps: { min: number; max: number };
  breaths: readonly Breath[];
};

const TWO_BREATHS: readonly Breath[] = [
  { from: 0, way: "in" },
  { from: 0.5, way: "out" },
];

export const PILATES_EXERCISES: readonly PilatesExercise[] = [
  {
    key: "hundred",
    tool: "mat",
    position: "back",
    sides: 1,
    repMs: 10000,
    reps: { min: 5, max: 10 },
    breaths: TWO_BREATHS,
  },
  {
    key: "rollUp",
    tool: "mat",
    position: "back",
    sides: 1,
    repMs: 10000,
    reps: { min: 4, max: 8 },
    breaths: [
      { from: 0, way: "in" },
      { from: 0.14, way: "out" },
      { from: 0.54, way: "in" },
      { from: 0.6, way: "out" },
    ],
  },
  {
    key: "singleLegCircles",
    tool: "mat",
    position: "back",
    sides: 2,
    repMs: 5000,
    reps: { min: 5, max: 8 },
    breaths: TWO_BREATHS,
  },
  {
    key: "rollingLikeABall",
    tool: "mat",
    position: "sitting",
    sides: 1,
    repMs: 5000,
    reps: { min: 6, max: 10 },
    breaths: TWO_BREATHS,
  },
  {
    key: "singleLegStretch",
    tool: "mat",
    position: "back",
    sides: 1,
    repMs: 5000,
    reps: { min: 6, max: 12 },
    breaths: TWO_BREATHS,
  },
  {
    key: "doubleLegStretch",
    tool: "mat",
    position: "back",
    sides: 1,
    repMs: 7000,
    reps: { min: 6, max: 10 },
    breaths: [
      { from: 0, way: "in" },
      { from: 0.45, way: "out" },
    ],
  },
  {
    key: "spineStretch",
    tool: "mat",
    position: "sitting",
    sides: 1,
    repMs: 8000,
    reps: { min: 4, max: 10 },
    breaths: [
      { from: 0, way: "out" },
      { from: 0.5, way: "in" },
    ],
  },
  {
    key: "shoulderBridge",
    tool: "mat",
    position: "back",
    sides: 1,
    repMs: 10000,
    reps: { min: 4, max: 8 },
    breaths: [
      { from: 0, way: "out" },
      { from: 0.35, way: "in" },
      { from: 0.5, way: "out" },
      { from: 0.85, way: "in" },
    ],
  },
  {
    key: "sideKick",
    tool: "mat",
    position: "side",
    sides: 2,
    repMs: 5000,
    reps: { min: 6, max: 10 },
    breaths: [
      { from: 0, way: "in" },
      { from: 0.55, way: "out" },
    ],
  },
  {
    key: "swimming",
    tool: "mat",
    position: "front",
    sides: 1,
    repMs: 6000,
    reps: { min: 5, max: 10 },
    breaths: TWO_BREATHS,
  },
  {
    key: "teaser",
    tool: "mat",
    position: "back",
    sides: 1,
    repMs: 10000,
    reps: { min: 3, max: 5 },
    breaths: [
      { from: 0, way: "in" },
      { from: 0.14, way: "out" },
    ],
  },
  {
    key: "sidePlank",
    tool: "mat",
    position: "plank",
    sides: 2,
    repMs: 8000,
    reps: { min: 3, max: 5 },
    breaths: TWO_BREATHS,
  },
  {
    key: "bridgeRing",
    tool: "ring",
    position: "back",
    sides: 1,
    repMs: 5000,
    reps: { min: 8, max: 12 },
    breaths: TWO_BREATHS,
  },
  {
    key: "hundredRing",
    tool: "ring",
    position: "back",
    sides: 1,
    repMs: 10000,
    reps: { min: 5, max: 10 },
    breaths: TWO_BREATHS,
  },
  {
    key: "sideRingPress",
    tool: "ring",
    position: "side",
    sides: 2,
    repMs: 5000,
    reps: { min: 6, max: 10 },
    breaths: TWO_BREATHS,
  },
  {
    key: "supportedCurl",
    tool: "ball",
    position: "back",
    sides: 1,
    repMs: 6000,
    reps: { min: 6, max: 10 },
    breaths: TWO_BREATHS,
  },
  {
    key: "bridgeBall",
    tool: "ball",
    position: "back",
    sides: 1,
    repMs: 5000,
    reps: { min: 8, max: 12 },
    breaths: TWO_BREATHS,
  },
  {
    key: "legLowersBall",
    tool: "ball",
    position: "back",
    sides: 1,
    repMs: 7000,
    reps: { min: 6, max: 10 },
    breaths: TWO_BREATHS,
  },
  {
    key: "rollDownBand",
    tool: "band",
    position: "sitting",
    sides: 1,
    repMs: 10000,
    reps: { min: 4, max: 8 },
    breaths: [
      { from: 0, way: "in" },
      { from: 0.14, way: "out" },
    ],
  },
  {
    key: "seatedRow",
    tool: "band",
    position: "sitting",
    sides: 1,
    repMs: 5000,
    reps: { min: 8, max: 12 },
    breaths: TWO_BREATHS,
  },
  {
    key: "legPressBand",
    tool: "band",
    position: "back",
    sides: 1,
    repMs: 5000,
    reps: { min: 8, max: 12 },
    breaths: TWO_BREATHS,
  },
  {
    key: "footwork",
    tool: "reformer",
    position: "back",
    sides: 1,
    repMs: 6000,
    reps: { min: 8, max: 24 },
    breaths: [
      { from: 0, way: "out" },
      { from: 0.52, way: "in" },
    ],
  },
  {
    key: "legCirclesStraps",
    tool: "reformer",
    position: "back",
    sides: 1,
    repMs: 6000,
    reps: { min: 6, max: 12 },
    breaths: TWO_BREATHS,
  },
  {
    key: "elephant",
    tool: "reformer",
    position: "standing",
    sides: 1,
    repMs: 6000,
    reps: { min: 6, max: 14 },
    breaths: TWO_BREATHS,
  },
  {
    key: "kneeStretch",
    tool: "reformer",
    position: "kneeling",
    sides: 1,
    repMs: 5000,
    reps: { min: 8, max: 16 },
    breaths: TWO_BREATHS,
  },
  {
    key: "longStretch",
    tool: "reformer",
    position: "plank",
    sides: 1,
    repMs: 6000,
    reps: { min: 4, max: 8 },
    breaths: TWO_BREATHS,
  },
  {
    key: "runningInPlace",
    tool: "reformer",
    position: "back",
    sides: 1,
    repMs: 4000,
    reps: { min: 10, max: 25 },
    breaths: TWO_BREATHS,
  },
];

const BY_KEY: ReadonlyMap<string, PilatesExercise> = new Map(
  PILATES_EXERCISES.map((exercise) => [exercise.key, exercise]),
);

export function exerciseByKey(key: string): PilatesExercise | undefined {
  return BY_KEY.get(key);
}

/** The exercises that can be done with `owned`: those on the mat always. */
export function exercisesWith(owned: readonly Tool[]): PilatesExercise[] {
  return PILATES_EXERCISES.filter(({ tool }) => tool === "mat" || owned.includes(tool));
}

/** What one breathes at the moment `t`, 0 to 1, of a repetition. */
export function breathAt(exercise: PilatesExercise, t: number): Breath["way"] {
  let way = exercise.breaths[0].way;
  for (const breath of exercise.breaths) {
    if (breath.from <= t) {
      way = breath.way;
    }
  }
  return way;
}
