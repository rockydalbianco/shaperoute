import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import type { FreeRun } from "../navigation/freeRun";
import { Tile, useRunNumbers } from "../screens/RunPanel";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { runDistanceLabel } from "../units/format";
import { RESULT_LABELS, Step } from "./MatchEnd";
import { CourtWhere } from "./CourtHeat";
import { useTennisUnderWay } from "./TennisLive";
import {
  endTennis,
  maxSetsOf,
  TENNIS_KINDS,
  tennisCanAdd,
  tennisChangeCount,
  tennisChangeGames,
  tennisCountOf,
  type TennisKind,
  tennisMinuteOf,
  tennisResultOf,
  tennisScoreOf,
  type TennisSide,
  type TennisSport,
  type TennisUnderWay,
} from "./tennisState";
import { setText, TENNIS_LABELS, TENNIS_SIGNS, tennisTapText } from "./tennisText";
import { COURT_GAMES_MAX } from "@shaperoute/shared-types";

/**
 * The end of a match of tennis or padel (TASK-552 part H2b, ADR-0436, part
 * 0 choice 1 bis), in place of a run's numbers, as basketball's
 * (BasketEnd): the games of each set with + / − (written at the end for
 * the phone kept in a bag, or put right), a row more to add a set up to
 * the sport's, the sets won and the result, the four counts with + / −,
 * the taps with their set and minute, then the distance, the time and the
 * calories. At «Save» the run takes the match with it
 * (activities/activitiesDoor.ts).
 */

type Update = (change: (match: TennisUnderWay) => TennisUnderWay) => void;

type Props = {
  sport: TennisSport;
  run: FreeRun;
  onResume?: () => void;
  onDone?: () => void;
  now?: () => number;
  /** The API's answers, in the tests. */
  fetchFn?: typeof fetch;
  /** The court matches on (courtOn.ts); the tests give it. */
  courtsOn?: boolean;
};

/** The rows of sets at the end: those there are, and one empty after a set
 * with games, while the sport has more. */
export function setRowsOf(match: TennisUnderWay): number {
  const { sets } = match;
  const last = sets[sets.length - 1];
  const more = last === undefined || last.us + last.them > 0 ? 1 : 0;
  return Math.min(sets.length + more, maxSetsOf(match.sport));
}

export function TennisEnd({
  sport,
  run,
  onResume,
  onDone,
  now = Date.now,
  fetchFn,
  courtsOn,
}: Props) {
  const { track } = run;
  const numbers = useRunNumbers(track, false, undefined, undefined, sport);
  const [match, update] = useTennisUnderWay(sport, track, now, true);
  // The recording stopped at its last fix: a set still on ends there.
  const lastMs = track.fixes[track.fixes.length - 1]?.timeMs;
  useEffect(() => {
    update((before) =>
      before.endedMs === null ? endTennis(before, lastMs ?? now()) : before,
    );
  }, [update, lastMs, now]);
  const calories = numbers.energy !== null && (
    <Tile label={t("Calories")} value={numbers.energy} unit="kcal" energy />
  );
  return (
    <View style={styles.finish} testID="tennis-end">
      <TennisFinal match={match} update={update} />
      <CourtWhere
        sport={sport}
        match={match}
        update={update}
        fixes={track.fixes}
        periods={match.sets}
        fetchFn={fetchFn}
        on={courtsOn}
      />
      <View style={styles.tiles}>
        <Tile
          label={t("Distance")}
          value={runDistanceLabel(track.distanceM, numbers.units)}
        />
        <Tile label={t("Time")} value={numbers.time} />
      </View>
      {calories && <View style={styles.tiles}>{calories}</View>}
      <View style={styles.buttons}>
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

/** The games of each set, the sets won and the result, the four counts
 * with + / − and the taps of a match of tennis or padel: at the end of one
 * recorded and of one indoors (part D1b-A, CourtIndoorEnd). */
export function TennisFinal({
  match,
  update,
}: {
  match: TennisUnderWay;
  update: Update;
}) {
  const score = tennisScoreOf(match);
  return (
    <>
      <Text style={styles.title}>{t("Final score")}</Text>
      <View style={styles.head}>
        <Text style={styles.headSet} />
        <Text style={styles.headSide}>{t("Us")}</Text>
        <Text style={styles.headSide}>{t("Them")}</Text>
      </View>
      {Array.from({ length: setRowsOf(match) }, (_, index) => (
        <SetRow key={index} match={match} index={index} update={update} />
      ))}
      <Text style={styles.result} testID="tennis-result">
        {`${score.us}–${score.them} · ${t(RESULT_LABELS[tennisResultOf(match)])}`}
      </Text>
      {TENNIS_KINDS.map((kind) => (
        <Counter key={kind} match={match} kind={kind} update={update} />
      ))}
      <TennisTaps match={match} />
    </>
  );
}

/** «Set 2  − 6 +  − 4 +». */
function SetRow({
  match,
  index,
  update,
}: {
  match: TennisUnderWay;
  index: number;
  update: Update;
}) {
  const label = setText(index + 1);
  const set = match.sets[index];
  const side = (which: TennisSide, name: string) => {
    const games = set?.[which] ?? 0;
    const what = `${label} ${name}`;
    return (
      <View style={styles.side}>
        <Step
          sign="−"
          label={`${what} −`}
          enabled={games > 0}
          onPress={() =>
            update((before) => tennisChangeGames(before, index, which, -1))
          }
        />
        <Text style={styles.games} accessibilityLabel={`${what}: ${games}`}>
          {games}
        </Text>
        <Step
          sign="+"
          label={`${what} +`}
          enabled={games < COURT_GAMES_MAX}
          onPress={() => update((before) => tennisChangeGames(before, index, which, 1))}
        />
      </View>
    );
  };
  return (
    <View style={styles.setRow} testID={`tennis-set-${index + 1}`}>
      <Text style={styles.setLabel}>{label}</Text>
      {side("us", t("Us"))}
      {side("them", t("Them"))}
    </View>
  );
}

function Counter({
  match,
  kind,
  update,
}: {
  match: TennisUnderWay;
  kind: TennisKind;
  update: Update;
}) {
  const label = t(TENNIS_LABELS[kind]);
  const count = tennisCountOf(match, kind);
  return (
    <View style={styles.counter}>
      <Text style={styles.counterLabel}>
        {TENNIS_SIGNS[kind]} {label}
      </Text>
      <Step
        sign="−"
        label={`${label} −`}
        enabled={count > 0}
        onPress={() => update((before) => tennisChangeCount(before, kind, -1))}
      />
      <Text style={styles.counterValue} accessibilityLabel={`${label}: ${count}`}>
        {count}
      </Text>
      <Step
        sign="+"
        label={`${label} +`}
        enabled={tennisCanAdd(match)}
        onPress={() => update((before) => tennisChangeCount(before, kind, 1))}
      />
    </View>
  );
}

/** The taps with their set and minute, in their order: «🎯 Ace Set 1 3'». */
export function TennisTaps({ match }: { match: TennisUnderWay }) {
  const timed = match.events.filter(
    (event) => tennisMinuteOf(match, event.atMs) !== null,
  );
  if (timed.length === 0) {
    return null;
  }
  return (
    <Text style={styles.taps} testID="tennis-taps">
      {timed.map((event) => tennisTapText(match, event)).join(" · ")}
    </Text>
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
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  headSet: {
    flex: 1,
  },
  headSide: {
    width: MIN_TAP_SIZE * 3,
    textAlign: "center",
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  setLabel: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  side: {
    width: MIN_TAP_SIZE * 3,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  games: {
    minWidth: space.xl,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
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
