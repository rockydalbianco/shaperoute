import { Alert, StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { type Repeat, REPEATS } from "./groupSeries";

const REPEAT_TEXTS: Readonly<Record<Repeat, string>> = {
  0: tLater("Never"),
  1: tLater("Every week"),
  2: tLater("Every 2 weeks"),
};

/**
 * «Repeats» in the form of a group's outing (TASK-610 part B2, the user's
 * choices D1 and D2): «Never», as before, «Every week» or «Every 2 weeks»,
 * for the group's admin and co-admins. The form shows it only to them.
 */
export function RepeatChoice({
  value,
  onChange,
}: {
  value: Repeat;
  onChange: (next: Repeat) => void;
}) {
  return (
    <>
      <Text style={styles.label}>{t("Repeats")}</Text>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {REPEATS.map((one) => {
          const chosen = value === one;
          return (
            <Tap
              key={one}
              style={[styles.choice, chosen && styles.chosen]}
              onPress={() => onChange(one)}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              testID={`group-run-repeat-${one}`}
            >
              <Text
                style={[styles.choiceText, chosen && styles.chosenText]}
                numberOfLines={1}
              >
                {t(REPEAT_TEXTS[one])}
              </Text>
            </Tap>
          );
        })}
      </View>
    </>
  );
}

/** «Which dates?» before changing or cancelling a date of a series (the
 * user's choice D6): «Only this date» or «This and the next dates». */
export function askWhichDates(onOnly: () => void, onNext: () => void): void {
  Alert.alert(t("Which dates?"), undefined, [
    { text: t("Only this date"), onPress: onOnly },
    { text: t("This and the next dates"), onPress: onNext },
    { text: t("Not now"), style: "cancel" },
  ]);
}

/** «Stop repeating»: asked once more, as the dates to come are cancelled. */
export function askStopRepeating(title: string, onStop: () => void): void {
  Alert.alert(
    t("Stop repeating"),
    t(
      "Stop repeating {title}? The next dates are cancelled and whoever is going is told.",
      { title },
    ),
    [
      { text: t("Not now"), style: "cancel" },
      { text: t("Stop repeating"), style: "destructive", onPress: onStop },
    ],
  );
}

const styles = StyleSheet.create({
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  choice: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  chosen: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  chosenText: {
    color: color.background,
  },
});
