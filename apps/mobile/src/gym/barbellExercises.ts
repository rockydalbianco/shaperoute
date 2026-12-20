/**
 * The exercises done with an Olympic barbell, which show the plates per
 * side under the weight (TASK-623, the user's choice D3 of 2026-12-18).
 * Left out: the Smith machine and the T-bar, whose bars differ, and the
 * moves often done with dumbbells or another bar (shrugs, upright rows,
 * lunges, skull crushers).
 */
export const BARBELL_EXERCISES: ReadonlySet<string> = new Set([
  "bench_press",
  "incline_bench_press",
  "decline_bench_press",
  "close_grip_bench_press",
  "back_squat",
  "front_squat",
  "deadlift",
  "romanian_deadlift",
  "barbell_row",
  "overhead_press",
  "hip_thrust",
  "barbell_curl",
  "power_clean",
  "snatch",
]);

/** Whether `exercise` (a catalog key) is done with the barbell. */
export function isBarbell(exercise: string): boolean {
  return BARBELL_EXERCISES.has(exercise);
}
