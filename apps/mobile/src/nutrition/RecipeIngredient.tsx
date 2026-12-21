import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { readNumber } from "../body/bodyUnits";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { keyboardTone } from "../theme/keyboardTone";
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
import { foodNameIn } from "./foodNames";
import { GRAMS, gramsOf, type Portion } from "./plan";

/** How many grams «−» and «+» move an ingredient of `grams`: a gram for a
 * pinch, five for a handful, ten for the rest. */
export function gramsStep(grams: number): number {
  if (grams < 20) {
    return 1;
  }
  return grams < 100 ? 5 : 10;
}

/** `grams` moved a step down or up, within what a portion weighs. */
export function steppedGrams(grams: number, up: boolean): number {
  const step = gramsStep(up ? grams : grams - 1);
  return Math.min(GRAMS.max, Math.max(GRAMS.min, grams + (up ? step : -step)));
}

type Props = {
  portion: Portion;
  /** Its place among the ingredients, for the tests. */
  index: number;
  language: Language;
  /** The same food with other grams. */
  onGrams: (grams: number) => void;
  /** «Remove»; left out for the last ingredient, which a recipe keeps. */
  onRemove?: () => void;
};

/**
 * An ingredient of a recipe that can be changed (TASK-489 part L, the
 * user's addition of 2026-11-27): «−» and «+» move its grams a step, and
 * touching its name opens the field «Grams» with «Save» and «Remove». The
 * numbers of the serving follow at once, because the recipe is written
 * again at every change (RecipeSheet.tsx).
 */
export function RecipeIngredient({
  portion,
  index,
  language,
  onGrams,
  onRemove,
}: Props) {
  const name = foodNameIn(portion.food, language);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const typed = readNumber(text);
  const grams = typed === null ? null : gramsOf(typed);

  function toggle() {
    setText(String(portion.grams));
    setOpen(!open);
  }

  return (
    <View testID={`recipe-ingredient-${index}`}>
      <View style={styles.row}>
        <Tap
          style={styles.named}
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${portion.grams} g`}
          accessibilityState={{ expanded: open }}
          testID={`recipe-ingredient-${index}-name`}
        >
          <Text style={styles.name}>{name}</Text>
        </Tap>
        <Step
          mark="−"
          label={t("Less {field}", { field: name })}
          disabled={portion.grams <= GRAMS.min}
          onPress={() => onGrams(steppedGrams(portion.grams, false))}
          testID={`recipe-ingredient-${index}-less`}
        />
        <Text style={styles.grams} testID={`recipe-ingredient-${index}-grams`}>
          {`${portion.grams} g`}
        </Text>
        <Step
          mark="+"
          label={t("More {field}", { field: name })}
          disabled={portion.grams >= GRAMS.max}
          onPress={() => onGrams(steppedGrams(portion.grams, true))}
          testID={`recipe-ingredient-${index}-more`}
        />
      </View>
      {open && (
        <View style={styles.edit} testID={`recipe-ingredient-${index}-edit`}>
          <Text style={styles.label}>{t("Grams")}</Text>
          <TextInput
            style={gymStyles.input}
            value={text}
            onChangeText={setText}
            keyboardType="number-pad"
            maxLength={String(GRAMS.max).length}
            keyboardAppearance={keyboardTone}
            returnKeyType="done"
            accessibilityLabel={`${t("Grams")}, ${name}`}
            testID={`recipe-ingredient-${index}-input`}
          />
          <View style={gymStyles.row}>
            {onRemove !== undefined && (
              <Tap
                style={gymStyles.button}
                onPress={() => {
                  setOpen(false);
                  onRemove();
                }}
                accessibilityRole="button"
                testID={`recipe-ingredient-${index}-remove`}
              >
                <Text style={gymStyles.buttonText}>{t("Remove")}</Text>
              </Tap>
            )}
            <Tap
              style={gymStyles.button}
              disabled={grams === null}
              onPress={() => {
                if (grams !== null) {
                  setOpen(false);
                  onGrams(grams);
                }
              }}
              accessibilityRole="button"
              accessibilityState={{ disabled: grams === null }}
              testID={`recipe-ingredient-${index}-save`}
            >
              <Text
                style={[gymStyles.buttonText, grams === null && gymStyles.disabled]}
              >
                {t("Save")}
              </Text>
            </Tap>
          </View>
        </View>
      )}
    </View>
  );
}

/** «−» or «+» beside the grams: a round button a finger finds. */
function Step({
  mark,
  label,
  disabled,
  onPress,
  testID,
}: {
  mark: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Tap
      style={styles.step}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      {/* Tap lays its own opacity over the button's: the mark dims. */}
      <Text style={[styles.mark, disabled && gymStyles.disabled]}>{mark}</Text>
    </Tap>
  );
}

/** A step button's side: smaller than the servings', a finger's all the same. */
const STEP = MIN_TAP_SIZE;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.xs,
  },
  named: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  name: {
    ...font.body,
    color: color.text,
  },
  grams: {
    ...font.body,
    minWidth: 56,
    textAlign: "center",
    color: color.text,
  },
  step: {
    width: STEP,
    height: STEP,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  mark: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.medium,
  },
  edit: {
    gap: space.sm,
    paddingBottom: space.md,
  },
  label: {
    ...font.small,
    color: color.textMuted,
  },
});
