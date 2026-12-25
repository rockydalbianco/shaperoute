import { StyleSheet, Text, View } from "react-native";

import { t, tPlural } from "../../i18n";
import type { Language } from "../../i18n/languages";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { inkOn } from "../../ui/tint";
import { resultLabel } from "../AddFoodSheet";
import { AddButton } from "../day/AddButton";
import { Chevron } from "../day/Chevron";
import { foodNameIn } from "../foodNames";
import { type Food, kcalOf } from "../foods";
import { kcalLabel } from "../MealCard";
import type { Portion } from "../plan";
import { isQuick } from "../quickAdd";
import type { Recipe } from "../recipes";
import { recipeTextIn } from "../recipeTexts";
import { type FoodState, rowKey } from "./addedNow";

/** The «›» of a row that only opens, in points. */
const OPENS = 16;

type RowProps = {
  name: string;
  /** Under the name, after «Added»: «150 g · 227 kcal». */
  detail: string;
  /** What a screen reader says of the two. */
  label: string;
  /** The name touched. */
  onPress: () => void;
  /** «+», or «✓» once added. With none the row opens, «›». */
  sign?: { label: string; onPress: () => void };
  added?: boolean;
  /** The name does what the sign does: for the finger only, a screen reader
   * has the sign. */
  same?: boolean;
  testID: string;
};

/**
 * A row of the lists of «Add food» (TASK-694, rules 11 and 12): the name
 * and what one touch of its sign writes. Added, it says so in words too,
 * never with the green alone, and the sign takes it away.
 */
export function AddRow({
  name,
  detail,
  label,
  onPress,
  sign,
  added = false,
  same = false,
  testID,
}: RowProps) {
  return (
    <View style={styles.row}>
      <Tap
        style={styles.main}
        onPress={onPress}
        accessible={!same}
        accessibilityElementsHidden={same}
        importantForAccessibility={same ? "no-hide-descendants" : "auto"}
        accessibilityRole="button"
        accessibilityLabel={label}
        testID={testID}
      >
        <View style={styles.words}>
          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>
          <Text style={styles.detail}>
            {added && <Text style={styles.added}>{t("Added@@food")}</Text>}
            {added ? ` · ${detail}` : detail}
          </Text>
        </View>
        {sign === undefined && <Chevron way="right" size={OPENS} />}
      </Tap>
      {sign !== undefined && (
        <AddButton
          label={sign.label}
          onPress={sign.onPress}
          added={added}
          testID={`${testID}-sign`}
        />
      )}
    </View>
  );
}

type FoodProps = {
  /** As it is now: one of the user's own as they last rewrote it. */
  food: Food;
  state: FoodState;
  language: Language;
  /** Says «My food» of one's own: in the search, among the table's. */
  marked?: boolean;
  onAdd: (portion: Portion) => void;
  onTakeAway: (portion: Portion) => void;
  /** The name touched: the grams, or the numbers of a «Quick add». */
  onOpen: (food: Food) => void;
};

/**
 * A food (TASK-694, rule 11): «+» writes it with the grams of the last
 * time. One that was never written has no «+» and opens on its grams, with
 * its calories in 100 g in their place: MuW proposes no portion.
 */
export function FoodRow({
  food,
  state,
  language,
  marked = false,
  onAdd,
  onTakeAway,
  onOpen,
}: FoodProps) {
  const name = foodNameIn(food, language);
  const mine = marked && food.source === "own" ? t("My food") : null;
  const testID = `add-food-row-${rowKey(food)}`;
  const open = () => onOpen(food);
  if (state.at === "new") {
    return (
      <AddRow
        name={name}
        detail={said([mine, `${kcalLabel(food.kcalPer100g)} / 100 g`], " · ")}
        label={resultLabel(food, language)}
        onPress={open}
        testID={testID}
      />
    );
  }
  const { portion } = state;
  const added = state.at === "added";
  // A «Quick add» (TASK-629) has no grams to say, nor to ask.
  const quick = isQuick(food);
  const grams = quick ? null : `${portion.grams} g`;
  const kcal = kcalLabel(kcalOf(portion.food, portion.grams));
  const add = () => onAdd(portion);
  return (
    <AddRow
      name={name}
      detail={said([mine, grams, kcal], " · ")}
      label={said([name, added ? t("Added@@food") : null, mine, grams, kcal], ", ")}
      onPress={quick && !added ? add : open}
      same={quick && !added}
      added={added}
      sign={
        added
          ? {
              label: t("Remove {name}@@food", { name }),
              onPress: () => onTakeAway(portion),
            }
          : {
              label: quick
                ? t("Add {name}, {kcal}", { name, kcal })
                : t("Add {food}, {grams} g, {kcal}", {
                    food: name,
                    grams: String(portion.grams),
                    kcal,
                  }),
              onPress: add,
            }
      }
      testID={testID}
    />
  );
}

type RecipeProps = {
  recipe: Recipe;
  /** What a serving holds; null for a recipe with no ingredient left. */
  kcal: number | null;
  /** Its serving was added to the meal while the page is open. */
  added: boolean;
  language: Language;
  onAdd: () => void;
  onTakeAway: () => void;
  /** The name touched: the recipe. */
  onOpen: () => void;
};

/** A recipe (TASK-694, rule 14): «+» adds the ingredients of one serving,
 * as its «Add to diary» does; the name opens it. */
export function RecipeRow({
  recipe,
  kcal,
  added,
  language,
  onAdd,
  onTakeAway,
  onOpen,
}: RecipeProps) {
  const { name } = recipeTextIn(recipe, language);
  const serving = tPlural(1, "1 serving", "{count} servings");
  const words = kcal === null ? null : kcalLabel(kcal);
  return (
    <AddRow
      name={name}
      detail={said([serving, words], " · ")}
      label={said([name, added ? t("Added@@food") : null, serving, words], ", ")}
      onPress={onOpen}
      added={added}
      sign={
        words === null
          ? undefined
          : added
            ? { label: t("Remove {name}@@food", { name }), onPress: onTakeAway }
            : { label: t("Add {name}, {kcal}", { name, kcal: words }), onPress: onAdd }
      }
      testID={`add-food-recipe-${recipe.id}`}
    />
  );
}

function said(parts: readonly (string | null)[], between: string): string {
  return parts.filter((part) => part !== null).join(between);
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm,
  },
  main: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  words: {
    flex: 1,
  },
  name: {
    ...font.body,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  detail: {
    ...font.small,
    color: color.textMuted,
  },
  added: {
    fontWeight: fontWeight.semibold,
    color: inkOn(color.food, color.text),
  },
});
