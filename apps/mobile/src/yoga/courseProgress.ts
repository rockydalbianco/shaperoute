import { useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { ownedKept } from "../storage/ownedKept";
import { type Course, COURSES, courseByKey, dayOfRoutine, daysOf } from "./courses";

/**
 * How far each yoga course has gone (TASK-531 part C, ADR-0426), by the
 * rules the user approved on 2026-12-02: one day at a time, the next one
 * opening when the one before is done; a missed day resets nothing (no date
 * counts); a finished course can be done again.
 *
 * Kept on this phone only, in a file of the account signed in (TASK-566,
 * the user's choice «Sì, per account»: another account on the same phone
 * starts its courses at day one): the server keeps the routine of each day
 * done, but lists no sessions by routine. A new phone starts a course at day
 * one. The four courses shown on the stretching home too have one progress,
 * whichever mode their days are done in.
 */

export const PROGRESS_FILE = "yoga-courses.json";

export type CourseProgress = {
  /** The days done in this round, in a row from the first. */
  done: number;
  /** How many times the course was finished. */
  rounds: number;
  /** When it last moved, in milliseconds: «Today» shows the course moved
   * last. */
  at: number;
};

type Kept = Readonly<Record<string, CourseProgress>>;

const NONE: CourseProgress = { done: 0, rounds: 0, at: 0 };

const whole = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const isEntries = (data: unknown): data is Record<string, unknown> =>
  typeof data === "object" && data !== null && !Array.isArray(data);

/** What a kept file holds of the courses in the app, anything that does
 * not read left out. More days than a course has now (an update made it
 * shorter) read as the course finished (TASK-566). */
export function progressFrom(data: unknown): Kept {
  if (!isEntries(data)) {
    return {};
  }
  const out: Record<string, CourseProgress> = {};
  for (const [key, value] of Object.entries(data)) {
    const course = courseByKey(key);
    if (course === undefined || typeof value !== "object" || value === null) {
      continue;
    }
    const { done, rounds, at } = value as Record<string, unknown>;
    if (whole(done) && whole(rounds) && whole(at)) {
      out[key] = { done: Math.min(done, daysOf(course)), rounds, at };
    }
  }
  return out;
}

/** What a kept file holds of courses the app does not have (TASK-566):
 * written back as it was at every save, so that a course renamed or taken
 * away by an update, and back in a later one, finds its progress again. */
export function othersFrom(data: unknown): Record<string, unknown> {
  if (!isEntries(data)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(data).filter(([key]) => courseByKey(key) === undefined),
  );
}

/** Written through a copy beside it (TASK-566): a write cut short leaves
 * the progress of before. */
const progressFile = ownedKept(PROGRESS_FILE);

/** The courses of the file the app does not have, as read last. */
let others: Record<string, unknown> = {};

function load(): Kept {
  const data = progressFile.load();
  others = othersFrom(data);
  return progressFrom(data);
}

let current: Kept | null = null;
const listeners = new Set<() => void>();

function kept(): Kept {
  if (current === null) {
    current = load();
  }
  return current;
}

// Another account signed in, or none (TASK-566): its own progress, read
// again at the next look.
onOwnerChange(() => {
  current = null;
  others = {};
  for (const listener of listeners) {
    listener();
  }
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function keep(next: Kept): void {
  // Refused, it still holds while the app is open.
  progressFile.save({ ...others, ...next });
  current = next;
  for (const listener of listeners) {
    listener();
  }
}

/** A course's progress; nothing done for one never begun. */
export function progressOf(course: Course, progress: Kept = kept()): CourseProgress {
  return progress[course.key] ?? NONE;
}

/** Whether every day of a course is done. */
export function finished(course: Course, progress: CourseProgress): boolean {
  return progress.done >= daysOf(course);
}

/** The day open now: the one after the last done; none once finished. */
export function openDay(course: Course, progress: CourseProgress): number | null {
  return finished(course, progress) ? null : progress.done + 1;
}

/**
 * A session has ended with a pose held to its end: if it was the open day of
 * a course, that day is done. Any other routine, a day done before, or a
 * day not open yet changes nothing.
 */
export function noteCourseDay(routine: string, now: number = Date.now()): void {
  const found = dayOfRoutine(routine);
  if (found === null) {
    return;
  }
  const { course, day } = found;
  const was = progressOf(course);
  if (openDay(course, was) !== day) {
    return;
  }
  const rounds = day === daysOf(course) ? was.rounds + 1 : was.rounds;
  keep({ ...kept(), [course.key]: { done: day, rounds, at: now } });
}

/** «Start again»: a finished course back to its first day. */
export function startAgain(course: Course, now: number = Date.now()): void {
  const was = progressOf(course);
  if (!finished(course, was)) {
    return;
  }
  keep({ ...kept(), [course.key]: { done: 0, rounds: was.rounds, at: now } });
}

/** The courses begun and not finished, the one moved last first. */
export function coursesInProgress(progress: Kept = kept()): Course[] {
  return COURSES.filter((course) => {
    const of = progressOf(course, progress);
    return of.done > 0 && !finished(course, of);
  }).sort((a, b) => progressOf(b, progress).at - progressOf(a, progress).at);
}

/** The progress kept, following each change. */
export function useCourseProgress(): Kept {
  return useSyncExternalStore(subscribe, kept, kept);
}

/** Forgets what was read from the phone: for the tests. */
export function resetCourseProgressForTests(): void {
  current = null;
  others = {};
}
