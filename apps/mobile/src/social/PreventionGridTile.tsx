import type { PreventionDone } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { PREVENTION_TITLE, ZONE_NAMES } from "../prevention/texts";
import { color, font, fontWeight, radius, space } from "../theme/tokens";

export const PREVENTION_GRID_TILE_TEST_ID = "prevention-grid-tile";

type Props = {
  /** What the post says was done, as `preventionOfPost` reads it. */
  done: PreventionDone;
  /** The side of the square. */
  size: number;
};

/**
 * A «Prevention» routine posted, in the grid of a profile (TASK-634 part
 * D): «Prevention» and the zone, as a recipe's cell has its name. The cell
 * around it says the same aloud.
 */
export function PreventionGridTile({ done, size }: Props) {
  return (
    <View
      style={[styles.tile, { width: size, height: size }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={PREVENTION_GRID_TILE_TEST_ID}
    >
      <View style={styles.words}>
        <Text style={styles.kind} numberOfLines={1}>
          {t(PREVENTION_TITLE)}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {t(ZONE_NAMES[done.zone])}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    overflow: "hidden",
    justifyContent: "flex-end",
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  words: {
    padding: space.sm,
    backgroundColor: color.surfaceRaised,
  },
  kind: {
    ...font.detail,
    color: color.textMuted,
  },
  name: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
});
