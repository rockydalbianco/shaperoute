import { StyleSheet, View } from "react-native";

import { color, type Palette, radius, space } from "../theme/tokens";

/**
 * How a hole went, in a colour (TASK-552 part C9, the user's choice of
 * 2026-12-25): green for a birdie or better, blue for a par, orange for a
 * bogey, red for a double bogey or worse. The colour is never alone: the
 * strokes and the names of the counts say the same.
 */
export type GolfResult = "birdie" | "par" | "bogey" | "double";

/** The result of a hole; none before a stroke, or without its par: such a
 * hole is not counted either (`playedHoles`). */
export function golfResultOf(strokes: number, par: number | null): GolfResult | null {
  if (par === null || strokes < 1) {
    return null;
  }
  const over = strokes - par;
  return over < 0 ? "birdie" : over === 0 ? "par" : over === 1 ? "bogey" : "double";
}

/**
 * The colours of the results in `palette`. Each is read as words on the page
 * and on a card, in every tone. Not `hue.orange` and `hue.blue`: the
 * black-and-yellow look makes one yellow of the two, and a bogey would look
 * like a par.
 */
export function golfColoursIn(palette: Palette): Record<GolfResult, string> {
  return {
    birdie: palette.food,
    par: palette.protein,
    bogey: palette.weather.sun,
    double: palette.error,
  };
}

export const golfColours = golfColoursIn(color);

type Props = {
  birdies: number;
  pars: number;
  bogeys: number;
  doubles?: number;
  /** All the holes played: those not in the counts are drawn in grey. */
  played?: number;
};

/** The holes as a bar, a piece a result as long as its share; nothing
 * before the first hole. A screen reader has the counts under it. */
export function GolfResultBar({ birdies, pars, bogeys, doubles = 0, played }: Props) {
  const counted = birdies + pars + bogeys + doubles;
  const pieces = [
    { key: "birdie", count: birdies, colour: golfColours.birdie },
    { key: "par", count: pars, colour: golfColours.par },
    { key: "bogey", count: bogeys, colour: golfColours.bogey },
    { key: "double", count: doubles, colour: golfColours.double },
    { key: "other", count: (played ?? counted) - counted, colour: color.borderStrong },
  ].filter(({ count }) => count > 0);
  if (pieces.length === 0) {
    return null;
  }
  return (
    <View
      style={styles.bar}
      testID="golf-bar"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {pieces.map(({ key, count, colour }) => (
        <View
          key={key}
          style={[styles.piece, { flex: count, backgroundColor: colour }]}
          testID={`golf-bar-${key}`}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: space.md,
    flexDirection: "row",
    gap: space.xs / 2,
    marginVertical: space.xs,
  },
  piece: {
    borderRadius: radius.sm,
  },
});
