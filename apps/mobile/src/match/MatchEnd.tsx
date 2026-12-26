import type { MatchEventKind, MatchSport } from "@shaperoute/shared-types";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../i18n";
import type { FreeRun } from "../navigation/freeRun";
import { Tile, useRunNumbers } from "../screens/RunPanel";
import { postOfTrack } from "../share/postRun";
import { SharePostButton } from "../share/SharePost";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { runDistanceLabel } from "../units/format";
import { EVENT_LABELS, EVENT_SIGNS, useMatchUnderWay } from "./MatchLive";
import {
  canAdd,
  changeCount,
  changeScore,
  countOf,
  endMatch,
  EVENT_KINDS,
  leastScore,
  type MatchUnderWay,
  minuteOf,
  type Result,
  resultOf,
  withHeat,
  withPitch,
} from "./matchState";
import { MATCHES_ON } from "./matchesOn";
import { matchPostOfLive } from "./matchShare";
import { PitchCorners } from "./PitchCorners";
import { PitchHeat } from "./PitchHeat";
import { usePitch } from "./usePitch";

/**
 * The end of a football or five-a-side match (TASK-552 part B3, ADR-0436,
 * part 0 choices 4 and 5), in place of a run's numbers: the final score,
 * the four counts with + / − (for the phone kept in a bag, or a tap by
 * mistake), the taps with their minute, then the distance, the time and the
 * calories, and where it was played on its pitch (part B5b). At «Save» the
 * run takes the match with it (activities/activitiesDoor.ts).
 */

export const RESULT_LABELS: Record<Result, string> = {
  won: tLater("Won"),
  lost: tLater("Lost"),
  // «Draw» is «Disegna» in the app.
  tied: tLater("Tied"),
};

type Props = {
  run: FreeRun;
  activity: MatchSport;
  onResume?: () => void;
  onDone?: () => void;
  now?: () => number;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
  /** For the tests: the mode on, whatever matchesOn.ts says. */
  pitchesOn?: boolean;
};

