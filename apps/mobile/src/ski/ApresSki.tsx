import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import {
  type DayNotes,
  type Drink,
  DRINK_LABELS,
  DRINKS,
  MAX_DRINK,
} from "./dayNotesStore";

type Props = {
  notes: DayNotes;
  /** «yes» or «no»; the same again takes the answer away. */
  onApres: (apres: boolean | null) => void;
  onDrink: (drink: Drink, by: 1 | -1) => void;
  /** The sport's colour for the answer chosen; the text's without. */
  colour?: string;
};

/**
 * «Après-ski» at the end of a day (TASK-549 part E, ADR-0433): yes or no
 * and, with yes, a counter for each drink. A neutral count, on the phone
 * only: no race and no goal on drinking (Apple's rule 1.4.3).
 */
export function ApresSki({ notes, onApres, onDrink, colour }: Props) {
  const answers: { apres: boolean; label: string; testID: string }[] = [
    { apres: true, label: t("Après-ski: yes"), testID: "apres-yes" },
    { apres: false, label: t("Après-ski: no"), testID: "apres-no" },
  ];
  return (
    <View style={styles.box} testID="apres-ski">
      <View style={styles.chips}>
        {answers.map(({ apres, label, testID }) => {
          const chosen = notes.apres === apres;
          return (
            <Pressable
              key={testID}
              style={[
                styles.chip,
                chosen &&
                  (colour === undefined
                    ? styles.chosen
                    : { borderColor: colour, backgroundColor: colour }),
              ]}
              onPress={() => onApres(chosen ? null : apres)}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              testID={testID}
            >
              <Text
                style={[
                  styles.chipText,
                  chosen &&
                    (colour === undefined ? styles.chosenText : styles.onColour),
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {notes.apres === true &&
        DRINKS.map((drink) => {
          const count = notes.drinks[drink] ?? 0;
          const name = t(DRINK_LABELS[drink]);
          return (
            <View key={drink} style={styles.drink} testID={`drink-${drink}`}>
              <Text style={styles.name}>{name}</Text>
              <Pressable
                style={[styles.step, count === 0 && styles.off]}
                onPress={() => onDrink(drink, -1)}
                disabled={count === 0}
                accessibilityRole="button"
                accessibilityLabel={t("One less: {drink}", { drink: name })}
                testID={`drink-${drink}-less`}
              >
                <Text style={styles.stepText}>−</Text>
              </Pressable>
              <Text style={styles.count} testID={`drink-${drink}-count`}>
                {count}
              </Text>
              <Pressable
                style={[styles.step, count === MAX_DRINK && styles.off]}
                onPress={() => onDrink(drink, 1)}
                disabled={count === MAX_DRINK}
                accessibilityRole="button"
                accessibilityLabel={t("One more: {drink}", { drink: name })}
                testID={`drink-${drink}-more`}
              >
                <Text style={styles.stepText}>+</Text>
              </Pressable>
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  chosen: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  chipText: {
    ...font.body,
    color: color.text,
  },
  chosenText: {
    color: color.surface,
    fontWeight: fontWeight.semibold,
  },
  // On the sport's colour, the page's: as the sign in its square.
  onColour: {
    color: color.background,
    fontWeight: fontWeight.semibold,
  },
  drink: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  name: {
    ...font.body,
    flex: 1,
    color: color.text,
  },
  step: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  off: {
    opacity: 0.4,
  },
  stepText: {
    ...font.heading,
    color: color.text,
  },
  count: {
    ...font.heading,
    minWidth: MIN_TAP_SIZE,
    textAlign: "center",
    color: color.text,
    fontVariant: ["tabular-nums"],
  },
});
