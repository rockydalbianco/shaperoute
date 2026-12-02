import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import {
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  runTileFaceOf,
  runTileThemes,
  space,
} from "../theme/tokens";
import { markTileGuideSeen, TILE_GUIDE_STEPS, tileGuideSeen } from "./tileGuideSteps";

/**
 * The guide of the tiles (TASK-528 part C): a card over the tiles the first
 * time «Data» is opened, three steps with «Next tip», «Skip» and «Got it».
 * It covers nothing: the numbers stay readable under it, and a run goes on.
 * Each step in a colour of the first theme, as the tiles it speaks of.
 */
export function TileGuide() {
  const [step, setStep] = useState<number | null>(() => (tileGuideSeen() ? null : 0));
  if (step === null) {
    return null;
  }
  const end = () => {
    markTileGuideSeen();
    setStep(null);
  };
  const last = step === TILE_GUIDE_STEPS.length - 1;
  const face = runTileFaceOf(runTileThemes.aurora[step % runTileThemes.aurora.length]);
  const { title, text } = TILE_GUIDE_STEPS[step];
  return (
    <View
      style={[styles.card, { backgroundColor: face.fill, borderColor: face.rim }]}
      testID="tile-guide"
      accessibilityRole="summary"
    >
      <Text style={[styles.count, { color: face.label }]}>
        {t("{n} of {total}", {
          n: String(step + 1),
          total: String(TILE_GUIDE_STEPS.length),
        })}
      </Text>
      <Text style={[styles.title, { color: face.value }]} accessibilityRole="header">
        {t(title)}
      </Text>
      <Text style={[styles.text, { color: face.value }]}>{t(text)}</Text>
      <View style={styles.buttons}>
        {!last && (
          <Pressable
            onPress={end}
            style={styles.button}
            accessibilityRole="button"
            testID="tile-guide-skip"
          >
            <Text style={[styles.skip, { color: face.label }]}>{t("Skip")}</Text>
          </Pressable>
        )}
        <Pressable
          onPress={last ? end : () => setStep(step + 1)}
          style={[styles.button, { backgroundColor: face.value }]}
          accessibilityRole="button"
          testID="tile-guide-next"
        >
          <Text style={[styles.nextText, { color: face.fill }]}>
            {last ? t("Got it") : t("Next tip")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  count: {
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  title: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  text: {
    fontSize: fontSize.body,
  },
  buttons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space.sm,
    marginTop: space.sm,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
  },
  skip: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  nextText: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
});
