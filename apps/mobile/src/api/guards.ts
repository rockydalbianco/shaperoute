/**
 * The guards every server answer is checked with (TASK-575 C1, ADR-0452).
 *
 * One place decides what counts as an object and as a number, so a fix
 * lands everywhere. An array is never an object here: a guard that reads
 * fields never takes a list as a valid answer.
 */

/** A plain object: not `null`, never an array. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isString(value: unknown): value is string {
  return typeof value === "string";
}

/** A number that is not `NaN` and not infinite. */
export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** A finite number, 0 or more. */
export function isNonNegativeNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

/** `guard`, or `null`. */
export function isNullable<T>(
  guard: (value: unknown) => value is T,
): (value: unknown) => value is T | null {
  return (value: unknown): value is T | null => value === null || guard(value);
}

/** An array whose every item passes `guard`. */
export function isArrayOf<T>(
  guard: (value: unknown) => value is T,
): (value: unknown) => value is T[] {
  return (value: unknown): value is T[] =>
    Array.isArray(value) && value.every((item) => guard(item));
}
