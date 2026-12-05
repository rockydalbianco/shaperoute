import { StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t, tLater } from "../../i18n";
import { color, font, space } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";

/** The rules, in English: shown with t() in the app's language. Their
 * substance is the user's choice 5 of TASK-564; the words were approved on
 * 2026-12-05. */
export const RECIPE_RULES: readonly string[] = [
  tLater("Publish only recipes and photos that are yours."),
  tLater("Nothing copied from websites or books."),
  tLater("Nothing offensive."),
  tLater("No health or diet promises."),
];

type Props = {
  /** «I agree» is on its way to the API. */
  busy: boolean;
  /** Why «I agree» did not go; null when nothing went wrong. */
  problem: string | null;
  onAgree: () => void;
  onCancel: () => void;
};

/**
 * The rules of the members' recipes (TASK-564 part C1, ADR-0442): what the
 * sheet of publishing shows the first time an account publishes, once. It
 * says who will see the recipe, the four rules, and that MuW can hide a
 * recipe that is reported. «I agree» is kept by the API on the account, so
 * the sheet does not come back on another phone; then the recipe is
 * published at once (MyRecipePublish.tsx).
 */
export function RecipeRulesSheet({ busy, problem, onAgree, onCancel }: Props) {
  return (
    <View style={styles.rules} testID="recipe-rules">
      <Text style={styles.title} accessibilityRole="header">
        {t("Before you publish")}
      </Text>
      <Text style={styles.text}>
        {t("Everyone who uses MuW will see your recipe, with your name.")}
      </Text>
      <View style={styles.list}>
        {RECIPE_RULES.map((rule, index) => (
          <View key={rule} style={styles.rule} testID={`recipe-rule-${index}`}>
            <Text style={styles.mark}>•</Text>
            <Text style={[styles.text, styles.grow]}>{t(rule)}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.small}>{t("MuW can hide a recipe that is reported.")}</Text>
      {problem !== null && (
        <Text style={styles.problem} accessibilityRole="alert" testID="rules-problem">
          {problem}
        </Text>
      )}
      <View style={gymStyles.row}>
        <Tap
          style={gymStyles.button}
          onPress={onCancel}
          disabled={busy}
          accessibilityRole="button"
          testID="rules-cancel"
        >
          <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
        </Tap>
        <Tap
          style={[gymStyles.button, gymStyles.primary]}
          onPress={onAgree}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy, busy }}
          testID="rules-agree"
        >
          <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
            {t("I agree")}
          </Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rules: {
    gap: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  list: {
    gap: space.sm,
  },
  rule: {
    flexDirection: "row",
    gap: space.sm,
  },
  mark: {
    ...font.body,
    color: color.textMuted,
  },
  grow: {
    flex: 1,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  problem: {
    ...font.small,
    color: color.error,
  },
});
