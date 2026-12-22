/**
 * The five zones of «Prevention» and the routine of each (TASK-634 part B,
 * ADR-0481; the user's choices of 2026-12-21: «Sì, queste 5» and «Sì,
 * vanno bene»). A routine is six exercises in a fixed order, named by key:
 * nine are stretches the app already has (`stretch/allExercises.ts`), the
 * ones that begin with `prev` are this section's own. Nothing here asks
 * about pain or says what a body has: it is a list.
 */
export const ZONES = ["shoulder", "knee", "lowerBack", "ankle", "hip"] as const;

export type Zone = (typeof ZONES)[number];

/** How many exercises a routine has. */
export const ROUTINE_SIZE = 6;

export const ZONE_EXERCISES: Readonly<Record<Zone, readonly string[]>> = {
  shoulder: [
    "prevShoulderOut",
    "prevShoulderIn",
    "prevPullApart",
    "prevWallSlide",
    "prevYtw",
    "shoulder",
  ],
  knee: [
    "prevWallSit",
    "bridge",
    "prevStepDown",
    "prevKneeExtension",
    "prevClamshell",
    "prevBalance",
  ],
  lowerBack: [
    "catCow",
    "prevBirdDog",
    "prevDeadBug",
    "bridge",
    "prevSidePlank",
    "child",
  ],
  ankle: [
    "calfRaises",
    "prevBalance",
    "ankleCircles",
    "prevDorsiflexion",
    "prevHeelToeWalk",
    "calf",
  ],
  hip: [
    "prevClamshell",
    "ninetyNinety",
    "hipFlexor",
    "prevBandWalk",
    "prevFireHydrant",
    "prevSingleBridge",
  ],
};

/** The keys of this section's own exercises, once each, in routine order. */
export function ownExerciseKeys(): string[] {
  const keys = new Set<string>();
  for (const zone of ZONES) {
    for (const key of ZONE_EXERCISES[zone]) {
      if (key.startsWith("prev")) {
        keys.add(key);
      }
    }
  }
  return [...keys];
}

/** Whole days from `doneAt` to `now`, by the phone's calendar; never below 0. */
export function daysSince(doneAt: number, now: number): number {
  const day = (ms: number) => {
    const date = new Date(ms);
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  };
  return Math.max(0, Math.round((day(now) - day(doneAt)) / 86_400_000));
}
