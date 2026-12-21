import { useEffect, useState } from "react";

import type { DistanceReader } from "../health/distanceReader";
import {
  heartSummary,
  readHeart,
  type HeartReader,
  type HeartSummary,
} from "../health/heartSamples";
import { type IndoorMatch, indoorWindow } from "./indoorMatch";

/**
 * What Health says of a match indoors at its end (TASK-552 part B6b): the
 * metres walked and run in its window, as the steps counted them, and its
 * heart rate. One sheet asks for both, the first time (the user's choice
 * «Accesa da subito»). Without a reader (Android, Expo Go), with the
 * permission refused or with nothing recorded, none: the match keeps its
 * time alone, and nothing is said of it (the user's choice «Sì, solo il
 * tempo»).
 */
export type IndoorReadings =
  | { kind: "reading" }
  | { kind: "done"; metres: number | null; heart: HeartSummary | null };

export function useIndoorReadings(
  indoor: IndoorMatch,
  distance: DistanceReader | null,
  heart: HeartReader | null,
): IndoorReadings {
  const window = indoorWindow(indoor);
  const startMs = window?.startMs ?? null;
  const endMs = window?.endMs ?? null;
  const none =
    startMs === null || endMs === null || (distance === null && heart === null);
  const key = `${startMs}-${endMs}`;
  // What was read, and for which window: «Keep running» and a new end ask
  // again.
  const [read, setRead] = useState<{
    key: string;
    metres: number | null;
    heart: HeartSummary | null;
  } | null>(null);
  useEffect(() => {
    if (none || startMs === null || endMs === null) {
      return;
    }
    let live = true;
    void (async () => {
      let metres: number | null = null;
      let beats: HeartSummary | null = null;
      try {
        if (distance !== null && (await distance.available())) {
          await distance.ask();
          metres = await distance.metres(startMs, endMs);
        }
      } catch {
        metres = null;
      }
      try {
        if (heart !== null && (await heart.available())) {
          beats = heartSummary(await readHeart(heart, startMs, endMs));
        }
      } catch {
        beats = null;
      }
      if (live) {
        setRead({ key, metres, heart: beats });
      }
    })();
    return () => {
      live = false;
    };
  }, [none, key, startMs, endMs, distance, heart]);
  if (none) {
    return { kind: "done", metres: null, heart: null };
  }
  return read !== null && read.key === key
    ? { kind: "done", metres: read.metres, heart: read.heart }
    : { kind: "reading" };
}
