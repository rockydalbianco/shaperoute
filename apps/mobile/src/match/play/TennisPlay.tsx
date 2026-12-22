import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../../i18n";
import { color, font, fontSize, fontWeight, radius, space } from "../../theme/tokens";
import {
  isTieBreak,
  playedSets,
  setsLine,
  TENNIS_KINDS,
  tennisCanAdd,
  tennisCountOf,
  type TennisKind,
  tennisPhaseOf,
  tennisPoint,
  tennisTap,
  type TennisUnderWay,
  tennisUndoLast,
} from "../tennisState";
import { pointText, setText, SIDE_LABELS, TENNIS_LABELS } from "../tennisText";
import { PLAY_TEXT_GROWS, PlayTaps, PlayUndo } from "./PlayFrame";
import { PLAY_ICONS } from "./playIcons";

/**
 * The middle of the playing screen for tennis and padel (TASK-552 part
 * N1): the games of the set on, large, with the sets before under them;
 * the points of the game in two halves, «Us» and «Them», one point each
 * touch; «Undo»; the four taps. Paused, nothing counts until «Resume».
 * With a screen reader the score is said after each change.
 */

const KIND_ICONS: Record<TennisKind, (typeof PLAY_ICONS)[keyof typeof PLAY_ICONS]> = {
  ace: PLAY_ICONS.target,
  double_fault: PLAY_ICONS.twoBalls,
  winner: PLAY_ICONS.zap,
  error: PLAY_ICONS.cross,
};

/** The height of a point's line, as tall for a number as for «Advantage»,
 * so nothing jumps; and the one of a card too low for it (a small phone). */
const POINT_BOX = fontSize.hero + space.xxl + space.lg;
const LOW_POINT_BOX = fontSize.display + space.sm;

/** A side's name over its points, at the largest the name grows. */
const heightWith = (box: number) =>
  box + Math.ceil(fontSize.heading * PLAY_TEXT_GROWS * 1.3) + space.xs;

const SIDES = ["us", "them"] as const;

/** «Us: 30, Them: 15. Set 2: 4–3», or the sets once the match is over. */
export function spokenScore(match: TennisUnderWay): string {
  const phase = tennisPhaseOf(match);
  if (phase.kind !== "set") {
    return setsLine(playedSets(match));
  }
  const set = match.sets[phase.number - 1];
  const points = SIDES.map(
    (side) => `${t(SIDE_LABELS[side])}: ${pointText(match, side)}`,
  );
  return `${points.join(", ")}. ${setText(phase.number)}: ${set.us}–${set.them}`;
}

export function TennisPlay({
  match,
  update,
  now = Date.now,
  paused = false,
}: {
  match: TennisUnderWay;
  update: (change: (match: TennisUnderWay) => TennisUnderWay) => void;
  now?: () => number;
  paused?: boolean;
}) {
  const phase = tennisPhaseOf(match);
  const current = phase.kind === "set" ? match.sets[phase.number - 1] : null;
  const before = playedSets(match).filter((one) => one !== current);
  const spoken = spokenScore(match);
  const said = useRef(spoken);
  useEffect(() => {
    if (said.current !== spoken) {
      said.current = spoken;
      AccessibilityInfo.announceForAccessibility(spoken);
    }
  }, [spoken]);
  const closed = paused || current === null;
  const [low, setLow] = useState(false);
  return (
    <>
      <View style={styles.score} testID="play-score">
        <Text
          style={styles.games}
          maxFontSizeMultiplier={PLAY_TEXT_GROWS}
          numberOfLines={1}
          adjustsFontSizeToFit
          testID="play-games"
        >
          {current === null ? setsLine(before) : `${current.us}–${current.them}`}
        </Text>
        {phase.kind === "set" && (
          <Text
            style={styles.sets}
            maxFontSizeMultiplier={PLAY_TEXT_GROWS}
            numberOfLines={1}
            testID="play-sets"
          >
            <Text style={styles.setOn}>
              {[
                setText(phase.number),
                ...(isTieBreak(match) ? [t("Tie-break")] : []),
              ].join(" · ")}
            </Text>
            {before.length > 0 && `   ${setsLine(before)}`}
          </Text>
        )}
      </View>
      <View
        style={[styles.card, closed && styles.off]}
        onLayout={(event) =>
          setLow(event.nativeEvent.layout.height < heightWith(POINT_BOX))
        }
        testID="play-card"
      >
        {SIDES.map((side) => {
          const label = t(SIDE_LABELS[side]);
          const points = current === null ? "–" : pointText(match, side);
          return (
            <Pressable
              key={side}
              style={({ pressed }) => [
                styles.half,
                side === "us" ? styles.us : styles.them,
                pressed && styles.pressed,
              ]}
              disabled={closed}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${points}`}
              accessibilityState={{ disabled: closed }}
              onPress={() => update((was) => tennisPoint(was, side, now()))}
              testID={`play-point-${side}`}
            >
              <View style={styles.halfIn}>
                <Text
                  style={[styles.sideText, side === "us" ? styles.onUs : styles.onThem]}
                  maxFontSizeMultiplier={PLAY_TEXT_GROWS}
                >
                  {label}
                </Text>
                <View style={[styles.pointBox, low && styles.lowBox]}>
                  <Text
                    style={[
                      // «Advantage» is a word: smaller than the numbers.
                      points.length > 2 ? styles.word : styles.points,
                      low && points.length <= 2 && styles.lowPoints,
                      side === "us" ? styles.onUs : styles.onThem,
                    ]}
                    allowFontScaling={false}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {points}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
      <PlayUndo
        onPress={() => update(tennisUndoLast)}
        disabled={paused || match.steps.length === 0}
      />
      <PlayTaps
        disabled={paused || !tennisCanAdd(match)}
        taps={TENNIS_KINDS.map((kind) => ({
          key: kind,
          label: t(TENNIS_LABELS[kind]),
          icon: KIND_ICONS[kind],
          count: tennisCountOf(match, kind),
          onPress: () => update((was) => tennisTap(was, kind, now())),
        }))}
      />
    </>
  );
}

const styles = StyleSheet.create({
  score: {
    alignItems: "center",
  },
  games: {
    color: color.text,
    fontSize: fontSize.display + space.md,
    fontWeight: fontWeight.semibold,
    letterSpacing: font.display.letterSpacing,
    fontVariant: ["tabular-nums"],
  },
  sets: {
    color: color.textMuted,
    fontSize: fontSize.input,
    fontVariant: ["tabular-nums"],
  },
  setOn: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  // One card in two halves: as tall as the phone leaves.
  card: {
    flexGrow: 1,
    minHeight: heightWith(LOW_POINT_BOX),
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
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
  },
  us: {
    backgroundColor: color.accent,
  },
  them: {
    backgroundColor: color.surfaceRaised,
  },
  onUs: {
    color: color.onAccent,
  },
  onThem: {
    color: color.text,
  },
  sideText: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.medium,
  },
  pointBox: {
    alignSelf: "stretch",
    height: POINT_BOX,
    alignItems: "center",
    justifyContent: "center",
  },
  points: {
    textAlign: "center",
    fontSize: fontSize.hero + space.xxl,
    fontWeight: fontWeight.semibold,
    letterSpacing: font.display.letterSpacing * space.xs,
    fontVariant: ["tabular-nums"],
  },
  lowBox: {
    height: LOW_POINT_BOX,
  },
  lowPoints: {
    fontSize: fontSize.display + space.xs,
  },
  word: {
    textAlign: "center",
    fontSize: fontSize.display - space.xs,
    fontWeight: fontWeight.semibold,
  },
  off: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
