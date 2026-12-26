let last = 0;

/**
 * The React key of an end of a run: a new one for each (TASK-702 part A2).
 * «Open» on a workout of the watch can put its end in place of another that
 * is still mounted, and without a key React keeps the form of that one: the
 * workout would be saved with its sport, its title and its photos.
 * The card and the form of an end sit side by side: each puts a word of its
 * own before the number.
 */
export function nextEndKey(): number {
  last += 1;
  return last;
}
