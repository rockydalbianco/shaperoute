import type { Anchoring } from "./anchoring";

/**
 * The magnet of a drawing anchored to the roads (TASK-347 part E1,
 * ADR-0300): how tightly the roads are held to the lines drawn. Three
 * positions, not a slider (the user's choice, 2026-12-04): «Faithful» keeps
 * the route closest to the drawing, «Roads» is the wide band of before, the
 * one a drawing starts with.
 */
export type Magnet = "faithful" | "normal" | "roads";

export const MAGNETS: readonly Magnet[] = ["faithful", "normal", "roads"];

/** What a drawing starts with: the tracing of before part E1. */
export const DEFAULT_MAGNET: Magnet = "roads";

/** The `fit` the engine takes for each position, 0 (tight) to 1 (wide).
 * «Roads» sends none: the engine's default, 1, so a request is the same as
 * before part E1 and an answer kept then is still good. */
const FIT: Record<Magnet, number | undefined> = {
  faithful: 0.3,
  normal: 0.6,
  roads: undefined,
};

/** The `fit` of `magnet`, for a stroke and for «Draw route» anchored; none
 * for «Roads». */
export function fitOf(magnet: Magnet): number | undefined {
  return FIT[magnet];
}

/** The magnet on the panel: where it is, and the position chosen. */
export type MagnetChoice = {
  magnet: Magnet;
  setMagnet: (magnet: Magnet) => void;
};

/** What the panel of «Draw on the map» shows of the anchoring: with
 * `magnet` when the figure is asked anchored, so the switch is there. */
export type AnchoringWithMagnet = Anchoring & { magnet?: MagnetChoice };
