import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { WEIGHT_KG } from "../../body/bodyProfile";
import { readNumber, weightKgOf, weightLabel, weightUnit } from "../../body/bodyUnits";
import { writeWeighIn } from "../../body/useWeighIns";
import { weightOf } from "../../body/weighIns";
import { gymStyles } from "../../gym/gymStyles";
import { selectionFeel } from "../../haptics/haptics";
import { t } from "../../i18n";
import { keyboardTone } from "../../theme/keyboardTone";
import { color, font, space } from "../../theme/tokens";
import { PillButton } from "../../ui/PillButton";
import { useUnits } from "../../units/useUnits";
import { NutritionSheet } from "../AddFoodSheet";
import type { LocalDay } from "../localDay";

type Props = {
  visible: boolean;
  /** The phone's day: a weigh-in is of today. */
  today: LocalDay;
  onClose: () => void;
};

/**
 * «Add a weigh-in» from the «+» of the weight (TASK-694, rule 5): a field in
 * the app's units and «Save», which closes it. The same weigh-in as the
 * weight page's (`WeightPage.tsx`), where it is changed or taken away; a
 * second one on the same day takes the place of the first.
 */
export function WeighInSheet({ visible, today, onClose }: Props) {
  return (
    <NutritionSheet visible={visible} onClose={onClose} testID="weigh-in-sheet">
      <Body today={today} onClose={onClose} />
    </NutritionSheet>
  );
}

function Body({ today, onClose }: Omit<Props, "visible">) {
  const units = useUnits();
  const [text, setText] = useState("");
  const typed = readNumber(text);
  const kg = typed === null ? null : weightOf(weightKgOf(typed, units));
  const wrong = text.trim() !== "" && kg === null;

  function save() {
    if (kg === null) {
      return;
    }
    writeWeighIn(today, kg);
    selectionFeel();
    onClose();
  }

  return (
    <View style={styles.body}>
      <Text style={styles.title} accessibilityRole="header">
        {t("Add a weigh-in")}
      </Text>
      <View style={styles.field}>
        <TextInput
          style={[gymStyles.input, styles.input]}
          value={text}
          onChangeText={setText}
          keyboardType="decimal-pad"
          maxLength={6}
          keyboardAppearance={keyboardTone}
          returnKeyType="done"
          onSubmitEditing={save}
          autoFocus
          accessibilityLabel={t("Your weight")}
          testID="weigh-in-sheet-input"
        />
        <Text style={styles.unit}>{weightUnit(units)}</Text>
      </View>
      {wrong && (
        <Text style={styles.problem} testID="weigh-in-sheet-wrong">
          {t("Write a weight between {min} and {max}.", {
            min: weightLabel(WEIGHT_KG.min, units),
            max: weightLabel(WEIGHT_KG.max, units),
          })}
        </Text>
      )}
      <PillButton
        kind="primary"
        label={t("Save")}
        onPress={save}
        disabled={kg === null}
        testID="weigh-in-sheet-save"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: space.md,
    paddingBottom: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  input: {
    width: 120,
  },
  unit: {
    ...font.body,
    color: color.textMuted,
  },
  problem: {
    ...font.small,
    color: color.error,
  },
});
