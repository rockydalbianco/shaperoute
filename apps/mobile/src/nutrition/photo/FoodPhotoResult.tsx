import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { readNumber } from "../../body/bodyUnits";
import { gymStyles } from "../../gym/gymStyles";
import { selectionFeel } from "../../haptics/haptics";
import { t } from "../../i18n";
import type { Language } from "../../i18n/languages";
import { color, font, MIN_TAP_SIZE, space } from "../../theme/tokens";
import { Hairline } from "../../ui/Hairline";
import { Tap } from "../../ui/Tap";
import { foodsFor, NutritionSheet, SEARCH_LIMIT } from "../AddFoodSheet";
import { foodNameIn } from "../foodNames";
import { type Food, kcalOf, searchFoods } from "../foods";
import { FOOD_TABLE } from "../foodTable";
import { portionsKcal } from "../intake";
import { kcalLabel } from "../MealCard";
import { GRAMS, type Portion, portionOf, withPortion } from "../plan";
import { mealsOn, writeDay } from "../useNutrition";
import { rowsOf } from "./matchFoods";
import { MealPhoto } from "./MealPhoto";
import { showMealPhoto } from "./mealPhotoStore";
import { dropPhotoReading, usePhotoReading } from "./photoReadingStore";
import type { PhotoReading } from "./photoReadings";

/** A line of the list while it is being corrected. */
export type ListRow = {
  /** Its place in the list as it was made: lines come and go. */
  id: number;
  /** The model's words; empty for a food the user added. */
  name: string;
  /** As typed. */
  grams: string;
  food: Food | null;
};

/** The list as the model gave it, each name with the food of the table it
 * means (matchFoods.ts). */
export function listOf(reading: PhotoReading): ListRow[] {
  return rowsOf(reading.items ?? []).map((row, id) => ({
    id,
    name: row.name,
    grams: String(row.grams),
    food: row.food,
  }));
}

/** The portion a line writes; null without a food or with grams that are
 * no portion. */
function portionOfRow(row: ListRow): Portion | null {
  const grams = readNumber(row.grams);
  return row.food === null || grams === null ? null : portionOf(row.food, grams);
}

/**
 * What «Add to diary» writes: a portion for each line with a food. Null
 * when there is nothing to write, or a line with a food has grams that are
 * no portion: the user corrects it or removes it first. Lines without a
 * food write nothing; the page says so on each.
 */
export function portionsOfList(rows: readonly ListRow[]): Portion[] | null {
  const portions: Portion[] = [];
  for (const row of rows) {
    if (row.food === null) {
      continue;
    }
    const portion = portionOfRow(row);
    if (portion === null) {
      return null;
    }
    portions.push(portion);
  }
  return portions.length > 0 ? portions : null;
}

/**
 * The foods the search of `query` shows here. As in «Add food», and when
 * that finds nothing, by the English names too: the word of a line the
 * table does not have is the model's, in English, in every language.
 */
export function foodsForWord(
  query: string,
  ownFoods: readonly Food[],
  language: Language,
): Food[] {
  const found = foodsFor(query, ownFoods, language);
  return found.length > 0 || query.trim() === ""
    ? found
    : searchFoods(FOOD_TABLE, query, SEARCH_LIMIT);
}

type Props = {
  visible: boolean;
  ownFoods: readonly Food[];
  language: Language;
  onClose: () => void;
};

/**
 * «From your photo» (TASK-489 part M, ADR-0397 note 10): the list the
 * model made of a photo, to be corrected before anything is written. The
 * model gave words and grams; the foods, and so every calorie, are the
 * app's own table's. Each line's food and grams can be changed, a line can
 * be removed, a food can be added. Nothing reaches the diary before «Add
 * to diary»: then the lines are portions like any other, and the photo
 * stays beside the meal.
 */
