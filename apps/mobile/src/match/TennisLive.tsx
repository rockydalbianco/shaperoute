import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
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
import { rememberNames } from "./matchNames";
import { rememberTennisChoices } from "./tennisChoices";
import {
  isTieBreak,
  newTennis,
  playedSets,
  resumeTennis,
  setsLine,
  TENNIS_KINDS,
  tennisBelongsToRun,
  tennisCanAdd,
  tennisCountOf,
  tennisPhaseOf,
  tennisPoint,
  type TennisSport,
  tennisTap,
  type TennisUnderWay,
  type TennisSetup,
  tennisUndoLast,
  withTennisSetup,
} from "./tennisState";
import { TennisStart } from "./TennisStart";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";
import { useWatchTennis } from "../watch/useWatchLiveMatch";
import {
  pointText,
  setText,
  SIDE_LABELS,
  TENNIS_LABELS,
  TENNIS_SIGNS,
  tennisTapText,
} from "./tennisText";
import { startCourtIndoor } from "./useCourtIndoor";

/**
 * A match of tennis or padel as it goes (TASK-552 part H2b, ADR-0436, part
 * 0 choice 1 bis, the user's choice of 2026-12-12), over the numbers of the
 * recording, as basketball's (BasketLive): first the sheet before the
 * match, then the set with its games, two big buttons «Us» and «Them» (one
 * point each touch, 15, 30, 40 and the game, part N; game and set close on
 * their own, with the tie-break at 6-6), the four taps, and «Undo» for the
 * last point or tap. Kept in a file at
 * each change (tennisStore.ts): an app closed in the middle finds it again.
 */

type Update = (change: (match: TennisUnderWay) => TennisUnderWay) => void;

/** The match of this recording, kept at each change: the one in the file
 * that is this recording's and of this sport, else a new one. `atEnd` (the
 * end card) shows it as it was left: only the live screen opens it again. */
export function useTennisUnderWay(
  sport: TennisSport,
  track: Track,
  now: () => number = Date.now,
  atEnd = false,
): [TennisUnderWay, Update] {
  const [match, setMatch] = useState<TennisUnderWay>(() => {
    const [first, last] = runSpan(track, now());
    const kept = matchOfRecording(
      loadTennisMatch,
      track,
      (one) => one.sport === sport && tennisBelongsToRun(one, first, last, now()),
    );
    if (kept !== null) {
      // Back from the end with «Keep running»: the set the end closed
      // goes on.
      const resumed = atEnd ? kept : resumeTennis(kept);
      saveTennisMatch(resumed);
      return resumed;
    }
    const fresh = newTennis(sport, freshStart(track, now()));
    saveTennisMatch(fresh);
    return fresh;
  });
  const update = useCallback<Update>((change) => {
    setMatch((before) => {
      const next = change(before);
      if (next !== before) {
        saveTennisMatch(next);
      }
      return next;
    });
  }, []);
  useFirstFixKept(track, match, update);
  return [match, update];
}

/** «Done» on the sheet before the match: its names and choices are kept for
 * the next one, and the match begins, or goes on indoors. */
export function tennisDone(
  match: TennisUnderWay,
  update: Update,
  now: () => number,
): (setup: TennisSetup, indoors: boolean) => void {
  return (setup, indoors) => {
    rememberNames(setup.team, setup.opponent);
    rememberTennisChoices({ format: setup.format, side: setup.side });
    if (indoors) {
      // Indoors (part D1b-A): the match goes on without the GPS, over
      // the app (IndoorMatchHost); the recording just started is let
      // go (App.tsx, useIndoorHandover) and so is this file's match.
      saveTennisMatch(null);
      startCourtIndoor(withTennisSetup(match, setup, now()), now());
      return;
    }
    update((before) => withTennisSetup(before, setup, now()));
  };
}

type Props = { sport: TennisSport; track: Track; now?: () => number };

