import { StyleSheet, Text, View } from "react-native";

import { BLACK_YELLOW_ON } from "../theme/blackYellow";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { tintOver } from "../ui/tint";
import type { PostRow } from "./postSections";
import { SummaryStats } from "./SummaryStats";

/**
 * The summary of a post in the card of «Feed» (TASK-410 part F), in a row:
 * each value over what it is, as the page of the post shows them. A screen
 * reader hears each as «Distance: 5.20 km». Each in a box with the veil of
 * the Feed's sand (TASK-523 F2, the user's choice 20), here and on the
 * post's page; the rest of the post stays a neutral card.
 */
export function SummaryBoxes({ rows }: { rows: readonly PostRow[] }) {
  // The black-and-yellow look has its own (TASK-666 part C1, ADR-0485).
  if (BLACK_YELLOW_ON) {
    return <SummaryStats rows={rows} />;
  }
  if (rows.length === 0) {
    return null;
  }
  return (
    <View style={styles.row} testID="feed-summary">
      {rows.map((row) => (
        <View
          key={row.label}
          style={styles.box}
          accessible
          accessibilityLabel={`${row.label}: ${row.value}`}
        >
          <Text
            style={[styles.value, row.energy && styles.energy]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={MIN_VALUE_SCALE}
          >
            {row.value}
          </Text>
          <Text style={styles.label} numberOfLines={1}>
            {row.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * How small a value may get to fit its box before it is cut: never below
 * the size of its label (TASK-474).
 */
export const MIN_VALUE_SCALE = 0.8;

/** Above and below a value, in place of the 22 pt line of `font.body`. */
export const VALUE_PAD = 2;

/** The boxes' veil: the Feed's sand over the card (`ui/tint`). */
export const SUMMARY_VEIL = tintOver(color.section.feed, color.surface);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
  },
  box: {
    flex: 1,
    gap: 2,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.lg,
    backgroundColor: SUMMARY_VEIL,
  },
  // No fixed line height (TASK-474): iOS shrinks a value that does not fit
  // its box, and a fixed line never fits a box a hair shorter than it — a
  // row of four, 39.9999 pt high — so every value went to its smallest.
  // The 15 pt line is 17.9 pt high: `VALUE_PAD` above and below keeps the
  // row as high as with the 22 pt line, and the number where it was.
  value: {
    fontSize: fontSize.body,
    paddingVertical: VALUE_PAD,
    color: color.text,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  // The calories, in red wherever they are (TASK-424 part C3).
  energy: {
    color: color.energy,
  },
  label: {
    ...font.detail,
    color: color.textMuted,
  },
});
