import { StyleSheet, Text, View } from "react-native";

import { t, tPlural } from "../../i18n";
import { color, font, radius, space } from "../../theme/tokens";
import { PillButton } from "../../ui/PillButton";
import { portionsKcal } from "../intake";
import { kcalLabel, mealTitle } from "../MealCard";
import type { Meal, Portion } from "../plan";

/** A space no line is broken at: the number stays with its word. */
const TOGETHER = "\u00A0";

type Props = {
  meal: Meal;
  /** What is in the meal now. */
  portions: readonly Portion[];
  onDone: () => void;
};

/**
 * The foot of «Add food» (TASK-694, rule 13): what the meal holds so far,
 * all of it and not only what was added now, and «Done». Everything is
 * already written: «Done» only goes back to the diary. A meal with nothing
 * has no number, as in the diary: it is not a meal of 0 kcal.
 */
export function AddedBar({ meal, portions, onDone }: Props) {
  const count = portions.length;
  const title = mealTitle(meal);
  const kcal = count === 0 ? "—" : kcalLabel(portionsKcal(portions));
  const foods = tPlural(count, "1 food", "{count} foods");
  const whole = (many: string) => (count === 0 ? title : `${title} · ${many}`);
  return (
    <View style={styles.bar} testID="add-food-bar">
      <View
        style={styles.words}
        accessible
        accessibilityLabel={`${whole(foods)}, ${kcal}`}
        accessibilityLiveRegion="polite"
        testID="add-food-meal-now"
      >
        <Text style={styles.kcal}>{kcal}</Text>
        <Text style={styles.foods}>{whole(foods.replace(" ", TOGETHER))}</Text>
      </View>
      <PillButton
        kind="primary"
        label={t("Done")}
        onPress={onDone}
        style={styles.done}
        testID="add-food-done"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    marginHorizontal: space.lg,
    marginVertical: space.sm,
    paddingVertical: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  words: {
    flex: 1,
  },
  kcal: {
    ...font.cardTitle,
    fontVariant: ["tabular-nums"],
    color: color.text,
  },
  foods: {
    ...font.small,
    color: color.textMuted,
  },
  done: {
    paddingHorizontal: space.xl,
  },
});
