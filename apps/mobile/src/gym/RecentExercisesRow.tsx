import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { exerciseName } from "./catalog";
import { ExerciseFigureBox, FIGURE_BOX } from "./ExerciseFigureBox";
import { historyKey } from "./exerciseHistory";
import type { Entry } from "./setKinds";

/** The width of a tile: its figure's square and room for the name, which in
 * three lines, as in the grid, is whole for nearly every exercise. */
const TILE = FIGURE_BOX + space.xxl + space.lg;

/**
 * «Recent» over the groups of «+ Exercise» (TASK-653): the
 * exercises of the last four weeks (recentExercises.ts), small tiles in one
 * line that slides sideways. A touch adds the exercise at once, as a tile of
 * the grid does. The figures are still: the groups under them move. Nothing
 * at all, no title and no gap, when there is none.
 */
export function RecentExercisesRow({
  entries,
  language,
  onPick,
}: {
  entries: readonly Entry[];
  language: Language;
  onPick: (entry: Entry) => void;
}) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <View style={styles.box} testID="recent-exercises">
      <Text style={styles.title} accessibilityRole="header">
        {t("Recent@@exercises")}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.row}
      >
        {entries.map((entry) => (
          <Pressable
            key={historyKey(entry)}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            onPress={() => onPick(entry)}
            accessibilityRole="button"
            testID={`recent-${historyKey(entry)}`}
          >
            <ExerciseFigureBox
              exercise={"exercise" in entry ? entry.exercise : undefined}
              still
            />
            <Text style={styles.name} numberOfLines={3}>
              {exerciseName(entry, language)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    marginBottom: space.lg,
  },
  title: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  row: {
    gap: space.sm,
  },
  tile: {
    width: TILE,
    alignItems: "center",
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.md,
  },
  name: {
    color: color.text,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.7,
  },
});
