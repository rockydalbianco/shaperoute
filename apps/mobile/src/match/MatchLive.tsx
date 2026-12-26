import type { MatchEventKind, MatchSport } from "@shaperoute/shared-types";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../i18n";
import type { Track } from "../navigation/trackRecorder";
import { matchOfRecording } from "./matchWaiting";
import { freshStart, runSpan, useFirstFixKept } from "./runSpan";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { startIndoorMatch } from "./useIndoorMatch";
import { rememberNames } from "./matchNames";
import { MatchStart } from "./MatchStart";
import {
  belongsToRun,
  canAdd,
  countOf,
  EVENT_KINDS,
  type MatchPhase,
  type MatchSetup,
  type MatchUnderWay,
  minuteOf,
  newMatch,
  phaseOf,
  resumeMatch,
  tap,
  undoLast,
  whistle,
  withSetup,
} from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { useWatchFootball } from "../watch/useWatchLiveMatch";

/**
 * A football or five-a-side match as it goes (TASK-552 part B3, ADR-0436,
 * part 0 choices 4 and 5), over the numbers of the recording: first the
 * sheet before the whistle, then the halves and four big buttons, each tap
 * with its minute, the last one taken back with «Undo». Kept in a file at
 * each change (matchStore.ts): an app closed in the middle finds it again.
 */

export const EVENT_LABELS: Record<MatchEventKind, string> = {
  goal: tLater("Goal"),
  assist: tLater("Assist"),
  yellow: tLater("Yellow card"),
  red: tLater("Red card"),
};

export const EVENT_SIGNS: Record<MatchEventKind, string> = {
  goal: "⚽",
  assist: "🤝",
  yellow: "🟨",
  red: "🟥",
};

export const HALF_LABELS = {
  first: tLater("1st half"),
  break: tLater("Half-time"),
  second: tLater("2nd half"),
} as const;

/** What the whistle button does in each phase; none in the second half:
 * the recording's stop ends it. */
export const WHISTLE: Partial<Record<MatchPhase, string>> = {
  before: HALF_LABELS.first,
  first: HALF_LABELS.break,
  break: HALF_LABELS.second,
};

/** The match of this recording, kept at each change: the one in the file
 * that is this recording's, else a new one. `atEnd` (the end card) shows it
 * as it was left: only the live screen opens it again. */
export function useMatchUnderWay(
  sport: MatchSport,
  track: Track,
  now: () => number = Date.now,
  atEnd = false,
): [MatchUnderWay, (change: (match: MatchUnderWay) => MatchUnderWay) => void] {
  const [match, setMatch] = useState<MatchUnderWay>(() => {
    const [first, last] = runSpan(track, now());
    const kept = matchOfRecording(
      loadMatch,
      track,
      (one) => one.sport === sport && belongsToRun(one, first, last, now()),
    );
    if (kept !== null) {
      // Back from the end with «Keep running»: it goes on, the half the
      // end closed with it (part B7).
      const resumed = atEnd ? kept : resumeMatch(kept);
      saveMatch(resumed);
      return resumed;
    }
    const fresh = newMatch(sport, freshStart(track, now()));
    saveMatch(fresh);
    return fresh;
  });
  const update = useCallback((change: (match: MatchUnderWay) => MatchUnderWay) => {
    setMatch((before) => {
      const next = change(before);
      if (next !== before) {
        saveMatch(next);
      }
      return next;
    });
  }, []);
  useFirstFixKept(track, match, update);
  return [match, update];
}

/** «Done» on the sheet before the whistle: the match begins, here or
 * indoors. */
export function matchDone(
  match: MatchUnderWay,
  update: (change: (match: MatchUnderWay) => MatchUnderWay) => void,
  now: () => number,
): (setup: MatchSetup, indoors: boolean) => void {
  return (setup, indoors) => {
    rememberNames(setup.team, setup.opponent);
    if (indoors) {
      // Indoors (part B6b): the match goes on without the GPS, over the app
      // (IndoorMatchHost); the recording just started is let go (App.tsx,
      // useIndoorHandover) and so is this file's match.
      saveMatch(null);
      startIndoorMatch(match.sport, setup, match.startedMs, now());
      return;
    }
    update((before) => withSetup(before, setup));
  };
}

type Props = {
  sport: MatchSport;
  track: Track;
  now?: () => number;
};

export function MatchLive({ sport, track, now = Date.now }: Props) {
  const [match, update] = useMatchUnderWay(sport, track, now);
  // The buttons on the wrist (TASK-552 part F1c).
  useWatchFootball(match, update);
  if (!match.set) {
    return <MatchStart sport={sport} onDone={matchDone(match, update, now)} />;
  }
  return <MatchBoard match={match} update={update} now={now} />;
}

/** The halves, the whistle and the four taps of a match set (part B3),
 * with or without its recording: a match indoors has the same (part B6b,
 * IndoorMatchScreen). */
export function MatchBoard({
  match,
  update,
  now = Date.now,
}: {
  match: MatchUnderWay;
  update: (change: (match: MatchUnderWay) => MatchUnderWay) => void;
  now?: () => number;
}) {
  const phase = phaseOf(match);
  const action = WHISTLE[phase];
  const status =
    phase === "first" || phase === "break" || phase === "second"
      ? t(HALF_LABELS[phase])
      : null;
  const nowMinute =
    phase === "first" || phase === "second"
      ? minuteOf(match, { kind: "goal", atMs: now() })
      : null;
  const last = match.events[match.events.length - 1];
  const lastMinute = last === undefined ? null : minuteOf(match, last);
  return (
    <View style={styles.box} testID="match-live">
      <View style={styles.row}>
        <Text style={styles.status}>
          {status}
          {nowMinute !== null && ` · ${nowMinute}'`}
        </Text>
        {action !== undefined && (
          <Pressable
            style={styles.whistle}
            accessibilityRole="button"
            onPress={() => update((before) => whistle(before, now()))}
          >
            <Text style={styles.whistleText}>{t(action)}</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.taps}>
        {EVENT_KINDS.map((kind) => {
          const count = countOf(match, kind);
          const label = t(EVENT_LABELS[kind]);
          const open = canAdd(match, kind);
          return (
            <Pressable
              key={kind}
              style={[styles.tap, !open && styles.tapOff]}
              disabled={!open}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${count}`}
              accessibilityState={{ disabled: !open }}
              onPress={() => update((before) => tap(before, kind, now()))}
            >
              <Text style={styles.sign}>{EVENT_SIGNS[kind]}</Text>
              <Text style={styles.tapText} numberOfLines={1}>
                {label}
              </Text>
              <Text style={styles.count}>{count}</Text>
            </Pressable>
          );
        })}
      </View>
      {last !== undefined && (
        <View style={styles.row}>
          <Text style={styles.last} testID="match-last">
            {EVENT_SIGNS[last.kind]} {t(EVENT_LABELS[last.kind])}
            {lastMinute !== null && ` ${lastMinute}'`}
          </Text>
          <Pressable
            style={styles.undo}
            accessibilityRole="button"
            onPress={() => update(undoLast)}
          >
            <Text style={styles.undoText}>{t("Undo")}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  status: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  whistle: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  whistleText: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  // Two by two, big enough for a hand that runs.
  taps: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  tap: {
    flexBasis: "47%",
    flexGrow: 1,
    minHeight: MIN_TAP_SIZE * 1.6,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  tapOff: {
    opacity: 0.4,
  },
  sign: {
    fontSize: fontSize.heading,
  },
  tapText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  count: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  last: {
    flex: 1,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  undo: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  undoText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
});
