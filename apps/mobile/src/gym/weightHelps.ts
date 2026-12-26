/**
 * The machines of the catalog whose weight helps instead of loading: more of
 * it is easier (TASK-721). By the key of the exercise. Where «more is
 * better» would read backwards they differ:
 * - no leaderboard (Leaderboard.tsx, whose test compares these with the
 *   catalog's exercises without a scale), no «New best» (newBest.ts), no
 *   «For reps» (RepTableCard.tsx), no weight from the Coach (coach/rules.ts);
 * - their help is not among the kilograms lifted (GymEndSummary.tsx,
 *   GymFeedSummary.tsx), and the best set has the least of it;
 * - «Try …» under «Last time» (exerciseHistory.ts) and a plan that grows
 *   (program.ts) take some off;
 * - «History» has their workouts alone (ExerciseHistoryPage.tsx).
 */
export const WEIGHT_HELPS: ReadonlySet<string> = new Set([
  "assisted_dip",
  "assisted_pull_up",
]);

/** Whether the weight of the exercise with this key helps. */
export function weightHelps(exercise: string | undefined): boolean {
  return exercise !== undefined && WEIGHT_HELPS.has(exercise);
}
