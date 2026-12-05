import { File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";

import { type Course, COURSES, courseByKey, dayOfRoutine, daysOf } from "./courses";

/**
 * How far each yoga course has gone (TASK-531 part C, ADR-0426), by the
 * rules the user approved on 2026-12-02: one day at a time, the next one
 * opening when the one before is done; a missed day resets nothing (no date
 * counts); a finished course can be done again.
 *
 * Kept on this phone only, in a file as the choices of stretching are
 * (`stretch/stretchChoices.ts`): the server keeps the routine of each day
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

/** What a kept file holds, anything else left out: a course no longer in
 * the app, or more days than the course has. */
export function progressFrom(data: unknown): Kept {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return {};
  }
  const out: Record<string, CourseProgress> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const course = courseByKey(key);
    if (course === undefined || typeof value !== "object" || value === null) {
      continue;
    }
    const { done, rounds, at } = value as Record<string, unknown>;
    if (whole(done) && done <= daysOf(course) && whole(rounds) && whole(at)) {
      out[key] = { done, rounds, at };
    }
  }
  return out;
}

function load(): Kept {
  try {
    const file = new File(Paths.document, PROGRESS_FILE);
    if (!file.exists) {
      return {};
    }
    return progressFrom(JSON.parse(file.textSync()));
  } catch {
    return {};
  }
}

let current: Kept | null = null;
const listeners = new Set<() => void>();

function kept(): Kept {
  if (current === null) {
    current = load();
  }
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function keep(next: Kept): void {
  try {
    const file = new File(Paths.document, PROGRESS_FILE);
    file.create({ overwrite: true });
    file.write(JSON.stringify(next));
  } catch {
    // It still holds while the app is open.
  }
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
}
