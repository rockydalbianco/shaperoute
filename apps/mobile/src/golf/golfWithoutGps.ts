import { Alert } from "react-native";

import { t, tLater } from "../i18n";
import { resumeRun } from "../navigation/runControl";
import type { Track } from "../navigation/trackRecorder";
import { loadRun } from "../navigation/trackStore";
import { golfBelongsToRun, type GolfUnderWay } from "./golfState";
import { loadGolfRound } from "./golfStore";

/**
 * «Stop» on a round of golf the GPS drew no line for (TASK-552 part C10).
 * A round is played outdoors and is kept with its run: it has no end
 * indoors to go to, as a match has (TASK-700, match/endWithoutGps.ts), and
 * its strokes used to leave the screen without a word. Now the player is
 * asked: go on and wait for the signal, or let the round go.
 */
export const GOLF_WITHOUT_GPS = tLater(
  "Without GPS this round can't be saved. Resume and wait for the signal, or discard it.",
);

/** Whether the recording on screen has a line to show with `round`. */
function hasLine(round: GolfUnderWay, nowMs: number, track: Track): boolean {
  if (track.fixes.length > 0) {
    // The whole recording's: a line up to the first tee counts, the round
    // is saved with it.
    return track.fixes.length > 1;
  }
  // No live track (the position refused after a reopening): the recording's
  // own fixes are in the file, unless they are of an older run.
  const fixes = loadRun()?.track.fixes ?? [];
  return (
    fixes.length > 1 &&
    golfBelongsToRun(round, fixes[0].timeMs, fixes[fixes.length - 1].timeMs, nowMs)
  );
}

/** The round that «Stop» would lose: under way, with a stroke at least, and
 * no line in its recording; null when there is nothing to ask. */
export function golfWithoutLine(nowMs: number, track: Track): GolfUnderWay | null {
  const round = loadGolfRound();
  return round !== null &&
    round.endedMs === null &&
    round.startedMs <= nowMs &&
    round.holes.some((hole) => hole.strokes > 0) &&
    !hasLine(round, nowMs, track)
    ? round
    : null;
}

/** Asks what to do with the round: at «Stop», where «Resume» makes the
 * recording go on (with the GPS on, «Stop» is there only in a pause, and a
 * pause keeps no fix), and when golf opens on a round left by another
 * recording (GolfLive.tsx), which `onResume` takes up. */
export function askGolfWithoutGps(
  onDiscard: () => void,
  onResume: () => void = resumeRun,
): void {
  // The words are one text, with no title of their own.
  Alert.alert(
    "",
    t(GOLF_WITHOUT_GPS),
    [
      { text: t("Resume"), style: "cancel", onPress: onResume },
      { text: t("Discard"), style: "destructive", onPress: onDiscard },
    ],
    { cancelable: false },
  );
}
