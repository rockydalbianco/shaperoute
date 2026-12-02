import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { glassRaise } from "../../ui/glassRaise";
import { useGlassMode } from "../../ui/useGlassMode";
import { type PostResult, type PostRun, resultName, resultValue } from "../postRun";

type Props = {
  run: PostRun;
  /** The numbers the run has, in the post's order. */
  results: readonly PostResult[];
  shown: readonly PostResult[];
  onToggle: (result: PostResult) => void;
};

/**
 * «Numbers» of the poster (TASK-529, ADR-0425): each number the run has,
 * its name small over its value as Fitness writes them, on or off. The
 * climb is among them only when the run has one (the user's choice). Each
 * stands out of the glass as the chips do (TASK-469, ADR-0383).
 */
export function NumbersPanel({ run, results, shown, onToggle }: Props) {
  const chipRaise = glassRaise(useGlassMode());
  return (
    <View style={styles.row} testID="share-panel-numbers">
      {results.map((result) => {
        const on = shown.includes(result);
        return (
          <Pressable
            key={result}
            style={[styles.chip, chipRaise, on && styles.chipOn]}
            onPress={() => onToggle(result)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={resultName(result)}
            testID={`share-number-${result}`}
          >
            <Text style={styles.name}>{resultName(result)}</Text>
            <Text style={[styles.value, on && styles.valueOn]} numberOfLines={1}>
              {resultValue(run, result)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    flexGrow: 1,
    flexBasis: "45%",
    minHeight: MIN_TAP_SIZE + space.md,
    justifyContent: "center",
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
  },
  chipOn: {
    borderColor: color.text,
    backgroundColor: color.surfaceRaised,
  },
  name: {
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.medium,
  },
  value: {
    color: color.textMuted,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  valueOn: {
    color: color.text,
  },
});
