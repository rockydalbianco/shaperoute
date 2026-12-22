import { StyleSheet, Text, View } from "react-native";

import { color, font, fontWeight, space } from "../theme/tokens";

/**
 * How large the number is: `small` in a row of four on a card, `regular` in
 * a row of numbers, `large` where one leads a card, `hero` for the number
 * people look for on a page.
 */
export type StatSize = "small" | "regular" | "large" | "hero";

/**
 * How far a number too long for its place may shrink before it is cut:
 * never below the size of its name.
 */
export const STAT_SHRINK = 0.75;

/**
 * Above and below the two smaller numbers, in place of their text style's
 * fixed line: with it they are as high as that line was.
 */
export const STAT_PAD = 1;

type Props = {
  /** What the number is: «Distance». Already in the app's language. */
  label: string;
  /** The number as it is read, written with its unit: «8.42 km». */
  value: string;
  size?: StatSize;
  /**
   * The number's colour where it is a datum with one of its own, as the
   * calories' red; the text's unless told.
   */
  colour?: string;
  /** In the middle of its place; at its start unless told. */
  centred?: boolean;
  testID?: string;
};

/**
 * A number with its name (TASK-666 part B, ADR-0485; the user's choice of
 * 2026-12-22: titles and numbers bold): the name small and quiet above, the
 * number bold under it, its figures as wide as each other so a row of them
 * lines up. One line: a number too long for its place shrinks a little
 * before it is cut. A screen reader hears the two as one, «Distance:
 * 8.42 km», as it does for the boxes of a post.
 *
 * The number has no fixed line height (TASK-474, `feed/SummaryBoxes`): iOS
 * shrinks a text that does not fit its box, and a fixed line never fits a
 * box a hair shorter than it, so every number went to its smallest.
 */
export function StatBlock({
  label,
  value,
  size = "regular",
  colour = color.text,
  centred = false,
  testID,
}: Props) {
  return (
    <View
      style={[styles.block, centred && styles.centred]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      testID={testID}
    >
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[styles.value, sizes[size], { color: colour }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={STAT_SHRINK}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.xs,
    flexShrink: 1,
  },
  centred: {
    alignItems: "center",
  },
  label: {
    ...font.detail,
    color: color.textMuted,
  },
  value: {
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
});

// The size and the tracking of the app's text styles, without their line.
const sizes = StyleSheet.create({
  small: {
    fontSize: font.cardTitle.fontSize,
    letterSpacing: font.cardTitle.letterSpacing,
    paddingVertical: STAT_PAD,
  },
  regular: {
    fontSize: font.heading.fontSize,
    letterSpacing: font.heading.letterSpacing,
    paddingVertical: STAT_PAD,
  },
  large: {
    fontSize: font.title.fontSize,
    letterSpacing: font.title.letterSpacing,
  },
  hero: {
    fontSize: font.display.fontSize,
    letterSpacing: font.display.letterSpacing,
  },
});
