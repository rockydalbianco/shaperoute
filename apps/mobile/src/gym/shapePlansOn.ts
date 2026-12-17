/**
 * The switch of the plans with shapes (TASK-600, ADR-0466): on since part D,
 * once the API that keeps a plan's `shapes` was on the server (part A, step
 * 49) and the user had tried it. Off, the guide is as it was: no «A shape
 * every run», no shape in «My plans», no shape in the card of today, and the
 * safety note of the first opening does not show.
 */
export const SHAPE_PLANS_ON = true;
