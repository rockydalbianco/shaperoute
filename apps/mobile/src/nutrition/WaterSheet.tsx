import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { readNumber } from "../body/bodyUnits";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { keyboardTone } from "../theme/keyboardTone";
import { color, font, MIN_TAP_SIZE, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import type { Units } from "../units/units";
import { NutritionSheet } from "./AddFoodSheet";
import {
  amountIn,
  GLASS_COUNT,
  glassText,
  TARGET_ML,
  targetMlOf,
  waterUnit,
} from "./water";

/** The places of the glasses, smallest first. */
const PLACES = Array.from({ length: GLASS_COUNT }, (_, place) => place);

type Props = {
  visible: boolean;
  /** The glass picked now. */
  glass: number;
  /** «My daily water» now, in millilitres; null with none. */
  target: number | null;
  units: Units;
  /** The glass and the target to keep; a null target is none. */
  onSave: (glass: number, target: number | null) => void;
  onClose: () => void;
};

/**
 * The sheet of «Water» (TASK-611, the user's choices of 2026-12-16): the
 * size of the glass «+ 1 glass» adds, and «My daily water», a number the
 * user writes or leaves empty. The field starts empty and nothing is
 * suggested in it: MuW never proposes how much to drink.
 */
export function WaterSheet({ visible, onClose, ...rest }: Props) {
  return (
    <NutritionSheet visible={visible} onClose={onClose} testID="water-sheet">
      <Body onClose={onClose} {...rest} />
    </NutritionSheet>
  );
}

function Body({ glass, target, units, onSave, onClose }: Omit<Props, "visible">) {
  const [picked, setPicked] = useState(glass);
  const [text, setText] = useState(
    target === null ? "" : String(amountIn(target, units)),
  );
  const unit = waterUnit(units);
  const empty = text.trim() === "";
  const ml = empty ? null : targetMlOf(readNumber(text), units);
  // An empty field is no target; a field that does not read cannot be saved.
  const ready = empty || ml !== null;
  const most = amountIn(TARGET_ML.max, units);
  return (
    <View style={styles.body}>
      <Text style={styles.title} accessibilityRole="header">
        {t("Water")}
      </Text>

      <Text style={styles.label}>{t("Glass size")}</Text>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {PLACES.map((place) => {
          const on = place === picked;
          return (
            <Tap
              key={place}
              style={[gymStyles.chip, on && gymStyles.chipOn]}
              onPress={() => setPicked(place)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              testID={`water-glass-${place}`}
            >
              <Text style={[gymStyles.chipText, on && gymStyles.chipTextOn]}>
                {glassText(place, units)}
              </Text>
            </Tap>
          );
        })}
      </View>

      <Text style={styles.label}>{t("My daily water")}</Text>
      <View style={styles.unitLine}>
        <TextInput
          style={[gymStyles.input, styles.unitField]}
          value={text}
          onChangeText={setText}
          keyboardType="number-pad"
          maxLength={String(most).length}
          keyboardAppearance={keyboardTone}
          returnKeyType="done"
          accessibilityLabel={`${t("My daily water")}, ${t("{unit} a day", { unit })}`}
          testID="water-target-input"
        />
        <Text
          style={styles.unit}
          // The field's label says it already.
          importantForAccessibility="no"
          accessibilityElementsHidden
          testID="water-target-unit"
        >
          {t("{unit} a day", { unit })}
        </Text>
      </View>
      <Text style={styles.hint}>{t("Optional. MuW doesn't suggest a number.")}</Text>

      <View style={gymStyles.row}>
        <Tap style={gymStyles.button} onPress={onClose} accessibilityRole="button">
          <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
        </Tap>
        <Tap
          style={[gymStyles.button, !ready && gymStyles.disabled]}
          onPress={() => ready && onSave(picked, ml)}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}
          testID="water-save"
        >
          <Text style={gymStyles.buttonText}>{t("Save")}</Text>
        </Tap>
      </View>
      {target !== null && (
        <Tap
          style={styles.remove}
          onPress={() => onSave(picked, null)}
          accessibilityRole="button"
          testID="water-target-remove"
        >
          <Text style={styles.removeText}>{t("Remove target")}</Text>
        </Tap>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: space.sm,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  label: {
    ...font.small,
    color: color.textMuted,
    marginTop: space.xs,
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  // The field, and «ml a day» beside it.
  unitLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  unitField: {
    flex: 1,
  },
  unit: {
    ...font.small,
    color: color.textMuted,
  },
  hint: {
    ...font.small,
    color: color.textMuted,
    marginBottom: space.sm,
  },
  remove: {
    alignSelf: "center",
    justifyContent: "center",
    minHeight: MIN_TAP_SIZE,
  },
  removeText: {
    ...font.body,
    color: color.text,
    textDecorationLine: "underline",
  },
});
