import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { readNumber } from "../../body/bodyUnits";
import { gymStyles } from "../../gym/gymStyles";
import { selectionFeel } from "../../haptics/haptics";
import { t } from "../../i18n";
import type { Language } from "../../i18n/languages";
import { keyboardTone } from "../../theme/keyboardTone";
import { color, font, MIN_TAP_SIZE, radius, space } from "../../theme/tokens";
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
import { photoStyles } from "./photoStyles";

/** The side of the round face under a line's ✕, in points. */
const CROSS_FACE = 28;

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

/**
 * What the sheet shows:
 * - "list": the lines, one a food, as a meal of the diary;
 * - "edit": a line touched, its grams to rewrite; `id` null for a food
 *   just added, which becomes a line with its grams;
 * - "search": the food of a line being looked for; `id` null for a food to
 *   add.
 */
type At =
  | { at: "list" }
  | { at: "edit"; id: number | null; food: Food; grams: string }
  | { at: "search"; id: number | null };

export function PhotoList({ reading, ownFoods, language, onAdd, onCancel }: ListProps) {
  const [rows, setRows] = useState<ListRow[]>(() => listOf(reading));
  const [next, setNext] = useState(rows.length);
  const [at, setAt] = useState<At>({ at: "list" });
  const [query, setQuery] = useState("");

  function look(id: number | null, word: string) {
    setQuery(word);
    setAt({ at: "search", id });
  }

  function pick(food: Food) {
    if (at.at !== "search") {
      return;
    }
    if (at.id === null) {
      // A food added has no grams yet: they are typed next.
      setAt({ at: "edit", id: null, food, grams: "" });
      return;
    }
    setRows(rows.map((row) => (row.id === at.id ? { ...row, food } : row)));
    setAt({ at: "list" });
  }

  function remove(id: number) {
    setRows(rows.filter((row) => row.id !== id));
    setAt({ at: "list" });
  }

  if (at.at === "search") {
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
          keyboardAppearance={keyboardTone}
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
              style={styles.line}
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
          style={[gymStyles.button, photoStyles.soft, styles.wide]}
          onPress={() => setAt({ at: "list" })}
          accessibilityRole="button"
          testID="photo-list-search-back"
        >
          <Text style={[gymStyles.buttonText, photoStyles.softText]}>{t("Back")}</Text>
        </Tap>
      </View>
    );
  }

  if (at.at === "edit") {
    const { id, food } = at;
    const typed = readNumber(at.grams);
    const made = typed === null ? null : portionOf(food, typed);
    const save = () => {
      if (made === null) {
        return;
      }
      const grams = String(made.grams);
      if (id === null) {
        setRows([...rows, { id: next, name: "", grams, food }]);
        setNext(next + 1);
      } else {
        setRows(rows.map((row) => (row.id === id ? { ...row, grams } : row)));
      }
      setAt({ at: "list" });
    };
    return (
      <View style={styles.step} testID="photo-list-edit">
        <Text style={styles.title} accessibilityRole="header">
          {foodNameIn(food, language)}
        </Text>
        <Text style={styles.muted}>{`${kcalLabel(food.kcalPer100g)} / 100 g`}</Text>
        <Text style={styles.label}>{t("Grams")}</Text>
        <TextInput
          style={gymStyles.input}
          value={at.grams}
          onChangeText={(grams) => setAt({ ...at, grams })}
          keyboardType="number-pad"
          maxLength={String(GRAMS.max).length}
          placeholderTextColor={color.textFaint}
          keyboardAppearance={keyboardTone}
          returnKeyType="done"
          autoFocus
          onSubmitEditing={save}
          accessibilityLabel={t("Grams")}
          testID="photo-list-grams"
        />
        <View style={[photoStyles.panel, styles.band]}>
          <Text style={styles.muted}>{t("Estimate")}</Text>
          <Text style={photoStyles.number} testID="photo-list-estimate">
            {made === null ? "—" : kcalLabel(kcalOf(food, made.grams))}
          </Text>
        </View>
        <View style={gymStyles.row}>
          <Tap
            style={[gymStyles.button, photoStyles.soft]}
            onPress={() => setAt({ at: "list" })}
            accessibilityRole="button"
            testID="photo-list-edit-back"
          >
            <Text style={[gymStyles.buttonText, photoStyles.softText]}>
              {t("Back")}
            </Text>
          </Tap>
          <Tap
            style={[
              gymStyles.button,
              gymStyles.primary,
              made === null && gymStyles.disabled,
            ]}
            onPress={save}
            disabled={made === null}
            accessibilityRole="button"
            accessibilityState={{ disabled: made === null }}
            testID="photo-list-save"
          >
            <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
              {t("Save")}
            </Text>
          </Tap>
        </View>
        {id !== null && (
          <View style={styles.links}>
            <Tap
              style={photoStyles.chip}
              onPress={() => look(id, "")}
              accessibilityRole="button"
              testID="photo-list-change"
            >
              <Text style={photoStyles.chipText}>{t("Change food")}</Text>
            </Tap>
            <Tap
              style={[photoStyles.chip, photoStyles.danger]}
              onPress={() => remove(id)}
              accessibilityRole="button"
              testID="photo-list-edit-remove"
            >
              <Text style={[photoStyles.chipText, photoStyles.dangerText]}>
                {t("Remove")}
              </Text>
            </Tap>
          </View>
        )}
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
      <View style={photoStyles.panel}>
        <Text style={styles.text}>
          {t(
            "An estimate from a photo: foods and grams can be wrong. Check them before you add.",
          )}
        </Text>
        <Text style={styles.muted}>
          {t("Don't rely on it for allergies: a photo can't show every ingredient.")}
        </Text>
      </View>
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {rows.map((row) => {
          const food = row.food;
          const name = food === null ? row.name : foodNameIn(food, language);
          const cross = (
            <Pressable
              style={styles.cross}
              onPress={() => remove(row.id)}
              accessibilityRole="button"
              accessibilityLabel={`${t("Remove")}, ${name}`}
              testID={`photo-list-remove-${row.id}`}
            >
              <View style={styles.crossFace}>
                <Text style={styles.crossMark}>✕</Text>
              </View>
            </Pressable>
          );
          if (food === null) {
            return (
              <View
                key={row.id}
                style={styles.line}
                testID={`photo-list-row-${row.id}`}
              >
                <Text style={styles.name}>
                  {t("«{word}» is not in the list.", { word: row.name })}
                </Text>
                <Tap
                  style={photoStyles.chip}
                  onPress={() => look(row.id, row.name)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t("Search")}, ${row.name}`}
                  testID={`photo-list-search-${row.id}`}
                >
                  <Text style={photoStyles.chipText}>{t("Search")}</Text>
                </Tap>
                {cross}
              </View>
            );
          }
          const portion = portionOfRow(row);
          const kcal = portion === null ? "—" : kcalLabel(kcalOf(food, portion.grams));
          return (
            // A line as in a meal of the diary: a touch opens its grams.
            <View key={row.id} style={styles.line} testID={`photo-list-row-${row.id}`}>
              <Tap
                style={styles.food}
                onPress={() =>
                  setAt({ at: "edit", id: row.id, food, grams: row.grams })
                }
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${row.grams} g, ${kcal}`}
                testID={`photo-list-food-${row.id}`}
              >
                <Text style={styles.name} numberOfLines={2}>
                  {name}
                  <Text style={styles.grams}>{` · ${row.grams} g`}</Text>
                </Text>
                <Text style={photoStyles.number}>{kcal}</Text>
              </Tap>
              {cross}
            </View>
          );
        })}
        <Tap
          style={[photoStyles.chip, styles.more]}
          onPress={() => look(null, "")}
          accessibilityRole="button"
          testID="photo-list-add-food"
        >
          <Text style={photoStyles.chipText}>{`+ ${t("Add a food")}`}</Text>
        </Tap>
      </ScrollView>
      <View style={[photoStyles.panel, styles.band]}>
        <Text style={styles.text}>{t("Total (est.)")}</Text>
        <Text style={[photoStyles.number, styles.total]} testID="photo-list-total">
          {kcalLabel(total)}
        </Text>
      </View>
      <View style={gymStyles.row}>
        <Tap
          style={[gymStyles.button, photoStyles.soft]}
          onPress={onCancel}
          accessibilityRole="button"
          testID="photo-list-cancel"
        >
          <Text style={[gymStyles.buttonText, photoStyles.softText]}>
            {t("Cancel")}
          </Text>
        </Tap>
        <Tap
          style={[
            gymStyles.button,
            gymStyles.primary,
            portions === null && gymStyles.disabled,
          ]}
          onPress={() => portions !== null && onAdd(portions)}
          disabled={portions === null}
          accessibilityRole="button"
          accessibilityState={{ disabled: portions === null }}
          testID="photo-list-add"
        >
          <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
            {t("Add to diary")}
          </Text>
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
  label: {
    ...font.small,
    color: color.textMuted,
    marginTop: space.xs,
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
  line: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  food: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  name: {
    ...font.body,
    flex: 1,
    color: color.text,
  },
  grams: {
    color: color.textMuted,
  },
  cross: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  // The mark sits on a small round face, so it reads as something to touch.
  crossFace: {
    width: CROSS_FACE,
    height: CROSS_FACE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  crossMark: {
    ...font.small,
    color: color.text,
  },
  // A label and its number on the feature's veil: the estimate, the total.
  band: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  total: {
    ...font.heading,
  },
  more: {
    marginTop: space.sm,
    marginBottom: space.sm,
  },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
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
