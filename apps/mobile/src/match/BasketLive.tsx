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
import { BasketStart } from "./BasketStart";
import {
  BASKET_KINDS,
  basketBelongsToRun,
  basketCanAdd,
  basketCountOf,
  basketMinuteOf,
  basketPhaseOf,
  type BasketSetup,
  basketTap,
  type BasketUnderWay,
  basketUndoLast,
  basketWhistle,
  newBasket,
  QUARTERS,
  resumeBasket,
  withBasketSetup,
} from "./basketState";
import { BASKET_LABELS, BASKET_SIGNS, basketTapText, quarterText } from "./basketText";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { useWatchBasket } from "../watch/useWatchLiveMatch";
import { rememberNames } from "./matchNames";
import { startCourtIndoor } from "./useCourtIndoor";

/**
 * A basketball match as it goes (TASK-552 part D2b, ADR-0436, part 0
 * choices 4 and 5), over the numbers of the recording, as football's
 * (MatchLive): first the sheet before the whistle, then the quarters and
 * six big buttons, each tap with its quarter and minute, the last one taken
 * back with «Undo». Kept in a file at each change (courtStore.ts): an app
 * closed in the middle finds it again.
 */

type Update = (change: (match: BasketUnderWay) => BasketUnderWay) => void;

/** The match of this recording, kept at each change: the one in the file
 * that is this recording's, else a new one. `atEnd` (the end card) shows it
 * as it was left: only the live screen opens it again. */
export function useBasketUnderWay(
  track: Track,
  now: () => number = Date.now,
  atEnd = false,
): [BasketUnderWay, Update] {
  const [match, setMatch] = useState<BasketUnderWay>(() => {
    const [first, last] = runSpan(track, now());
    const kept = matchOfRecording(loadCourtMatch, track, (one) =>
      basketBelongsToRun(one, first, last, now()),
    );
    if (kept !== null) {
      // Back from the end with «Keep running»: it goes on, the quarter the
      // end closed with it.
      const resumed = atEnd ? kept : resumeBasket(kept);
      saveCourtMatch(resumed);
      return resumed;
    }
    const fresh = newBasket(freshStart(track, now()));
    saveCourtMatch(fresh);
    return fresh;
  });
  const update = useCallback<Update>((change) => {
    setMatch((before) => {
      const next = change(before);
      if (next !== before) {
        saveCourtMatch(next);
      }
      return next;
    });
  }, []);
  useFirstFixKept(track, match, update);
  return [match, update];
}

/** «Done» on the sheet before the whistle: the match begins, here or
 * indoors. */
export function basketDone(
  match: BasketUnderWay,
  update: Update,
  now: () => number,
): (setup: BasketSetup, indoors: boolean) => void {
  return (setup, indoors) => {
    rememberNames(setup.team, setup.opponent);
    if (indoors) {
      // Indoors (part D1b-A): the match goes on without the GPS, over the
      // app (IndoorMatchHost); the recording just started is let go
      // (App.tsx, useIndoorHandover) and so is this file's match.
      saveCourtMatch(null);
      startCourtIndoor(withBasketSetup(match, setup), now());
      return;
    }
    update((before) => withBasketSetup(before, setup));
  };
}

type Props = { track: Track; now?: () => number };

export function BasketLive({ track, now = Date.now }: Props) {
  const [match, update] = useBasketUnderWay(track, now);
  // The buttons on the wrist (TASK-552 part F1c).
  useWatchBasket(match, update);
  if (!match.set) {
    return <BasketStart onDone={basketDone(match, update, now)} />;
  }
  return <BasketBoard match={match} update={update} now={now} />;
}

/** The quarter, the whistle and the six taps of a match set. */
export function BasketBoard({
  match,
  update,
  now = Date.now,
}: {
  match: BasketUnderWay;
  update: Update;
  now?: () => number;
}) {
  const phase = basketPhaseOf(match);
  // What the whistle does: starts the next quarter, or stops the one on.
  // None in the fourth quarter: the recording's stop ends it.
  const action =
    phase.kind === "before"
      ? quarterText(1)
      : phase.kind === "pause"
        ? quarterText(phase.after + 1)
        : phase.kind === "quarter" && phase.number < QUARTERS
          ? t("Pause")
          : null;
  const at = phase.kind === "quarter" ? basketMinuteOf(match, now()) : null;
  const status =
    phase.kind === "quarter"
      ? `${quarterText(phase.number)}${at === null ? "" : ` · ${at.minute}'`}`
      : phase.kind === "pause"
        ? t("Pause")
        : null;
  const last = match.events[match.events.length - 1];
  return (
    <View style={styles.box} testID="basket-live">
      <View style={styles.row}>
        <Text style={styles.status} testID="basket-status">
          {status}
        </Text>
        {action !== null && (
          <Pressable
            style={styles.whistle}
            accessibilityRole="button"
            onPress={() => update((before) => basketWhistle(before, now()))}
          >
            <Text style={styles.whistleText}>{action}</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.taps}>
        {BASKET_KINDS.map((kind) => {
          const count = basketCountOf(match, kind);
          const label = t(BASKET_LABELS[kind]);
          const open = basketCanAdd(match, kind);
          return (
            <Pressable
              key={kind}
              style={[styles.tap, !open && styles.tapOff]}
              disabled={!open}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${count}`}
              accessibilityState={{ disabled: !open }}
              onPress={() => update((before) => basketTap(before, kind, now()))}
            >
              <Text style={styles.sign}>{BASKET_SIGNS[kind]}</Text>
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
          <Text style={styles.last} testID="basket-last">
            {basketTapText(match, last)}
          </Text>
          <Pressable
            style={styles.undo}
            accessibilityRole="button"
            onPress={() => update(basketUndoLast)}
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
  // Three rows of two, big enough for a hand that runs.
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
