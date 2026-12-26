/**
 * The machines of the catalog whose weight helps instead of loading: more of
 * it is easier. Where «more is better» would read backwards they differ: no
 * leaderboard (Leaderboard.tsx, whose test compares these with the catalog's
 * exercises without a scale), no «New best» (newBest.ts), no «For reps»
 * (RepTableCard.tsx), no weight from the Coach (coach/rules.ts), not lifted
 * in «vs last» (versusLast.ts); «Try …» under «Last time» takes weight off
 * (exerciseHistory.ts). Not yet: «PR» and the records of «History», and a
 * plan that grows by kilograms (program.ts). By the key of the exercise.
 */
export const WEIGHT_HELPS: ReadonlySet<string> = new Set([
  "assisted_dip",
  "assisted_pull_up",
]);
