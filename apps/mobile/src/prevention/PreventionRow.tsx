import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { color, font, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { PreventionPage } from "./PreventionPage";
import { PREVENTION_LINE, PREVENTION_TITLE } from "./texts";

/**
 * The row of «Prevention» in «Workouts» (TASK-634 part B; the user's «Sì,
 * così» of 2026-12-21): a touch opens the section's page.
 */
export function PreventionRow() {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.card}>
      <Tap
        style={styles.row}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        testID="training-prevention"
      >
        <Text style={styles.name}>{t(PREVENTION_TITLE)}</Text>
        <Text style={styles.small}>{t(PREVENTION_LINE)}</Text>
      </Tap>
      {open && <PreventionPage onClose={() => setOpen(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.md,
    justifyContent: "center",
    gap: space.xs / 2,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  name: {
    ...font.body,
    color: color.text,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
});
