import { useState } from "react";
import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { t, tLater } from "../../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { CloseButton } from "../../ui/CloseButton";
import { Tap } from "../../ui/Tap";
import { Chevron } from "../day/Chevron";
import { DAY_LARGE_TEXT, DAY_SHRINK, DAY_YELLOW, DAY_YELLOW_INK } from "../day/dayLook";
import { MEAL_ICONS } from "../day/mealIcons";
import { mealTitle } from "../MealCard";
import { type Meal, MEALS } from "../plan";

// The whole sentence for each meal, the ones of the sheet of before
// (`AddFoodSheet.tsx`): a meal put into a sentence would not hold in German.
// In English; shown with t() in the app's language.
const ADD_TO: { readonly [M in Meal]: string } = {
  breakfast: tLater("Add to breakfast"),
  lunch: tLater("Add to lunch"),
  dinner: tLater("Add to dinner"),
  snacks: tLater("Add to snacks"),
};

/** «Add to dinner»: the title of the page, and the button of its grams. */
export function addToMeal(meal: Meal): string {
  return t(ADD_TO[meal]);
}

/** The side of the «⌄» of the title, and of a meal's sign, in points. */
const OPENS = 14;
const SIGN = 18;
/** The ring around the «⌄». */
const RING = 28;

type Props = {
  meal: Meal;
  /** The day in words, when the page writes on one before today. */
  dayName?: string;
  onMeal: (meal: Meal) => void;
  onClose: () => void;
};

/**
 * The head of «Add food» (TASK-694, rule 8): «Add to dinner ⌄» is touched
 * to write in another meal, which it offers under itself; on a day before
 * today it says which one.
 */
export function AddHead({ meal, dayName, onMeal, onClose }: Props) {
  const [choosing, setChoosing] = useState(false);
  const large = useWindowDimensions().fontScale > DAY_LARGE_TEXT;
  return (
    <View style={styles.head}>
      <View style={styles.line}>
        <Tap
          style={styles.title}
          onPress={() => setChoosing(!choosing)}
          accessibilityRole="button"
          accessibilityLabel={addToMeal(meal)}
          accessibilityState={{ expanded: choosing }}
          testID="add-food-meal"
        >
          <Text style={styles.name} numberOfLines={2}>
            {addToMeal(meal)}
          </Text>
          <View style={styles.opens}>
            <Chevron
              way={choosing ? "up" : "down"}
              size={OPENS}
              colour={DAY_YELLOW_INK}
            />
          </View>
        </Tap>
        <CloseButton onPress={onClose} testID="add-food-close" />
      </View>
      {dayName !== undefined && (
        <Text style={styles.day} testID="add-food-day">
          {dayName}
        </Text>
      )}
      {choosing && (
        <View
          style={styles.meals}
          accessibilityRole="radiogroup"
          testID="add-food-meals"
        >
          {MEALS.map((each) => {
            const chosen = each === meal;
            return (
              <Tap
                key={each}
                style={[
                  styles.meal,
                  large && styles.mealAlone,
                  chosen && styles.mealOn,
                ]}
                onPress={() => {
                  setChoosing(false);
                  if (!chosen) {
                    onMeal(each);
                  }
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                testID={`add-food-meal-${each}`}
              >
                <Image
                  source={MEAL_ICONS[each]}
                  style={styles.sign}
                  accessibilityIgnoresInvertColors
                />
                <Text
                  style={[styles.mealName, chosen && styles.mealNameOn]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={DAY_SHRINK}
                >
                  {mealTitle(each)}
                </Text>
              </Tap>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  title: {
    flexShrink: 1,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  name: {
    ...font.heading,
    flexShrink: 1,
    color: color.text,
  },
  // What is touched to change the meal, as the yellow edge says.
  opens: {
    width: RING,
    height: RING,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: DAY_YELLOW,
  },
  day: {
    ...font.small,
    color: color.textMuted,
    marginTop: -space.sm,
  },
  // Two beside each other, or one under the other with a large text.
  meals: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  meal: {
    flexBasis: "47%",
    flexGrow: 1,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  mealAlone: {
    flexBasis: "100%",
  },
  mealOn: {
    backgroundColor: color.surfaceRaised,
  },
  sign: {
    width: SIGN,
    height: SIGN,
    tintColor: color.food,
  },
  // With no line height, as every text that shrinks (`ui/StatBlock.tsx`).
  mealName: {
    flexShrink: 1,
    fontSize: fontSize.body,
    color: color.text,
  },
  mealNameOn: {
    fontWeight: fontWeight.semibold,
  },
});
