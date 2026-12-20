import { StyleSheet, Text, View } from "react-native";

import { GYM } from "../sports/gym";
import { color, fontSize, radius } from "../theme/tokens";
import { ExerciseFigure } from "./ExerciseFigure";
import { moveOf } from "./moves";

/** The side of an exercise's figure, and of the square it sits in. */
const FIGURE = 40;
export const FIGURE_BOX = 52;

/**
 * An exercise's moving figure in its rounded square (TASK-620, ADR-0474):
 * beside each exercise of the summary in the Feed (part A) and of the list
 * of a workout (part B). Still with «Reduce Motion» (ExerciseFigure's own),
 * or with `still`; 🏋️ for an exercise the runner named, which has no move.
 * Only a picture: the name beside it says it all.
 */
export function ExerciseFigureBox({
  exercise,
  still = false,
}: {
  /** Its key in the catalog; none for one the runner named. */
  exercise: string | undefined;
  still?: boolean;
}) {
  const move = exercise === undefined ? null : moveOf(exercise);
  return (
    <View
      style={styles.box}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={
        move === null
          ? "gym-figure-none"
          : still
            ? "gym-figure-still"
            : "gym-figure-moving"
      }
    >
      {move === null ? (
        <Text style={styles.emoji}>{GYM.emoji}</Text>
      ) : (
        <ExerciseFigure move={move} size={FIGURE} still={still} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: FIGURE_BOX,
    height: FIGURE_BOX,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  emoji: {
    fontSize: fontSize.heading,
  },
});
