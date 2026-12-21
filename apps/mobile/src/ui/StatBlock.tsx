import { StyleSheet, Text, View } from "react-native";

import { color, font, fontWeight, space } from "../theme/tokens";

/**
 * How large the number is: `regular` in a row of numbers, `large` where one
 * leads a card, `hero` for the number people look for on a page.
 */
export type StatSize = "regular" | "large" | "hero";

/** How far a number too long for its place may shrink before it is cut. */
export const STAT_SHRINK = 0.7;

type Props = {
  /** What the number is: «Distance». Already in the app's language. */
  label: string;
  /** The number as it is read, written with its unit: «8.42 km». */
  value: string;
  size?: StatSize;
  /** In the middle of its place; at its start unless told. */
  centred?: boolean;
  testID?: string;
};

/**
 * A number with its name (TASK-666 part B, ADR-0485; the user's choice of
 * 2026-12-22: titles and numbers bold): the name small and quiet above, the
 * number bold under it, its figures as wide as each other so a row of them
 * lines up. One line: a number too long for its place shrinks a little
 * before it is cut. Screen readers are told the name and the number as one
 * thing.
 */
export function StatBlock({
  label,
  value,
  size = "regular",
  centred = false,
  testID,
}: Props) {
  return (
    <View style={[styles.block, centred && styles.centred]} accessible testID={testID}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[styles.value, sizes[size]]}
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
    color: color.text,
    fontVariant: ["tabular-nums"],
  },
});

// The app's text styles, each with the number's weight over its own.
const sizes = StyleSheet.create({
  regular: { ...font.heading, fontWeight: fontWeight.bold },
  large: { ...font.title, fontWeight: fontWeight.bold },
  hero: { ...font.display, fontWeight: fontWeight.bold },
});