export function MatchEnd({
  run,
  activity,
  onResume,
  onDone,
  now = Date.now,
  fetchFn,
  pitchesOn,
}: Props) {
  const { track } = run;
  const numbers = useRunNumbers(track, false, undefined, undefined, activity);
  const [match, update] = useMatchUnderWay(activity, track, now, true);
  // The recording stopped at its last fix: a half still on ends there.
  const lastMs = track.fixes[track.fixes.length - 1]?.timeMs;
  useEffect(() => {
    update((before) =>
      before.endedMs === null ? endMatch(before, lastMs ?? now()) : before,
    );
  }, [update, lastMs, now]);
  // Where it was played (part B5b): the pitch of OpenStreetMap, then the
  // heat map on it.
  const on = pitchesOn ?? MATCHES_ON;
  const { unavailable } = usePitch(match, update, track.fixes, fetchFn, on);
  // The heat map kept with the match for its activity page (part B5e): as
  // drawn here, worked out again when the pitch or the halves change.
  useEffect(() => {
    update((before) => withHeat(before, track.fixes));
  }, [update, match.pitch, match.halves, track.fixes]);
  // No pitch from OpenStreetMap, or no answer: two taps (part B5c).
  const tapCorners =
    on &&
    !match.pitch &&
    track.fixes.length > 1 &&
    (match.pitch === null || unavailable);
  const calories = numbers.energy !== null && (
    <Tile label={t("Calories")} value={numbers.energy} unit="kcal" energy />
  );
  return (
    <View style={styles.finish} testID="match-end">
      <Text style={styles.title}>{t("Final score")}</Text>
      <View style={styles.score}>
        <Score
          label={t("Us")}
          value={match.scoreUs}
          less={match.scoreUs > leastScore(match)}
          onChange={(delta) => update((before) => changeScore(before, "us", delta))}
        />
        <Text style={styles.dash}>–</Text>
        <Score
          label={t("Them")}
          value={match.scoreThem}
          less={match.scoreThem > 0}
          onChange={(delta) => update((before) => changeScore(before, "them", delta))}
        />
      </View>
      <Text style={styles.result} testID="match-result">
        {t(RESULT_LABELS[resultOf(match)])}
      </Text>
      {EVENT_KINDS.map((kind) => (
        <Counter key={kind} match={match} kind={kind} update={update} />
      ))}
      <Taps match={match} />
      <View style={styles.tiles}>
        <Tile
          label={t("Distance")}
          value={runDistanceLabel(track.distanceM, numbers.units)}
        />
        <Tile label={t("Time")} value={numbers.time} />
      </View>
      {calories && <View style={styles.tiles}>{calories}</View>}
      {match.pitch ? (
        <PitchHeat pitch={match.pitch} fixes={track.fixes} halves={match.halves} />
      ) : (
        tapCorners && (
          <PitchCorners
            fixes={track.fixes}
            halves={match.halves}
            onPitch={(pitch) => update((before) => withPitch(before, pitch))}
          />
        )
      )}
      <View style={styles.buttons}>
        {/* The Story is the card of the match's post (part G2). */}
        <SharePostButton
          makeRun={() => ({
            ...postOfTrack(track, run.activity),
            match: matchPostOfLive(match, false),
          })}
        />
        {onResume && (
          <Pressable
            style={styles.button}
            onPress={onResume}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{t("Keep running")}</Text>
          </Pressable>
        )}
        {onDone && (
          <Pressable style={styles.button} onPress={onDone} accessibilityRole="button">
            <Text style={styles.buttonText}>{t("Done")}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function Score({
  label,
  value,
  less,
  onChange,
}: {
  label: string;
  value: number;
  less: boolean;
  onChange: (delta: 1 | -1) => void;
}) {
  return (
    <View style={styles.side}>
      <Text style={styles.sideLabel}>{label}</Text>
      <View style={styles.stepper}>
        <Step
          sign="−"
          label={`${label} −`}
          enabled={less}
          onPress={() => onChange(-1)}
        />
        <Text style={styles.sideValue} accessibilityLabel={`${label}: ${value}`}>
          {value}
        </Text>
        <Step sign="+" label={`${label} +`} enabled onPress={() => onChange(1)} />
      </View>
    </View>
  );
}

export function Counter({
  match,
  kind,
  update,
}: {
  match: MatchUnderWay;
  kind: MatchEventKind;
  update: (change: (match: MatchUnderWay) => MatchUnderWay) => void;
}) {
  const label = t(EVENT_LABELS[kind]);
  const count = countOf(match, kind);
  return (
    <View style={styles.counter}>
      <Text style={styles.counterLabel}>
        {EVENT_SIGNS[kind]} {label}
      </Text>
      <Step
        sign="−"
        label={`${label} −`}
        enabled={count > 0}
        onPress={() => update((before) => changeCount(before, kind, -1))}
      />
      <Text style={styles.counterValue} accessibilityLabel={`${label}: ${count}`}>
        {count}
      </Text>
      <Step
        sign="+"
        label={`${label} +`}
        enabled={canAdd(match, kind)}
        onPress={() => update((before) => changeCount(before, kind, 1))}
      />
    </View>
  );
}

/** The taps with their minute, in their order: «⚽ Goal 24'». */
export function Taps({ match }: { match: MatchUnderWay }) {
  const timed = match.events.flatMap((event) => {
    const minute = minuteOf(match, event);
    return minute === null ? [] : [{ event, minute }];
  });
  if (timed.length === 0) {
    return null;
  }
  return (
    <Text style={styles.taps} testID="match-taps">
      {timed
        .map(
          ({ event, minute }) =>
            `${EVENT_SIGNS[event.kind]} ${t(EVENT_LABELS[event.kind])} ${minute}'`,
        )
        .join(" · ")}
    </Text>
  );
}

export function Step({
  sign,
  label,
  enabled,
  onPress,
}: {
  sign: string;
  label: string;
  enabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.step, !enabled && styles.stepOff]}
      disabled={!enabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
    >
      <Text style={styles.stepText}>{sign}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  finish: {
    gap: space.md,
  },
  title: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  score: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  side: {
    alignItems: "center",
    gap: space.xs,
  },
  sideLabel: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  sideValue: {
    minWidth: MIN_TAP_SIZE,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
  },
  dash: {
    color: color.textMuted,
    fontSize: fontSize.title,
  },
  result: {
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  counter: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  counterLabel: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  counterValue: {
    minWidth: space.xl,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  step: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  stepOff: {
    opacity: 0.4,
  },
  stepText: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
  },
  taps: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  buttons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space.sm,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
