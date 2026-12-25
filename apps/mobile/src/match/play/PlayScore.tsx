import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../../i18n";
import { color, font, fontSize, fontWeight, radius, space } from "../../theme/tokens";
import { SIDE_LABELS } from "../tennisText";
import type { Side } from "./liveScore";
import { PLAY_TEXT_GROWS } from "./PlayFrame";

/**
 * The score on the playing screen (TASK-552 part N): where the match is,
 * large, with a line under it, and the card in two halves, «Us» and
 * «Them», to touch without looking.
 */

export const SIDES = ["us", "them"] as const;

/** The height of a point's line, as tall for a number as for a word, so
 * nothing jumps; and the one of a card too low for it (a small phone). */
export const POINT_BOX = fontSize.hero + space.xxl + space.lg;
export const LOW_POINT_BOX = fontSize.display + space.sm;

/** A side's name over its points, at the largest the name grows. */
export const heightWith = (box: number) =>
  box + Math.ceil(fontSize.heading * PLAY_TEXT_GROWS * 1.3) + space.xs;

/** With a screen reader, the score said after each change. */
export function useSpokenScore(spoken: string): void {
  const said = useRef(spoken);
  useEffect(() => {
    if (said.current !== spoken) {
      said.current = spoken;
      AccessibilityInfo.announceForAccessibility(spoken);
    }
  }, [spoken]);
}

/** «4–3» over «Set 3   6-4 3-6»; «18'» over «1st half». */
export function PlayHead({
  big,
  strong,
  rest,
}: {
  big: string;
  strong: string | null;
  rest: string;
}) {
  return (
    <View style={styles.score} testID="play-score">
      <Text
        style={styles.big}
        maxFontSizeMultiplier={PLAY_TEXT_GROWS}
        numberOfLines={1}
        adjustsFontSizeToFit
        testID="play-games"
      >
        {big}
      </Text>
      {strong !== null && (
        <Text
          style={styles.rest}
          maxFontSizeMultiplier={PLAY_TEXT_GROWS}
          numberOfLines={1}
          testID="play-sets"
        >
          <Text style={styles.strong}>{strong}</Text>
          {rest !== "" && `   ${rest}`}
        </Text>
      )}
    </View>
  );
}

/** A side's name and its points; `low` where the card has no room. */
export function SidePoints({
  side,
  label = t(SIDE_LABELS[side]),
  points,
  low,
  word = false,
  second = false,
}: {
  side: Side;
  /** In place of «Us» and «Them»: golf's stroke and putt. */
  label?: string;
  points: string;
  low: boolean;
  /** «Advantage» is a word: smaller than the numbers. */
  word?: boolean;
  /** Less than the other half: the putts beside the strokes. */
  second?: boolean;
}) {
  const ink = side === "us" ? styles.onUs : styles.onThem;
  return (
    <>
      <Text style={[styles.sideText, ink]} maxFontSizeMultiplier={PLAY_TEXT_GROWS}>
        {label}
      </Text>
      <View style={[styles.pointBox, low && styles.lowBox]}>
        <Text
          style={[
            word ? styles.word : styles.points,
            second && styles.secondPoints,
            low && !word && styles.lowPoints,
            ink,
          ]}
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {points}
        </Text>
      </View>
    </>
  );
}

/** The two halves, one more to the side touched. */
export function PlayCard({
  pointsOf,
  isWord = () => false,
  closed,
  onPoint,
}: {
  pointsOf: (side: Side) => string;
  isWord?: (side: Side) => boolean;
  closed: boolean;
  onPoint: (side: Side) => void;
}) {
  const [low, setLow] = useState(false);
  return (
    <View
      style={[styles.card, closed && styles.off]}
      onLayout={(event) =>
        setLow(event.nativeEvent.layout.height < heightWith(POINT_BOX))
      }
      testID="play-card"
    >
      {SIDES.map((side) => (
        <Pressable
          key={side}
          style={({ pressed }) => [
            styles.half,
            side === "us" ? styles.us : styles.them,
            pressed && styles.pressed,
          ]}
          disabled={closed}
          accessibilityRole="button"
          accessibilityLabel={`${t(SIDE_LABELS[side])}: ${pointsOf(side)}`}
          accessibilityState={{ disabled: closed }}
          onPress={() => onPoint(side)}
          testID={`play-point-${side}`}
        >
          <View style={styles.halfIn}>
            <SidePoints
              side={side}
              points={pointsOf(side)}
              word={isWord(side)}
              low={low}
            />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  score: {
    alignItems: "center",
  },
  big: {
    color: color.text,
    fontSize: fontSize.display + space.md,
    fontWeight: fontWeight.semibold,
    letterSpacing: font.display.letterSpacing,
    fontVariant: ["tabular-nums"],
  },
  rest: {
    color: color.textMuted,
    fontSize: fontSize.input,
    fontVariant: ["tabular-nums"],
  },
  strong: {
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
  secondPoints: {
    fontSize: fontSize.hero,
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
