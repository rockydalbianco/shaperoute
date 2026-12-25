/**
 * The machines of the catalog whose weight helps instead of loading: more of
 * it is easier. Nothing that reads «more is better» is said of them: no
 * leaderboard (Leaderboard.tsx, whose test compares these with the catalog's
 * exercises without a scale), no «New best» (newBest.ts), no «For reps»
 * (RepTableCard.tsx), no weight from the Coach (coach/rules.ts); «Try …»
 * under «Last time» takes weight off (exerciseHistory.ts). By the key of the
 * exercise.
 */
export const WEIGHT_HELPS: ReadonlySet<string> = new Set([
  "assisted_dip",
  "assisted_pull_up",
]);
