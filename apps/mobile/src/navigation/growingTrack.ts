import type { Pause, Track, TrackFix } from "./trackRecorder";

/**
 * A walk along a run's fixes that goes on from where it stopped (TASK-504):
 * during a run each fix makes a new track with the same fixes and one more
 * at the end (`addFix` copies the list, never the fixes), and the numbers
 * that read every fix (the metres climbed, the time of each kilometre) need
 * only the new ones. Pure for whoever calls it: the same answer as a walk
 * from the first fix, which is what happens whenever the track is not the
 * one walked last with fixes added at its end.
 */

/** Where a walk stopped: after `count` fixes, the last of them `last`,
 * with the pauses it was walked with. */
type Mark = {
  count: number;
  last: TrackFix;
  pauses: Pause[] | undefined;
  state: unknown;
};

/** The walks of each run, by its first fix: the same object for the whole
 * run, a new one for another run. Forgotten with the run. */
const marks = new WeakMap<TrackFix, Map<string, Mark>>();

/**
 * The state of the walk `key` over all of `track`'s fixes: `start` makes
 * the state of no fix, `step` adds fix `index` to it. When `track` is the
 * track this walk saw last with fixes added at its end, and the same
 * pauses (a pause changes the time of every step after it), only the new
 * fixes are stepped; otherwise all of them, from a new state.
 *
 * The state is kept to go on from: read what is needed from it at once and
 * never change it, nor keep it.
 */
export function walkFixes<S>(
  track: Track,
  key: string,
  start: () => S,
  step: (state: S, index: number) => void,
): S {
  const { fixes } = track;
  const first = fixes[0];
  if (first === undefined) {
    return start();
  }
  let ofRun = marks.get(first);
  const mark = ofRun?.get(key);
  // The fix it stopped at is still where it was: nothing before it went in
  // or out, so the fixes up to it are the ones it walked.
  const goesOn =
    mark !== undefined &&
    mark.pauses === track.pauses &&
    mark.count <= fixes.length &&
    fixes[mark.count - 1] === mark.last;
  const state = goesOn ? (mark.state as S) : start();
  for (let index = goesOn ? mark.count : 0; index < fixes.length; index += 1) {
    step(state, index);
  }
  if (ofRun === undefined) {
    ofRun = new Map();
    marks.set(first, ofRun);
  }
  ofRun.set(key, {
    count: fixes.length,
    last: fixes[fixes.length - 1],
    pauses: track.pauses,
    state,
  });
  return state;
}
