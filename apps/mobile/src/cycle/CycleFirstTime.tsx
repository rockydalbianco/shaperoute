import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { CYCLE_INTRO, FIRST_TIME } from "./cycleTexts";

type Props = {
  /** «I understand» was pressed. */
  onUnderstood: () => void;
};

/**
 * «Before you start» (TASK-673 part A2, ADR-0491; the user's choice 5c):
 * what the section is, then the two things to know before it goes on —
 * the estimates come from dates alone and are not for avoiding or planning
 * a pregnancy, and the data stays on this phone, out of its backup. One
 * button, «I understand»: without it the section stays off, and no
 * estimated ovulation, fertile day or phase is ever shown.
 */
export function CycleFirstTime({ onUnderstood }: Props) {
  return (
    <View style={styles.first} testID="cycle-first-time">
      <Text style={styles.intro}>{t(CYCLE_INTRO)}</Text>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {t(FIRST_TIME.title)}
        </Text>
        <Text style={styles.text}>{t(FIRST_TIME.estimates)}</Text>
        <Text style={styles.text}>{t(FIRST_TIME.phone)}</Text>
      </View>
      <Tap
        style={styles.button}
        onPress={onUnderstood}
        accessibilityRole="button"
        testID="cycle-understood"
      >
        <Text style={styles.buttonText}>{t("I understand")}</Text>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  first: {
    gap: space.lg,
  },
  intro: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  card: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.text,
  },
  buttonText: {
    color: color.background,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
