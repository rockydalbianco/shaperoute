import type { LiveStats } from "@shaperoute/shared-types";
import { useEffect, useRef } from "react";

import type { LiveRecording } from "./liveRecording";
import { finishLiveShare, observeLiveNumbers } from "./liveShareStore";

/**
 * A recording screen without a track tells the live link what it knows
 * (TASK-424 part B2): a swim in a pool, a workout at the gym. `numbers`
 * gives them at a time, so the clock needs no new value each second: it is
 * read at each update; a new `numbers` (a pause, a set) or `paused` goes at
 * once. When the screen goes (the activity ended, saved or not), the
 * activity is over. As useLiveShareFeed for the track; nothing is sent
 * without a link, and the link starts only from its button.
 *
 * `goesOn`, asked as the screen goes, says the activity is still under way
 * (TASK-633: a workout at the gym made small, its bar in place of its
 * screen): then the link is left as it is. `of` says which recording this is:
 * a workout made small says its numbers, and its end, under a run with a live
 * of its own.
 */
export function useLiveShareNumbers(
  of: Exclude<LiveRecording, "track">,
  numbers: (atMs: number) => LiveStats,
  paused: boolean,
  goesOn?: () => boolean,
): void {
  useEffect(() => {
    observeLiveNumbers(numbers, paused, of);
  }, [numbers, paused, of]);
  // The screen of the recording goes when the activity ends.
  const asked = useRef(goesOn);
  useEffect(() => {
    asked.current = goesOn;
  }, [goesOn]);
  useEffect(
    () => () => {
      if (asked.current?.() !== true) {
        finishLiveShare(of);
      }
    },
    [of],
  );
}
