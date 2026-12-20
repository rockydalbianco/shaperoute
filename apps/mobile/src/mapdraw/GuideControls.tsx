import { Pressable, StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../i18n";
import { Segmented } from "../screens/Segmented";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { GUIDE_OPACITIES, type GuideOpacity, type GuideState } from "./guide";

// How much of the photo shows, as the switch says it; translated where
// shown, with t().
const STRENGTHS = ["faint", "medium", "strong"] as const;
type Strength = (typeof STRENGTHS)[number];
const LABELS: Record<Strength, string> = {
  faint: tLater("Faint@@guide"),
  medium: tLater("Medium@@guide"),
  strong: tLater("Strong@@guide"),
};
const opacityOf = (strength: Strength): GuideOpacity =>
  GUIDE_OPACITIES[STRENGTHS.indexOf(strength)];
const strengthOf = (opacity: GuideOpacity): Strength =>
  STRENGTHS[Math.max(0, GUIDE_OPACITIES.indexOf(opacity))];

/**
 * «Trace a photo» under the map of «Draw on the map» (TASK-347 part E3, the
 * user's choice of 2026-12-04): a photo from the library, see-through over
 * the map, to trace with «Draw» and «Line». With it: «Move the photo» —
 * the fingers move and size it — or «Done», how much of it shows, and
 * «Remove photo». It stays on the phone.
 */
export function GuideControls({
  guide,
  choose,
  adjust,
  show,
  remove,
  failed,
}: GuideState) {
  if (guide === null) {
    return (
      <View style={styles.box} testID="map-guide">
        <Pressable
          style={styles.button}
          onPress={choose}
          accessibilityRole="button"
          accessibilityHint={t("The photo stays on your phone.")}
          testID="guide-choose"
        >
          <Text style={styles.buttonText}>{t("Trace a photo")}</Text>
        </Pressable>
        {failed ? (
          <Text style={styles.problem}>{t("That photo could not be opened.")}</Text>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.box} testID="map-guide">
      <View style={styles.row}>
        <Pressable
          style={[styles.button, guide.adjusting && styles.on]}
          onPress={() => adjust(!guide.adjusting)}
          accessibilityRole="button"
          accessibilityState={{ selected: guide.adjusting }}
          testID="guide-adjust"
        >
          <Text style={[styles.buttonText, guide.adjusting && styles.onText]}>
            {guide.adjusting ? t("Done") : t("Move the photo")}
          </Text>
        </Pressable>
        <View style={styles.gap} />
        <Pressable
          style={styles.button}
          onPress={remove}
          accessibilityRole="button"
          testID="guide-remove"
        >
          <Text style={styles.buttonText}>{t("Remove photo")}</Text>
        </Pressable>
      </View>
      <Segmented
        options={STRENGTHS.map((value) => ({ value, label: t(LABELS[value]) }))}
        value={strengthOf(guide.opacity)}
        onChange={(strength) => show(opacityOf(strength))}
        oneLine
      />
      <Text style={styles.note}>
        {guide.adjusting
          ? t("One finger drags the photo, two resize it.")
          : t("Trace the photo with Draw or Line. It stays on your phone.")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  gap: {
    flex: 1,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  on: {
    backgroundColor: color.text,
    borderColor: color.text,
  },
  buttonText: {
    color: color.text,
    fontWeight: fontWeight.bold,
  },
  onText: {
    color: color.background,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
});
