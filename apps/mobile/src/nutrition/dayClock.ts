import { addDays, type LocalDay, localDayOf, startOf } from "./localDay";

/**
 * The longest a page goes without looking at the clock. Midnight is known,
 * but a phone that lands in another time zone with the page open gets
 * another one: then the day is late by this much at most.
 */
export const LOOK_EVERY_MS = 15 * 60 * 1000;

/** The shortest: a timer that rings a moment early must not ring again at
 * once, over and over. */
const LOOK_AFTER_MS = 1000;

/** How long from `now` to the next look at the clock: to midnight, counted
 * on the calendar, so a day of 23 or 25 hours ends when the phone says. */
export function nextLookIn(now: Date): number {
  const midnight = startOf(addDays(localDayOf(now), 1));
  const left = midnight === null ? LOOK_EVERY_MS : midnight.getTime() - now.getTime();
  return Math.min(LOOK_EVERY_MS, Math.max(LOOK_AFTER_MS, left));
}

/**
 * Tells `onDay` the phone's day now, and again at every look, until what it
 * gives back is called (TASK-678). It needs no page and no phone: the proof
 * with the clocks that change runs it in a Node of its own.
 */
export function watchDay(onDay: (day: LocalDay) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  function look() {
    const now = new Date();
    onDay(localDayOf(now));
    timer = setTimeout(look, nextLookIn(now));
  }
  look();
  return () => clearTimeout(timer);
}
