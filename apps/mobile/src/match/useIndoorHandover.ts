import { useEffect, useRef } from "react";

import { useIndoorMatch } from "./useIndoorMatch";

/**
 * Tells `onStart` once when a match indoors begins while the app is open
 * (TASK-552 part B6b): «Done» on the sheet with «Indoors» on, over the
 * recording of a match just started. The app then lets that recording go:
 * the match goes on without the GPS, over the app (IndoorMatchHost). A
 * match found under way when the app opens is not a start: nothing is let
 * go then.
 */
export function useIndoorHandover(onStart: () => void): void {
  const { indoor } = useIndoorMatch();
  const key = indoor?.match.endedMs === null ? indoor.key : null;
  const seen = useRef<string | null | undefined>(undefined);
  const latest = useRef(onStart);
  useEffect(() => {
    latest.current = onStart;
  });
  useEffect(() => {
    const before = seen.current;
    seen.current = key;
    // The first look is what the app opened with, not a start.
    if (before !== undefined && key !== null && key !== before) {
      latest.current();
    }
  }, [key]);
}
