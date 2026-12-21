import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import type { DayNotes } from "./dayNotesStore";

type Props = {
  notes: DayNotes;
  /** «yes» or «no»; the same again takes the answer away. */
  onApres: (apres: boolean | null) => void;
  /** The sport's colour for the answer chosen; the text's without. */
  colour?: string;
};

/**
 * «Après-ski» at the end of a day (TASK-549 part E, ADR-0433): yes or no,
 * on the phone only. No drinks: taken away by the user on 2026-12-04, for
 * privacy.
 */
export function ApresSki({ notes, onApres, colour }: Props) {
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
});
