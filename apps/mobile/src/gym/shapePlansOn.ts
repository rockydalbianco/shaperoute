/**
 * The switch of the plans with shapes (TASK-600, ADR-0466): off until the
 * API that keeps a plan's `shapes` is on the server (part A) and the user
 * has tried it; an API older than it refuses the field. Off, the guide is as
 * it was: no «A shape every run», no shape in «My plans».
 */
export const SHAPE_PLANS_ON = false;
