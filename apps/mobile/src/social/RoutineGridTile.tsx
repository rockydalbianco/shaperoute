import type { StretchRoutinePosted } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { PoseFigure } from "../stretch/CategoryTile";
import { routineExercises } from "../stretch/routineItems";
import { color, font, fontWeight, radius, space } from "../theme/tokens";

export const ROUTINE_GRID_TILE_TEST_ID = "routine-grid-tile";

/** How many figures the cell shows: the first exercises, as the Feed's
 * tile shows five. */
export const GRID_FIGURES = 3;

type Props = {
  routine: StretchRoutinePosted;
  /** The side of the square. */
  size: number;
};

/** The room around the tile's words and its figures. */
const PAD = space.sm;
/** Between two figures. */
const FIGURE_GAP = 2;

/**
 * What a stretching routine posted shows in a grid of drawings, where a run
 * has its line (TASK-466 part EC, as a gym plan's PlanGridTile): «Stretching
 * routine», the routine's name and the figures of its first exercises, still,
 * as in its tile of the Feed. Only the exercises this version knows have a
 * figure. A screen reader hears the cell's words, not the tile's.
 */
export function RoutineGridTile({ routine, size }: Props) {
  const { exercises } = routineExercises(routine.items);
  const side = Math.max(
    8,
    (size - 2 * PAD - (GRID_FIGURES - 1) * FIGURE_GAP) / GRID_FIGURES,
  );
  return (
    <View
      style={[styles.tile, { width: size, height: size }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={ROUTINE_GRID_TILE_TEST_ID}
    >
      {/* Long in some languages («Routine di stretching»): on two lines,
          not cut; the name then keeps one. */}
      <Text style={styles.kind} numberOfLines={2}>
        {t("Stretching routine")}
      </Text>
      <Text style={styles.name} numberOfLines={2}>
        {routine.name}
      </Text>
      <View style={styles.figures}>
        {exercises.slice(0, GRID_FIGURES).map((exercise, i) => (
          <View
            key={i}
            style={[styles.figure, { width: side, height: side }]}
            testID="routine-grid-figure"
          >
            <PoseFigure exercise={exercise} height={side} still />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    justifyContent: "space-between",
    padding: PAD,
    borderRadius: radius.md,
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
  figures: {
    flexDirection: "row",
    gap: FIGURE_GAP,
  },
  figure: {
    alignItems: "center",
    justifyContent: "center",
  },
});