export function FoodPhotoResult({ visible, ownFoods, language, onClose }: Props) {
  const reading = usePhotoReading();
  const ready = reading !== null && reading.state === "ready" ? reading : null;

  function add(portions: readonly Portion[]) {
    if (ready === null) {
      return;
    }
    const meals = portions.reduce(
      (now, portion) => withPortion(now, ready.meal, portion),
      mealsOn(ready.day),
    );
    if (writeDay(ready.day, meals)) {
      showMealPhoto(ready.photo);
      dropPhotoReading(true);
      selectionFeel();
    }
    onClose();
  }

  return (
    <NutritionSheet visible={visible} onClose={onClose} testID="food-photo-result">
      {/* Mounted with the sheet: the list as the model gave it at every
          opening. */}
      {ready !== null && (
        <PhotoList
          reading={ready}
          ownFoods={ownFoods}
          language={language}
          onAdd={add}
          onCancel={onClose}
        />
      )}
    </NutritionSheet>
  );
}

type ListProps = {
  reading: PhotoReading;
  ownFoods: readonly Food[];
  language: Language;
  onAdd: (portions: readonly Portion[]) => void;
  onCancel: () => void;
};

/** The line whose food is being looked for; null for a food to add. */
type Picking = { row: number | null };

export function PhotoList({ reading, ownFoods, language, onAdd, onCancel }: ListProps) {
  const [rows, setRows] = useState<ListRow[]>(() => listOf(reading));
  const [next, setNext] = useState(rows.length);
  const [picking, setPicking] = useState<Picking | null>(null);
  const [query, setQuery] = useState("");

  function look(row: number | null, word: string) {
    setQuery(word);
    setPicking({ row });
  }

  function pick(food: Food) {
    if (picking === null) {
      return;
    }
    if (picking.row === null) {
      setRows([...rows, { id: next, name: "", grams: "", food }]);
      setNext(next + 1);
    } else {
      setRows(rows.map((row) => (row.id === picking.row ? { ...row, food } : row)));
    }
    setPicking(null);
  }

  if (picking !== null) {
    const found = foodsForWord(query, ownFoods, language);
    return (
      <View style={styles.step} testID="photo-list-search">
        <Text style={styles.title} accessibilityRole="header">
          {t("From your photo")}
        </Text>
        <TextInput
          style={gymStyles.input}
          value={query}
          onChangeText={setQuery}
          placeholder={t("Search food")}
          placeholderTextColor={color.textFaint}
          keyboardAppearance="dark"
          autoCorrect={false}
          autoFocus
          returnKeyType="search"
          accessibilityLabel={t("Search food")}
          testID="photo-list-search-input"
        />
        <ScrollView
          style={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {found.map((food) => (
            <Tap
              key={food.key}
              style={styles.result}
              onPress={() => pick(food)}
              accessibilityRole="button"
              testID={`photo-list-result-${food.key}`}
            >
              <Text style={styles.name} numberOfLines={2}>
                {foodNameIn(food, language)}
              </Text>
              <Text
                style={styles.muted}
              >{`${kcalLabel(food.kcalPer100g)} / 100 g`}</Text>
            </Tap>
          ))}
          {found.length === 0 && query.trim() !== "" && (
            <Text style={styles.none}>{t("No food found.")}</Text>
          )}
        </ScrollView>
        <Tap
          style={[gymStyles.button, styles.wide]}
          onPress={() => setPicking(null)}
          accessibilityRole="button"
          testID="photo-list-search-back"
        >
          <Text style={gymStyles.buttonText}>{t("Back")}</Text>
        </Tap>
      </View>
    );
  }

  const portions = portionsOfList(rows);
  const total = portionsKcal(
    rows.flatMap((row) => {
      const portion = portionOfRow(row);
      return portion === null ? [] : [portion];
    }),
  );
  return (
    <View style={styles.step} testID="photo-list">
      <View style={styles.head}>
        <MealPhoto name={reading.photo} />
        <Text style={[styles.title, styles.grow]} accessibilityRole="header">
          {t("From your photo")}
        </Text>
      </View>
      <Text style={styles.text}>
        {t(
          "An estimate from a photo: foods and grams can be wrong. Check them before you add.",
        )}
      </Text>
      <Text style={styles.muted}>
        {t("Don't rely on it for allergies: a photo can't show every ingredient.")}
      </Text>
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {rows.map((row) => {
          const food = row.food;
          const portion = portionOfRow(row);
          const remove = (
            <Tap
              style={styles.link}
              onPress={() => setRows(rows.filter((other) => other.id !== row.id))}
              accessibilityRole="button"
              testID={`photo-list-remove-${row.id}`}
            >
              <Text style={styles.linkText}>{t("Remove")}</Text>
            </Tap>
          );
          if (food === null) {
            return (
              <View key={row.id} style={styles.row} testID={`photo-list-row-${row.id}`}>
                <Text style={styles.name}>
                  {t("«{word}» is not in the list.", { word: row.name })}
                </Text>
                <View style={styles.links}>
                  <Tap
                    style={styles.link}
                    onPress={() => look(row.id, row.name)}
                    accessibilityRole="button"
                    testID={`photo-list-search-${row.id}`}
                  >
                    <Text style={styles.linkText}>{t("Search")}</Text>
                  </Tap>
                  {remove}
                </View>
              </View>
            );
          }
          const name = foodNameIn(food, language);
          return (
            <View key={row.id} style={styles.row} testID={`photo-list-row-${row.id}`}>
              <View style={styles.line}>
                <Text style={styles.name} numberOfLines={2}>
                  {name}
                </Text>
                <Text style={styles.kcal} testID={`photo-list-kcal-${row.id}`}>
                  {portion === null ? "—" : kcalLabel(kcalOf(food, portion.grams))}
                </Text>
              </View>
              <View style={styles.links}>
                <TextInput
                  style={[gymStyles.input, styles.grams]}
                  value={row.grams}
                  onChangeText={(grams) =>
                    setRows(
                      rows.map((other) =>
                        other.id === row.id ? { ...other, grams } : other,
                      ),
                    )
                  }
                  keyboardType="number-pad"
                  maxLength={String(GRAMS.max).length}
                  placeholder={t("Grams")}
                  placeholderTextColor={color.textFaint}
                  keyboardAppearance="dark"
                  returnKeyType="done"
                  accessibilityLabel={`${t("Grams")}, ${name}`}
                  testID={`photo-list-grams-${row.id}`}
                />
                <Text style={styles.muted}>g</Text>
                <Tap
                  style={styles.link}
                  onPress={() => look(row.id, "")}
                  accessibilityRole="button"
                  accessibilityLabel={`${t("Change food")}, ${name}`}
                  testID={`photo-list-change-${row.id}`}
                >
                  <Text style={styles.linkText}>{t("Change food")}</Text>
                </Tap>
                {remove}
              </View>
            </View>
          );
        })}
        <Tap
          style={styles.link}
          onPress={() => look(null, "")}
          accessibilityRole="button"
          testID="photo-list-add-food"
        >
          <Text style={styles.linkText}>{t("Add a food")}</Text>
        </Tap>
      </ScrollView>
      <Hairline />
      <View style={styles.line}>
        <Text style={styles.muted}>{t("Total (est.)")}</Text>
        <Text style={styles.kcal} testID="photo-list-total">
          {kcalLabel(total)}
        </Text>
      </View>
      <View style={gymStyles.row}>
        <Tap
          style={gymStyles.button}
          onPress={onCancel}
          accessibilityRole="button"
          testID="photo-list-cancel"
        >
          <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
        </Tap>
        <Tap
          style={[gymStyles.button, portions === null && gymStyles.disabled]}
          onPress={() => portions !== null && onAdd(portions)}
          disabled={portions === null}
          accessibilityRole="button"
          accessibilityState={{ disabled: portions === null }}
          testID="photo-list-add"
        >
          <Text style={gymStyles.buttonText}>{t("Add to diary")}</Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    flexShrink: 1,
    gap: space.sm,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  grow: {
    flex: 1,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
  scroll: {
    flexShrink: 1,
  },
  row: {
    paddingVertical: space.xs,
  },
  line: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  name: {
    ...font.body,
    flexShrink: 1,
    color: color.text,
  },
  kcal: {
    ...font.body,
    color: color.text,
  },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space.md,
  },
  grams: {
    width: MIN_TAP_SIZE * 2,
    textAlign: "right",
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  linkText: {
    ...font.body,
    color: color.text,
    textDecorationLine: "underline",
  },
  result: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    paddingVertical: space.xs,
  },
  none: {
    ...font.body,
    color: color.textMuted,
    paddingVertical: space.sm,
  },
  wide: {
    flex: 0,
  },
});
