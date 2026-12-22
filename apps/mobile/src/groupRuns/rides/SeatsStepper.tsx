import { type AccessibilityActionEvent, StyleSheet, Text, View } from "react-native";

import { t } from "../../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { MAX_SEATS } from "./ridesApi";
import { seatsLabel } from "./ridesText";

type Props = {
  value: number;
  /** 1 for a first offer, 0 («Full») when changing one (the user's D2). */
  least: number;
  onChange: (seats: number) => void;
  testID: string;
};

/**
 * «Free seats» with «−» and «+» on the screen, each 44 pt; for a screen
 * reader one adjustable element, «Free seats» and «3 seats», moved a seat by
 * swiping up or down, as the start time of the outing's form (TASK-541).
 * The value wraps with large text.
 */
export function SeatsStepper({ value, least, onChange, testID }: Props) {
  const less = () => onChange(Math.max(least, value - 1));
  const more = () => onChange(Math.min(MAX_SEATS, value + 1));
  const act = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === "increment") {
      more();
    } else if (event.nativeEvent.actionName === "decrement") {
      less();
    }
  };
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{t("Free seats")}</Text>
      <View
        style={styles.stepper}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t("Free seats")}
        accessibilityValue={{
          text: seatsLabel(value),
          min: least,
          max: MAX_SEATS,
          now: value,
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={act}
        accessibilityLiveRegion="polite"
        testID={testID}
      >
        <Tap
          style={[styles.step, value <= least && styles.off]}
          onPress={less}
          disabled={value <= least}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          testID={`${testID}-less`}
        >
          <Text style={styles.stepText}>−</Text>
        </Tap>
        <Text style={styles.value} testID={`${testID}-value`}>
          {seatsLabel(value)}
        </Text>
        <Tap
          style={[styles.step, value >= MAX_SEATS && styles.off]}
          onPress={more}
          disabled={value >= MAX_SEATS}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          testID={`${testID}-more`}
        >
          <Text style={styles.stepText}>+</Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.xs,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  step: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  off: {
    opacity: 0.4,
  },
  stepText: {
    color: color.text,
    fontSize: fontSize.title,
  },
  value: {
    flex: 1,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
