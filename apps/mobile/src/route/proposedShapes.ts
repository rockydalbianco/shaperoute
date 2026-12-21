import { type Shape, SHAPES } from "@shaperoute/shared-types";

/**
 * The shapes of the catalogue the app no longer proposes (TASK-551,
 * ADR-0434, the user's choice of 2026-12-03): on real roads they rarely
 * read. The engine and the contract still have them, so a drawing made
 * with one opens, shows it as chosen and can be drawn again. To propose
 * one again, take its name out of this list (and out of the server's,
 * `recommended.py`).
 */
export const HIDDEN_SHAPES: readonly Shape[] = ["fox_head", "medal", "bell"];

/** True for a shape the app does not propose. */
export function isHiddenShape(shape: Shape): boolean {
  return HIDDEN_SHAPES.includes(shape);
}

/** The shapes the app proposes, in the catalogue's order. */
export const PROPOSED_SHAPES: readonly Shape[] = SHAPES.filter(
  (shape) => !isHiddenShape(shape),
);

/**
 * The shapes to show when `chosen` is the one in use: `shapes` (the
 * proposed ones unless a sport says its own), and after them `chosen`
 * itself when it is a hidden one they lack, so that the shape of an old
 * drawing is still in sight and still marked as chosen.
 */
export function proposedWith(
  chosen: Shape | null,
  shapes: readonly Shape[] = PROPOSED_SHAPES,
): readonly Shape[] {
  return chosen !== null && isHiddenShape(chosen) && !shapes.includes(chosen)
    ? [...shapes, chosen]
    : shapes;
}
