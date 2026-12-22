import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { readNumber } from "../body/bodyUnits";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { keyboardTone } from "../theme/keyboardTone";
import { color, font, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { FOOD_NAME_MAX, QUICK_GRAMS, QUICK_KCAL } from "./foods";
import type { Portion } from "./plan";
import { quickFieldsOf, quickPortion } from "./quickAdd";

type Props = {
  /** A «Quick add» already written: the form opens on its numbers, with
   * «Remove». None for a new one. */
  portion?: Portion | null;
  /** The name to start from: what was typed in the search. */
  startName?: string;
  /** The portion to write: a new one, or the one touched, changed. */
  onPortion: (portion: Portion) => void;
  /** «Remove», for one already written. */
  onRemove: () => void;
  onCancel: () => void;
};

/** A number as it is shown in a field: empty for none. */
function shown(value: number | null): string {
  return value === null ? "" : String(value);
}

/** What a field holds: null when empty or not a number. */
function typed(text: string): number | null {
  return text.trim() === "" ? null : readNumber(text);
}

/**
 * «Quick add» (TASK-629, ADR-0397 precisazione 13): a plate written as its
 * calories, with an optional name and, if the user knows them, protein,
 * carbohydrates and fat. No food is made and no grams are asked; MuW
 * suggests no number.
 */
export function QuickAddForm({
  portion,
  startName,
  onPortion,
  onRemove,
  onCancel,
}: Props) {
  const start = portion ? quickFieldsOf(portion.food) : null;
  const [name, setName] = useState(start?.name ?? startName ?? "");
  const [kcal, setKcal] = useState(shown(start?.kcal ?? null));
  const [protein, setProtein] = useState(shown(start?.proteinG ?? null));
  const [carbs, setCarbs] = useState(shown(start?.carbsG ?? null));
  const [fat, setFat] = useState(shown(start?.fatG ?? null));
  // A number typed that does not read is not «left empty»: nothing is made.
  const unread = [kcal, protein, carbs, fat].some(
    (text) => text.trim() !== "" && readNumber(text) === null,
  );
  const made = unread
    ? null
    : quickPortion({
        name,
        kcal: typed(kcal),
        proteinG: typed(protein),
        carbsG: typed(carbs),
        fatG: typed(fat),
      });

  const macros: {
    label: string;
    value: string;
    set: (text: string) => void;
    id: string;
  }[] = [
    { label: t("Protein (g)"), value: protein, set: setProtein, id: "protein" },
    { label: t("Carbs (g)"), value: carbs, set: setCarbs, id: "carbs" },
    { label: t("Fat (g)"), value: fat, set: setFat, id: "fat" },
  ];

  return (
    <View style={styles.form} testID="quick-add-form">
      <Text style={styles.title} accessibilityRole="header">
        {t("Quick add")}
      </Text>
      <Text style={styles.label}>{t("Name (optional)")}</Text>
      <TextInput
        style={gymStyles.input}
        value={name}
        onChangeText={setName}
        maxLength={FOOD_NAME_MAX}
        placeholderTextColor={color.textFaint}
        keyboardAppearance={keyboardTone}
        returnKeyType="next"
        accessibilityLabel={t("Name (optional)")}
        testID="quick-add-name"
      />
      <Text style={styles.label}>{t("Calories (kcal)")}</Text>
      <TextInput
        style={gymStyles.input}
        value={kcal}
        onChangeText={setKcal}
        keyboardType="number-pad"
        maxLength={String(QUICK_KCAL.max).length}
        placeholderTextColor={color.textFaint}
        keyboardAppearance={keyboardTone}
        returnKeyType="done"
        autoFocus={!portion}
        accessibilityLabel={t("Calories (kcal)")}
        testID="quick-add-kcal"
      />
      <View style={styles.macros}>
        {macros.map((macro) => (
          <View key={macro.id} style={styles.macro}>
            <Text style={styles.label} numberOfLines={2}>
              {macro.label}
            </Text>
            <TextInput
              style={gymStyles.input}
              value={macro.value}
              onChangeText={macro.set}
              keyboardType="number-pad"
              maxLength={String(QUICK_GRAMS.max).length}
              placeholderTextColor={color.textFaint}
              keyboardAppearance={keyboardTone}
              returnKeyType="done"
              accessibilityLabel={macro.label}
              testID={`quick-add-${macro.id}`}
            />
          </View>
        ))}
      </View>
      <Text style={styles.hint}>
        {t(
          "Optional. They count in protein, carbs and fat only if you write all three.",
        )}
      </Text>
      <View style={gymStyles.row}>
        {portion ? (
          <Tap
            style={gymStyles.button}
            onPress={onRemove}
            accessibilityRole="button"
            testID="quick-add-remove"
          >
            <Text style={gymStyles.buttonText}>{t("Remove")}</Text>
          </Tap>
        ) : (
          <Tap style={gymStyles.button} onPress={onCancel} accessibilityRole="button">
            <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
          </Tap>
        )}
        <Tap
          style={[gymStyles.button, made === null && gymStyles.disabled]}
          onPress={() => made !== null && onPortion(made)}
          disabled={made === null}
          accessibilityRole="button"
          accessibilityState={{ disabled: made === null }}
          testID="quick-add-confirm"
        >
          <Text style={gymStyles.buttonText}>{portion ? t("Save") : t("Add")}</Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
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
  macros: {
    flexDirection: "row",
    gap: space.sm,
  },
  macro: {
    flex: 1,
    justifyContent: "flex-end",
    gap: space.sm,
  },
  hint: {
    ...font.small,
    color: color.textMuted,
    marginBottom: space.sm,
  },
});