export function TennisLive({ sport, track, now = Date.now }: Props) {
  const [match, update] = useTennisUnderWay(sport, track, now);
  // The buttons on the wrist (TASK-552 part F1c).
  useWatchTennis(match, update);
  if (!match.set) {
    return <TennisStart sport={sport} onDone={tennisDone(match, update, now)} />;
  }
  return <TennisBoard match={match} update={update} now={now} />;
}

/** The set and its games, the two point buttons and the four taps of a match set. */
export function TennisBoard({
  match,
  update,
  now = Date.now,
}: {
  match: TennisUnderWay;
  update: Update;
  now?: () => number;
}) {
  const phase = tennisPhaseOf(match);
  const current = phase.kind === "set" ? match.sets[phase.number - 1] : null;
  // The minute of the set on, from its beginning: the first is 1.
  const minute =
    current === null || current.fromMs === null
      ? null
      : Math.floor(Math.max(0, now() - current.fromMs) / 60_000) + 1;
  // The sets played and the games of the one on, «6-4 3-2».
  const games =
    current === null
      ? []
      : [...playedSets(match).filter((one) => one !== current), current];
  const status =
    phase.kind === "set"
      ? [
          setText(phase.number),
          ...(isTieBreak(match) ? [t("Tie-break")] : []),
          ...(minute === null ? [] : [`${minute}'`]),
        ].join(" · ")
      : setsLine(playedSets(match));
  const step = match.steps[match.steps.length - 1];
  const lastTap = [...match.events].reverse().find((event) => event.atMs !== null);
  const lastText =
    step === undefined
      ? null
      : step.kind === "tap"
        ? lastTap === undefined
          ? null
          : tennisTapText(match, lastTap)
        : t(SIDE_LABELS[step.side]);
  return (
    <View style={styles.box} testID="tennis-live">
      <Text style={styles.status} testID="tennis-status">
        {status}
      </Text>
      {games.length > 0 && (
        <Text style={styles.sets} testID="tennis-sets">
          {setsLine(games)}
        </Text>
      )}
      <View style={styles.sides}>
        {(["us", "them"] as const).map((side) => {
          const label = t(SIDE_LABELS[side]);
          const points = current === null ? null : pointText(match, side);
          return (
            <Pressable
              key={side}
              style={[styles.side, current === null && styles.off]}
              disabled={current === null}
              accessibilityRole="button"
              accessibilityLabel={points === null ? label : `${label}: ${points}`}
              accessibilityState={{ disabled: current === null }}
              onPress={() => update((was) => tennisPoint(was, side, now()))}
              testID={`tennis-point-${side}`}
            >
              <Text style={styles.sideText}>{label}</Text>
              <Text style={styles.points} numberOfLines={1} adjustsFontSizeToFit>
                {points ?? "–"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.taps}>
        {TENNIS_KINDS.map((kind) => {
          const count = tennisCountOf(match, kind);
          const label = t(TENNIS_LABELS[kind]);
          const open = tennisCanAdd(match);
          return (
            <Pressable
              key={kind}
              style={[styles.tap, !open && styles.off]}
              disabled={!open}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${count}`}
              accessibilityState={{ disabled: !open }}
              onPress={() => update((was) => tennisTap(was, kind, now()))}
            >
              <Text style={styles.sign}>{TENNIS_SIGNS[kind]}</Text>
              <Text style={styles.tapText} numberOfLines={1}>
                {label}
              </Text>
              <Text style={styles.count}>{count}</Text>
            </Pressable>
          );
        })}
      </View>
      {lastText !== null && (
        <View style={styles.row}>
          <Text style={styles.last} testID="tennis-last">
            {lastText}
          </Text>
          <Pressable
            style={styles.undo}
            accessibilityRole="button"
            onPress={() => update(tennisUndoLast)}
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
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  sets: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  // The two point buttons, the biggest: one touch a point.
  sides: {
    flexDirection: "row",
    gap: space.sm,
  },
  side: {
    flex: 1,
    minHeight: MIN_TAP_SIZE * 2,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.accent,
  },
  sideText: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  points: {
    color: color.onAccent,
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  // Two rows of two, big enough for a hand that plays.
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
  off: {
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
