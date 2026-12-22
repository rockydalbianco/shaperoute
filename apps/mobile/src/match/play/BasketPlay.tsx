import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import {
  basketCanAdd,
  basketCountOf,
  type BasketKind,
  basketMinuteOf,
  basketPhaseOf,
  basketPlayTap,
  basketPlayUndo,
  basketPlayWhistle,
  basketTeamPoints,
  type BasketUnderWay,
  pointsOfKind,
  QUARTERS,
} from "../basketState";
import { BASKET_LABELS, quarterText } from "../basketText";
import { SIDE_LABELS } from "../tennisText";
import { canUndo, periodScores, type Side } from "./liveScore";
import { PLAY_TEXT_GROWS, PlayTaps, PlayUndo } from "./PlayFrame";
import { PLAY_ICONS } from "./playIcons";
import {
  heightWith,
  LOW_POINT_BOX,
  PlayHead,
  POINT_BOX,
  SidePoints,
  SIDES,
  useSpokenScore,
} from "./PlayScore";

/**
 * The middle of the playing screen for basketball (TASK-552 part N3): the
 * quarter and its minute, large, with the quarters before under them; the
 * points of «Us» and «Them», each with +1, +2 and +3 to touch; «Undo»
 * beside the whistle; the player's own taps, whose points are for «Us» too.
 * Before the whistle and between two quarters nothing counts.
 */

/** The player's own taps, the baskets first, from one point to three. */
const KINDS: readonly BasketKind[] = [
  "free_throw",
  "two",
  "three",
  "rebound",
  "assist",
  "foul",
];

const KIND_ICONS: Partial<Record<BasketKind, (typeof PLAY_ICONS)["hand"]>> = {
  rebound: PLAY_ICONS.rebound,
  assist: PLAY_ICONS.arrow,
  foul: PLAY_ICONS.hand,
};

const WORTH = [1, 2, 3] as const;
const MINE = tLater("Mine");

export function BasketPlay({
  match,
  update,
  now = Date.now,
  paused = false,
}: {
  match: BasketUnderWay;
  update: (change: (match: BasketUnderWay) => BasketUnderWay) => void;
  now?: () => number;
  paused?: boolean;
}) {
  const phase = basketPhaseOf(match);
  const on = phase.kind === "quarter";
  const scoreOf = (side: Side) =>
    String(side === "us" ? match.scoreUs : match.scoreThem);
  // The quarter on, or the one just closed; none before the first.
  const number = on ? phase.number : phase.kind === "pause" ? phase.after : null;
  useSpokenScore(
    [
      SIDES.map((side) => `${t(SIDE_LABELS[side])}: ${scoreOf(side)}`).join(", "),
      ...(number === null ? [] : [quarterText(number)]),
    ].join(". "),
  );
  const closed = paused || !on;
  const whistle = on
    ? phase.number < QUARTERS
      ? t("End quarter")
      : null
    : phase.kind === "over"
      ? null
      : quarterText((number ?? 0) + 1);
  return (
    <>
      <PlayHead
        big={
          phase.kind === "pause"
            ? t("Pause")
            : `${(on ? basketMinuteOf(match, now())?.minute : null) ?? 0}'`
        }
        strong={number === null ? null : quarterText(number)}
        rest={
          phase.kind === "pause"
            ? `${match.scoreUs}–${match.scoreThem}`
            : on
              ? periodScores(match, phase.number - 1).join("  ")
              : ""
        }
      />
      <PointsCard
        scoreOf={scoreOf}
        closed={closed}
        onPoints={(side, value) => update((was) => basketTeamPoints(was, side, value))}
      />
      <PlayUndo
        onPress={() => update(basketPlayUndo)}
        disabled={paused || !canUndo(match, match.quarters)}
        whistle={
          whistle === null
            ? undefined
            : {
                label: whistle,
                starts: !on,
                disabled: paused,
                onPress: () => update((was) => basketPlayWhistle(was, now())),
              }
        }
      />
      <PlayTaps
        disabled={closed}
        taps={KINDS.map((kind) => {
          const worth = pointsOfKind(kind);
          return {
            key: kind,
            label: worth > 0 ? t(MINE) : t(BASKET_LABELS[kind]),
            spoken: t(BASKET_LABELS[kind]),
            icon: KIND_ICONS[kind],
            sign: `+${worth}`,
            count: basketCountOf(match, kind),
            full: !basketCanAdd(match, kind),
            onPress: () => update((was) => basketPlayTap(was, kind, now())),
          };
        })}
      />
    </>
  );
}

