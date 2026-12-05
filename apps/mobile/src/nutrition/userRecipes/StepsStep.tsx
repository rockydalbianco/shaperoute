import { StyleSheet, Text, TextInput, View } from "react-native";

import { t } from "../../i18n";
import { keyboardTone } from "../../theme/keyboardTone";
import { color, font, MIN_TAP_SIZE, radius, space } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { MY_RECIPE, type MyRecipe } from "./myRecipes";

type Props = {
  recipe: MyRecipe;
  /** The recipe with other steps: kept at once. */
  onChange: (recipe: MyRecipe) => void;
};

/**
 * How the dish is made, in the user's own words (TASK-564 part B, the
 * user's choice 2: free text): a field a step, in the order they are done.
 * A step can be moved up or down and removed. A recipe with no step yet
 * shows the first field already: what is typed there is its first step.
 */
export function StepsStep({ recipe, onChange }: Props) {
  // The first field is there before anything is written.
  const steps = recipe.steps.length === 0 ? [""] : recipe.steps;

  function write(next: readonly string[]) {
    onChange({ ...recipe, steps: next });
  }

  function move(from: number, by: -1 | 1) {
    const to = from + by;
    if (to < 0 || to >= steps.length) {
      return;
    }
    const next = [...steps];
    [next[from], next[to]] = [next[to], next[from]];
    write(next);
  }

  return (
    <View style={styles.step} testID="wizard-steps">
      <Text style={styles.small}>
        {t("One action per step, in the order you do them.")}
      </Text>
      {steps.map((text, index) => {
        const label = t("Step {step}", { step: String(index + 1) });
        return (
          <View key={index} style={styles.card} testID={`wizard-step-${index}`}>
            <Text style={styles.label}>{label}</Text>
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={(typed) =>
                write(steps.map((kept, at) => (at === index ? typed : kept)))
              }
              placeholder={t("Write what to do")}
              placeholderTextColor={color.textFaint}
              keyboardAppearance={keyboardTone}
              maxLength={MY_RECIPE.stepMax}
              multiline
              accessibilityLabel={label}
              testID={`wizard-step-${index}-input`}
            />
            {steps.length > 1 && (
              <View style={styles.actions}>
                <Action
                  text={t("Move up")}
                  disabled={index === 0}
                  onPress={() => move(index, -1)}
                  testID={`wizard-step-${index}-up`}
                />
                <Action
                  text={t("Move down")}
                  disabled={index === steps.length - 1}
                  onPress={() => move(index, 1)}
                  testID={`wizard-step-${index}-down`}
                />
                <Action
                  text={t("Remove")}
                  disabled={false}
                  onPress={() => write(steps.filter((_, at) => at !== index))}
                  testID={`wizard-step-${index}-remove`}
                />
              </View>
            )}
          </View>
        );
      })}
      {steps.length < MY_RECIPE.stepsMax && (
        <Tap
          style={styles.link}
          onPress={() => write([...steps, ""])}
          accessibilityRole="button"
          testID="wizard-add-step"
        >
          <Text style={styles.linkText}>{t("Add a step")}</Text>
        </Tap>
      )}
    </View>
  );
}

/** A small action under a step, as tall as a finger needs. */
function Action({
  text,
  disabled,
  onPress,
  testID,
}: {
  text: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Tap
      style={styles.action}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      testID={testID}
    >
      <Text style={[styles.actionText, disabled && styles.off]}>{text}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  step: {
    gap: space.sm,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  card: {
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  label: {
    ...font.small,
    color: color.textMuted,
  },
  input: {
    ...font.body,
    minHeight: MIN_TAP_SIZE * 2,
    padding: 0,
    color: color.text,
    textAlignVertical: "top",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.lg,
  },
  action: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  actionText: {
    ...font.small,
    color: color.text,
    textDecorationLine: "underline",
  },
  off: {
    color: color.textFaint,
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  linkText: {
    ...font.body,
    color: color.text,
    textDecorationLine: "underline",
  },
});
