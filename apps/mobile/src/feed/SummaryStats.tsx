import { StyleSheet, View } from "react-native";

import { color, space } from "../theme/tokens";
import { StatBlock } from "../ui/StatBlock";
import type { PostRow } from "./postSections";

/**
 * The summary of a post in the black-and-yellow look (TASK-666 part C1,
 * ADR-0485; the board of «Feed» the user approved on 2026-12-22): in a row,
 * each number bold under its name, straight on the card. No boxes: the
 * numbers themselves are what the eye finds. Shown by `SummaryBoxes` while
 * the look is on, with what it is given and where it stood.
 *
 * A row of four has its numbers as big as a row of three (TASK-474): the
 * size is the one that fits four. The calories stay red wherever they are
 * (TASK-424 part C3).
 */
export function SummaryStats({ rows }: { rows: readonly PostRow[] }) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <View style={styles.row} testID="feed-summary">
      {rows.map((row) => (
        <View key={row.label} style={styles.cell}>
          <StatBlock
            label={row.label}
            value={row.value}
            size="small"
            colour={row.energy ? color.energy : undefined}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Where the boxes' row was: the card around it does not move.
  row: {
    flexDirection: "row",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
  },
  // As wide each, so the numbers of two cards line up one under the other.
  cell: {
    flex: 1,
  },
});
