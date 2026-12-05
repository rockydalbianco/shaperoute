import {
  STRETCH_ROUTINE_EXERCISE_PATTERN,
  STRETCH_ROUTINE_ITEMS_MAX,
  STRETCH_ROUTINE_NAME_MAX,
  STRETCH_ROUTINE_SECONDS,
  type StretchRoutine,
  type StretchRoutineItem,
  type StretchRoutinePosted,
  type StretchRoutineRequest,
  type StretchRoutines,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * The stretching routines of an account (TASK-466 part E, ADR-0378,
 * docs/API.md «Stretching routines»): one's own, kept with the key the
 * phone chose. The bodies are packages/shared-types/fixtures/
 * stretch-routines.json. An API older than part EA answers 404: the
 * routines stay on the phone and go up later.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

export function isStretchRoutineItem(body: unknown): body is StretchRoutineItem {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const { exercise, seconds } = body as Record<string, unknown>;
  return (
    typeof exercise === "string" &&
    STRETCH_ROUTINE_EXERCISE_PATTERN.test(exercise) &&
    typeof seconds === "number" &&
    (STRETCH_ROUTINE_SECONDS as readonly number[]).includes(seconds)
  );
}

/** A routine's name and exercises: what a post shows too. */
export function isStretchRoutinePosted(body: unknown): body is StretchRoutinePosted {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const { name, items } = body as Record<string, unknown>;
  return (
    typeof name === "string" &&
    name.length >= 1 &&
    name.length <= STRETCH_ROUTINE_NAME_MAX &&
    Array.isArray(items) &&
    items.length >= 1 &&
    items.length <= STRETCH_ROUTINE_ITEMS_MAX &&
    items.every(isStretchRoutineItem)
  );
}

export function isStretchRoutine(body: unknown): body is StretchRoutine {
  if (!isStretchRoutinePosted(body)) {
    return false;
  }
  const { key, position, updated_at } = body as unknown as Record<string, unknown>;
  return (
    typeof key === "string" &&
    typeof position === "number" &&
    typeof updated_at === "string" &&
    !Number.isNaN(new Date(updated_at).getTime())
  );
}

export function isStretchRoutines(body: unknown): body is StretchRoutines {
  return (
    typeof body === "object" &&
    body !== null &&
    Array.isArray((body as Record<string, unknown>).routines) &&
    ((body as Record<string, unknown>).routines as unknown[]).every(isStretchRoutine)
  );
}

/** GET /me/stretch-routines. */
export function fetchStretchRoutines(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<StretchRoutines>> {
  return ask(
    baseUrl,
    "/me/stretch-routines",
    { method: "GET", token },
    isStretchRoutines,
    options,
  );
}

/** PUT /me/stretch-routines/{key}: the routine as kept, which an older
 * change does not replace; 422 for one more than 20. */
export function saveStretchRoutine(
  baseUrl: string,
  token: string,
  key: string,
  routine: StretchRoutineRequest,
  options: Options = {},
): Promise<AccountOutcome<StretchRoutine>> {
  return ask(
    baseUrl,
    `/me/stretch-routines/${encodeURIComponent(key)}`,
    { method: "PUT", token, body: routine },
    isStretchRoutine,
    options,
  );
}

/** DELETE /me/stretch-routines/{key}: 204, also for one that is not there. */
export function dropStretchRoutine(
  baseUrl: string,
  token: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    `/me/stretch-routines/${encodeURIComponent(key)}`,
    { method: "DELETE", token },
    (body: unknown, status: number): body is null => status === 204 && body === null,
    options,
  );
}
