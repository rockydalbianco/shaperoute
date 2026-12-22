import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { color, font, MIN_TAP_SIZE, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { foodNameIn } from "./foodNames";
import { kcalOf } from "./foods";
import { kcalLabel } from "./MealCard";
import type { Portion } from "./plan";
import { isQuick } from "./quickAdd";

type Props = {
  portions: readonly Portion[];
  language: Language;
  /** A recent food touched: it goes into the meal with these grams. */
  onPortion: (portion: Portion) => void;
};

/**
 * «Recent» in «Add food» (TASK-614): the foods the user already wrote in
 * the diary, each with the grams of the last time and the calories of
 * that portion. One touch writes it into the meal (the user's choice,
 * «Aggiunge subito»); its grams are changed afterwards by touching it in
 * the meal. Nothing when there is nothing recent.
 */
export function RecentFoods({ portions, language, onPortion }: Props) {
  if (portions.length === 0) {
    return null;
  }
  return (
    <View testID="add-food-recent">
      <Text style={styles.title} accessibilityRole="header">
        {t("Recent")}
      </Text>
      {portions.map((portion) => {
        const name = foodNameIn(portion.food, language);
        const kcal = kcalLabel(kcalOf(portion.food, portion.grams));
        // A «Quick add» (TASK-629) has no grams to show.
        const quick = isQuick(portion.food);
        return (
          <Tap
            key={portion.food.key}
            style={styles.row}
            onPress={() => onPortion(portion)}
            accessibilityRole="button"
            accessibilityLabel={
              quick
                ? t("Add {name}, {kcal}", { name, kcal })
                : t("Add {food}, {grams} g, {kcal}", {
                    food: name,
                    grams: String(portion.grams),
                    kcal,
                  })
            }
            testID={`add-food-recent-${portion.food.key}`}
          >
            <Text style={styles.name} numberOfLines={2}>
              {name}
              {!quick && <Text style={styles.muted}>{` · ${portion.grams} g`}</Text>}
            </Text>
            <Text style={styles.muted}>{kcal}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    ...font.small,
    color: color.textMuted,
    marginTop: space.xs,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    paddingVertical: space.xs,
  },
  name: {
    ...font.body,
    flexShrink: 1,
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
});
