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
import { golfColours, GolfResultBar, golfResultOf } from "./GolfColors";
import { useGolfUnderWay } from "./GolfLive";
import {
  endGolf,
  golfAdjust,
  golfScore,
  type GolfHoleUnderWay,
  type GolfUnderWay,
  playedHoles,
} from "./golfState";
import { toParText } from "./golfText";

/**
 * The end of a round of golf (TASK-552 part C4, ADR-0436, part 0 choice 8),
 * in place of a run's numbers, as a basketball match's (BasketEnd): the
 * scorecard, a line a hole with its par and its strokes and putts with
 * + / − (for a stroke not tapped, or one tapped by mistake), the total and
 * the score against the par, the birdies, pars and bogeys, then the
 * distance, the time and the calories. At «Save» the run takes the round
 * with it (activities/activitiesDoor.ts).
 */

type Update = (change: (round: GolfUnderWay) => GolfUnderWay) => void;

type Props = {
  run: FreeRun;
  onResume?: () => void;
  onDone?: () => void;
  now?: () => number;
};

export function GolfEnd({ run, onResume, onDone, now = Date.now }: Props) {
  const { track } = run;
  const numbers = useRunNumbers(track, false, undefined, undefined, "golf");
  const [round, update] = useGolfUnderWay(track, now, false);
  const lastMs = track.fixes[track.fixes.length - 1]?.timeMs;
  useEffect(() => {
    update((before) => endGolf(before, lastMs ?? now()));
  }, [update, lastMs, now]);
  const calories = numbers.energy !== null && (
    <Tile label={t("Calories")} value={numbers.energy} unit="kcal" energy />
  );
  return (
    <View style={styles.finish} testID="golf-end">
      {round !== null && <Scorecard round={round} update={update} />}
      <View style={styles.tiles}>
        <Tile
          label={t("Distance")}
          value={runDistanceLabel(track.distanceM, numbers.units)}
        />
        <Tile label={t("Time")} value={numbers.time} />
        {calories}
      </View>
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

/** The grid of the holes, then the round's total. */
export function Scorecard({ round, update }: { round: GolfUnderWay; update: Update }) {
  const score = golfScore(round.holesCount, playedHoles(round));
  return (
    <View style={styles.card} testID="golf-scorecard">
      <Text style={styles.title} accessibilityRole="header">
        {t("Scorecard")}
      </Text>
      <View style={styles.total}>
        <Tile label={t("Strokes")} value={String(score.strokes)} />
        {score.holes_played > 0 && (
          <Text style={styles.toPar} testID="golf-to-par">
            {toParText(score.to_par)}
          </Text>
        )}
      </View>
      <View style={styles.line} testID="golf-columns">
        <View style={styles.beforeColumns} />
        <ColumnTitle text={t("Strokes")} />
        <ColumnTitle text={t("Putts")} />
      </View>
      {round.holes.map((hole) => (
        <HoleLine key={hole.number} hole={hole} update={update} />
      ))}
      <View style={styles.counts} testID="golf-counts">
        <GolfResultBar
          birdies={score.birdies_or_better}
          pars={score.pars}
          bogeys={score.bogeys}
          doubles={score.double_bogeys_or_worse}
        />
        <CountLine
          label={t("Birdies or better")}
          count={score.birdies_or_better}
          colour={golfColours.birdie}
        />
        <CountLine label={t("Pars")} count={score.pars} colour={golfColours.par} />
        <CountLine
          label={t("Bogeys")}
          count={score.bogeys}
          colour={golfColours.bogey}
        />
        <CountLine
          label={t("Double bogeys or worse")}
          count={score.double_bogeys_or_worse}
          colour={golfColours.double}
        />
      </View>
    </View>
  );
}

/** What a column of the scorecard counts, over its + / −: the word shrinks
 * to its column with large text, never cut. */
function ColumnTitle({ text }: { text: string }) {
  return (
    <Text style={styles.columnTitle} numberOfLines={1} adjustsFontSizeToFit>
      {text}
    </Text>
  );
}

/** «Double bogeys or worse … 2» on a line of its own: a name too long for
 * a tile goes on a second line rather than being cut. With the colour of a
 * result, a dot before the name and the number in it (part C9). */
export function CountLine({
  label,
  count,
  colour,
}: {
  label: string;
  count: number;
  colour?: string;
}) {
  return (
    <View style={styles.countLine} accessible accessibilityLabel={`${label}: ${count}`}>
      {colour !== undefined && (
        <View style={[styles.dot, { backgroundColor: colour }]} />
      )}
      <Text style={styles.countLabel}>{label}</Text>
      <Text style={[styles.count, colour !== undefined && { color: colour }]}>
        {count}
      </Text>
    </View>
  );
}

function HoleLine({ hole, update }: { hole: GolfHoleUnderWay; update: Update }) {
  const { number } = hole;
  const result = golfResultOf(hole.strokes, hole.par);
  const change = (what: "strokes" | "putts", by: 1 | -1) =>
    update((before) => golfAdjust(before, number, what, by));
  return (
    <View style={styles.line} testID={`golf-line-${number}`}>
      <Text style={styles.number}>{number}</Text>
      <Text style={styles.par} numberOfLines={1} adjustsFontSizeToFit>
        {hole.par === null ? "–" : t("Par {number}", { number: hole.par })}
      </Text>
      <View style={styles.column}>
        <HoleStep
          sign="−"
          label={`${t("Strokes")} −`}
          enabled={hole.strokes > 0}
          onPress={() => change("strokes", -1)}
        />
        <Text
          style={[
            styles.value,
            result !== null && [
              styles.result,
              { backgroundColor: golfColours[result] },
            ],
          ]}
          testID={`golf-strokes-${number}`}
        >
          {hole.strokes}
        </Text>
        <HoleStep
          sign="+"
          label={`${t("Strokes")} +`}
          enabled
          onPress={() => change("strokes", 1)}
        />
      </View>
      <View style={styles.column}>
        <HoleStep
          sign="−"
          label={`${t("Putts")} −`}
          enabled={hole.putts > 0}
          onPress={() => change("putts", -1)}
        />
        <Text style={styles.value} testID={`golf-putts-${number}`}>
          {hole.putts}
        </Text>
        <HoleStep
          sign="+"
          label={`${t("Putts")} +`}
          enabled={hole.putts < hole.strokes}
          onPress={() => change("putts", 1)}
        />
      </View>
    </View>
  );
}

/** − or + of a hole, as a match's `Step` (match/MatchEnd): its sign keeps
 * its size, for the circle does not grow with large text. */
function HoleStep({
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
      <Text style={styles.stepText} allowFontScaling={false}>
        {sign}
      </Text>
    </Pressable>
  );
}

/** − , the number and + side by side: the width of a column. */
const COLUMN_WIDTH = MIN_TAP_SIZE * 2.5 + space.xs * 2;

const styles = StyleSheet.create({
  finish: {
    gap: space.md,
  },
  card: {
    gap: space.xs,
  },
  title: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  total: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  toPar: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  number: {
    width: MIN_TAP_SIZE * 0.6,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  par: {
    flex: 1,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  value: {
    minWidth: MIN_TAP_SIZE * 0.5,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  // The strokes of a hole played, on the colour of its result.
  result: {
    paddingVertical: space.xs,
    borderRadius: radius.sm,
    overflow: "hidden",
    color: color.background,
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
  beforeColumns: {
    flex: 1,
  },
  column: {
    minWidth: COLUMN_WIDTH,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
  },
  columnTitle: {
    width: COLUMN_WIDTH,
    textAlign: "center",
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  counts: {
    gap: space.sm,
    marginTop: space.sm,
  },
  countLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  dot: {
    width: space.sm,
    height: space.sm,
    borderRadius: radius.pill,
  },
  countLabel: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  count: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
  },
  button: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