/** How the card fits: the three keys one over the other; with less room
 * side by side, the score still large; with little, the score small too. */
type Fit = "tall" | "row" | "low";

const TALL = heightWith(POINT_BOX) + MIN_TAP_SIZE * 3 + space.md * 2 + space.sm * 3;
const ROW = heightWith(POINT_BOX) + MIN_TAP_SIZE + space.sm * 3;
const LOW = heightWith(LOW_POINT_BOX) + MIN_TAP_SIZE + space.sm * 3;

function fitOf(height: number): Fit {
  return height >= TALL ? "tall" : height >= ROW ? "row" : "low";
}

function PointsCard({
  scoreOf,
  closed,
  onPoints,
}: {
  scoreOf: (side: Side) => string;
  closed: boolean;
  onPoints: (side: Side, value: number) => void;
}) {
  const [fit, setFit] = useState<Fit>("tall");
  return (
    <View
      style={[styles.card, closed && styles.off]}
      onLayout={(event) => setFit(fitOf(event.nativeEvent.layout.height))}
      testID="play-card"
    >
      {SIDES.map((side) => {
        const us = side === "us";
        return (
          <View key={side} style={[styles.half, us ? styles.us : styles.them]}>
            <View style={[styles.halfIn, fit !== "tall" && styles.rowIn]}>
              <View
                style={styles.points}
                accessible
                accessibilityLabel={`${t(SIDE_LABELS[side])}: ${scoreOf(side)}`}
              >
                <SidePoints side={side} points={scoreOf(side)} low={fit === "low"} />
              </View>
              <View style={[styles.keys, fit !== "tall" && styles.rowKeys]}>
                {WORTH.map((value) => (
                  <Pressable
                    key={value}
                    style={({ pressed }) => [
                      styles.key,
                      !us && styles.themKey,
                      pressed && styles.pressed,
                    ]}
                    disabled={closed}
                    onPress={() => onPoints(side, value)}
                    accessibilityRole="button"
                    accessibilityLabel={`${t(SIDE_LABELS[side])} +${value}`}
                    accessibilityState={{ disabled: closed }}
                  >
                    {us && <View style={styles.shade} />}
                    <Text
                      style={[styles.keyText, us && styles.usText]}
                      maxFontSizeMultiplier={PLAY_TEXT_GROWS}
                    >
                      {`+${value}`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minHeight: LOW,
    flexDirection: "row",
    overflow: "hidden",
    borderRadius: radius.card,
  },
  half: {
    flex: 1,
  },
  // Out of the flow: what is written never decides the card's height.
  halfIn: {
    ...StyleSheet.absoluteFill,
    gap: space.sm,
    padding: space.md,
  },
  rowIn: {
    padding: space.sm,
  },
  us: {
    backgroundColor: color.accent,
  },
  them: {
    backgroundColor: color.surfaceRaised,
  },
  points: {
    alignItems: "center",
  },
  keys: {
    flex: 1,
    gap: space.sm,
  },
  rowKeys: {
    flexDirection: "row",
    gap: space.xs,
  },
  key: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
  },
  // The yellow a little darker, as in the sketch the user approved.
  shade: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.lg,
    backgroundColor: color.onAccent,
    opacity: 0.09,
  },
  themKey: {
    backgroundColor: color.background,
  },
  keyText: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
  },
  usText: {
    color: color.onAccent,
  },
  off: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
