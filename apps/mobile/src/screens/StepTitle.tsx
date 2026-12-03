import { StyleSheet, Text, View } from "react-native";

import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { inkOnFilled } from "../route/DrawKinds";

/** The side of the number's circle. */
const NUMBER_SIZE = 22;

/**
 * A section of «Draw» as a step (TASK-361): «1 START», «2 WHAT YOU DRAW»,
 * «3 DISTANCE», so the screen reads in order, top to bottom. A header for
 * a screen reader, with its number. With `colour` (a section's, TASK-523
 * part D) the circle is filled with it and the number is dark or light on
 * it, as stands out more; without, grey as before.
 */
export function StepTitle({
  number,
  label,
  colour,
}: {
  number: number;
  label: string;
  colour?: string;
}) {
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${number}. ${label}`}
    >
      <View
        style={[
          styles.circle,
          colour !== undefined && { backgroundColor: colour, borderColor: colour },
        ]}
        testID="step-circle"
      >
        <Text
          style={[
            styles.number,
            colour !== undefined && { color: inkOnFilled(colour) },
          ]}
        >
          {number}
        </Text>
      </View>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  // Not yellow: the number orders, it does not ask to be pressed.
  circle: {
    width: NUMBER_SIZE,
    height: NUMBER_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  number: {
    color: color.text,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.bold,
  },
  // As the labels of «Draw», a step brighter: textMuted is 7:1.
  label: {
    color: color.textMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1.2,
  },
});
