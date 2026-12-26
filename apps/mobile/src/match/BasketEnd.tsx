import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { t } from "../i18n";
import type { FreeRun } from "../navigation/freeRun";
import { Tile, useRunNumbers } from "../screens/RunPanel";
import { keyboardTone } from "../theme/keyboardTone";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { runDistanceLabel } from "../units/format";
import { useBasketUnderWay } from "./BasketLive";
import {
  BASKET_KINDS,
  basketCanAdd,
  basketChangeCount,
  basketCountOf,
  type BasketKind,
  basketMinuteOf,
  basketPointsOf,
  basketResultOf,
  basketSetScore,
  type BasketUnderWay,
  endBasket,
} from "./basketState";
import { BASKET_LABELS, BASKET_SIGNS, basketTapText } from "./basketText";
import { CourtWhere } from "./CourtHeat";
import { RESULT_LABELS, Step } from "./MatchEnd";

/**
 * The end of a basketball match (TASK-552 part D2b, ADR-0436, part 0
 * choices 4 and 5), in place of a run's numbers, as football's (MatchEnd):
 * the final score, written with the numbers (a team scores too many points
 * for + / −), the six counts with + / − (for the phone kept in a bag, or a
 * tap by mistake), the points scored, the taps with their quarter and
 * minute, then the distance, the time and the calories. At «Save» the run
 * takes the match with it (activities/activitiesDoor.ts).
 */

type Update = (change: (match: BasketUnderWay) => BasketUnderWay) => void;

type Props = {
  run: FreeRun;
  onResume?: () => void;
  onDone?: () => void;
  now?: () => number;
  /** The API's answers, in the tests. */
  fetchFn?: typeof fetch;
  /** The court matches on (courtOn.ts); the tests give it. */
  courtsOn?: boolean;
};

export function BasketEnd({
  run,
  onResume,
  onDone,
  now = Date.now,
  fetchFn,
  courtsOn,
}: Props) {
  const { track } = run;
  const numbers = useRunNumbers(track, false, undefined, undefined, "basketball");
  const [match, update] = useBasketUnderWay(track, now, true);
  // The recording stopped at its last fix: a quarter still on ends there.
  const lastMs = track.fixes[track.fixes.length - 1]?.timeMs;
  useEffect(() => {
    update((before) =>
      before.endedMs === null ? endBasket(before, lastMs ?? now()) : before,
    );
  }, [update, lastMs, now]);
  const calories = numbers.energy !== null && (
    <Tile label={t("Calories")} value={numbers.energy} unit="kcal" energy />
  );
  return (
    <View style={styles.finish} testID="basket-end">
      <BasketFinal match={match} update={update} />
      <CourtWhere
        sport="basketball"
        match={match}
        update={update}
        fixes={track.fixes}
        periods={match.quarters}
        fetchFn={fetchFn}
        on={courtsOn}
      />
      <View style={styles.tiles}>
        <Tile label={t("Points scored")} value={String(basketPointsOf(match))} />
        <Tile
          label={t("Distance")}
          value={runDistanceLabel(track.distanceM, numbers.units)}
        />
      </View>
      <View style={styles.tiles}>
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

/** The final score, the result, the six counts with + / − and the taps of
 * a match of basketball: at the end of one recorded and of one indoors
 * (part D1b-A, CourtIndoorEnd). */
export function BasketFinal({
  match,
  update,
}: {
  match: BasketUnderWay;
  update: Update;
}) {
  return (
    <>
      <Text style={styles.title}>{t("Final score")}</Text>
      <View style={styles.score}>
        <ScoreField
          label={t("Us")}
          value={match.scoreUs}
          onChange={(value) => update((before) => basketSetScore(before, "us", value))}
        />
        <Text style={styles.dash}>–</Text>
        <ScoreField
          label={t("Them")}
          value={match.scoreThem}
          onChange={(value) =>
            update((before) => basketSetScore(before, "them", value))
          }
        />
      </View>
      <Text style={styles.result} testID="basket-result">
        {t(RESULT_LABELS[basketResultOf(match)])}
      </Text>
      {BASKET_KINDS.map((kind) => (
        <Counter key={kind} match={match} kind={kind} update={update} />
      ))}
      <BasketTaps match={match} />
    </>
  );
}

/** A side's points, written with the number pad. While it is written the
 * field shows what was typed; left, what the match took (never under the
 * player's own points, never over the most a team scores). */
function ScoreField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <View style={styles.side}>
      <Text style={styles.sideLabel}>{label}</Text>
      <TextInput
        style={styles.sideValue}
        value={typed ?? String(value)}
        onChangeText={(text) => {
          const digits = text.replace(/\D/g, "").slice(0, 3);
          setTyped(digits);
          if (digits !== "") {
            onChange(Number(digits));
          }
        }}
        onBlur={() => setTyped(null)}
        keyboardType="number-pad"
        keyboardAppearance={keyboardTone}
        selectTextOnFocus
        maxLength={3}
        accessibilityLabel={label}
        testID={`basket-score-${label}`}
      />
    </View>
  );
}

function Counter({
  match,
  kind,
  update,
}: {
  match: BasketUnderWay;
  kind: BasketKind;
  update: Update;
}) {
  const label = t(BASKET_LABELS[kind]);
  const count = basketCountOf(match, kind);
  return (
    <View style={styles.counter}>
      <Text style={styles.counterLabel}>
        {BASKET_SIGNS[kind]} {label}
      </Text>
      <Step
        sign="−"
        label={`${label} −`}
        enabled={count > 0}
        onPress={() => update((before) => basketChangeCount(before, kind, -1))}
      />
      <Text style={styles.counterValue} accessibilityLabel={`${label}: ${count}`}>
        {count}
      </Text>
      <Step
        sign="+"
        label={`${label} +`}
        enabled={basketCanAdd(match, kind)}
        onPress={() => update((before) => basketChangeCount(before, kind, 1))}
      />
    </View>
  );
}

/** The taps with their quarter and minute, in their order:
 * «🏀 2 points Q1 3'». */
export function BasketTaps({ match }: { match: BasketUnderWay }) {
  const timed = match.events.filter(
    (event) => basketMinuteOf(match, event.atMs) !== null,
  );
  if (timed.length === 0) {
    return null;
  }
  return (
    <Text style={styles.taps} testID="basket-taps">
      {timed.map((event) => basketTapText(match, event)).join(" · ")}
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
  sideValue: {
    minWidth: MIN_TAP_SIZE * 2,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    textAlign: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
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
