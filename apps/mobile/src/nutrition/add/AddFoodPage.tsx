import { type Ref, useImperativeHandle, useRef, useState } from "react";
import { Keyboard, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { t } from "../../i18n";
import { useLanguage } from "../../i18n/useLanguage";
import { SearchBar } from "../../search/SearchBar";
import { space } from "../../theme/tokens";
import type { Food } from "../foods";
import type { LocalDay } from "../localDay";
import type { DayMeals, Meal, Portion } from "../plan";
import type { Recipe } from "../recipes";
import { RecipeSheet } from "../RecipeSheet";
import { mealsOn, useNutrition } from "../useNutrition";
import { AddedBar } from "./AddedBar";
import { AddFrame, OverKeyboard } from "./AddFrame";
import { AddHead } from "./AddHead";
import {
  type AddTab,
  AddTabs,
  FoundList,
  MineList,
  RecentList,
  RecipesList,
} from "./AddLists";
import { AddStep, NEW_OWN, type Step, stepBefore, stepOf } from "./AddStep";
import { AddTiles } from "./AddTiles";
import { useMealRows } from "./useMealRows";

type Props = {
  visible: boolean;
  /** The day it writes on. */
  day: LocalDay;
  /** The day in words, when it is one before today. */
  dayName?: string;
  /** The meal it opens on: its title changes it. */
  meal: Meal;
  /** Opens on «Add from a photo» (TASK-489 M). */
  photoFirst?: boolean;
  /** «Log in», for a photo without an account. */
  onLogIn?: () => void;
  /** «Done», «✕», Android's «back» on the lists. */
  onClose: () => void;
  /** The fake fetch of the tests, for a product looked up by its barcode. */
  fetchFn?: typeof fetch;
};

/**
 * The new «Add food» (TASK-694 part A2, ADR-0502), off with the new
 * «Diary» until NUTRITION_LOOK_ON: a page that stays open, so that a whole
 * meal is written in one visit. «+» writes a food at once with the grams of
 * the last time, and its «✓» takes it away again; a food never written
 * opens on its grams, because MuW proposes no portion (ADR-0397).
 *
 * Everything is written in the diary as it is touched: «✕» loses nothing
 * and «Done» saves nothing more. The sheet of before (`AddFoodSheet.tsx`)
 * stays for «My plan» and for the ingredients of a recipe.
 */
export function AddFoodPage({ visible, ...inside }: Props) {
  const page = useRef<Handle>(null);
  return (
    <AddFrame visible={visible} onBack={() => page.current?.back()} testID="add-food">
      <Inside {...inside} handle={page} />
    </AddFrame>
  );
}

type Handle = {
  /** Android's «back»: from a step to the lists, from the lists out. */
  back: () => void;
};

/** The recipe opened over the lists, and the day as it was then. The sheet
 * keeps showing it while it goes down. */
type RecipeOpen = { recipe: Recipe; before: DayMeals; open: boolean };

function Inside({
  day,
  dayName,
  meal: first,
  photoFirst = false,
  onLogIn,
  onClose,
  fetchFn,
  handle,
}: Omit<Props, "visible"> & { handle: Ref<Handle> }) {
  const language = useLanguage();
  const { ownFoods, ownRecipes } = useNutrition();
  const rows = useMealRows(day, first);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<AddTab>("recent");
  const [step, setStep] = useState<Step | null>(photoFirst ? { at: "photo" } : null);
  const [recipe, setRecipe] = useState<RecipeOpen | null>(null);
  const { meal } = rows;
  const searching = query.trim() !== "";

  function go(next: Step | null) {
    // These two take no keyboard of their own: with the search's still up,
    // what is typed would go in the field underneath.
    if (next?.at === "own" || next?.at === "photo") {
      Keyboard.dismiss();
    }
    setStep(next);
  }

  useImperativeHandle(handle, () => ({
    back() {
      if (step === null) {
        onClose();
      } else {
        go(stepBefore(step));
      }
    },
  }));

  /** What a step made: written, and back to the list that has its row. */
  function write(portion: Portion, written: Portion | null) {
    if (written === null) {
      rows.add(portion);
    } else {
      rows.change(written, portion);
    }
    if (searching || tab !== "mine" || portion.food.source !== "own") {
      setTab("recent");
    }
    setQuery("");
    setStep(null);
  }

  function openRecipe(next: Recipe) {
    Keyboard.dismiss();
    setRecipe({ recipe: next, before: mealsOn(day), open: true });
  }

  function closeRecipe() {
    if (recipe?.open) {
      rows.recipeClosed(recipe.recipe, recipe.before);
      setRecipe({ ...recipe, open: false });
    }
  }

  const foods = {
    rows,
    language,
    onOpen: (food: Food) => go(stepOf(food, rows.stateOf(food))),
  };
  const recipes = { rows, language, ownRecipes, onOpenRecipe: openRecipe };
  const tiles = (
    <AddTiles
      onQuick={() => go({ at: "quick", written: null })}
      onBarcode={() => go({ at: "barcode" })}
      onOwn={() => go(NEW_OWN)}
      onPhoto={() => go({ at: "photo" })}
    />
  );

  return (
    <>
      <View
        style={styles.fill}
        accessibilityElementsHidden={step !== null}
        importantForAccessibility={step === null ? "auto" : "no-hide-descendants"}
      >
        <SafeAreaView style={styles.fill}>
          <AddHead
            meal={meal}
            dayName={dayName}
            onMeal={rows.changeMeal}
            onClose={onClose}
          />
          <View style={styles.search}>
            <SearchBar
              value={query}
              onChange={setQuery}
              // What is found is there already, at every letter.
              onSubmit={() => {}}
              placeholder={t("Search food")}
              testID="add-food-search"
            />
          </View>
          {/* The foot is outside: the keyboard covers it, and what is found
              has all the room that is left. */}
          <OverKeyboard>
            <ScrollView
              // What is found starts from the top, however far down the
              // lists were.
              key={searching ? "found" : "lists"}
              contentContainerStyle={styles.lists}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              testID="add-food-lists"
            >
              {searching ? (
                <>
                  <FoundList
                    {...foods}
                    {...recipes}
                    query={query}
                    ownFoods={ownFoods.foods}
                  />
                  {/* Not there? With what was typed as its name. */}
                  {tiles}
                </>
              ) : (
                <>
                  {tiles}
                  <AddTabs tab={tab} onTab={setTab} />
                  {tab === "recent" && <RecentList {...foods} />}
                  {tab === "mine" && (
                    <MineList
                      {...foods}
                      ownFoods={ownFoods.foods}
                      onOwn={() => go(NEW_OWN)}
                    />
                  )}
                  {tab === "recipes" && <RecipesList {...recipes} />}
                </>
              )}
            </ScrollView>
          </OverKeyboard>
          <AddedBar meal={meal} portions={rows.inMeal} onDone={onClose} />
        </SafeAreaView>
      </View>
      {step !== null && (
        <AddStep
          step={step}
          day={day}
          meal={meal}
          language={language}
          ownFoods={ownFoods.foods}
          startName={query.trim()}
          stateOf={rows.stateOf}
          onStep={go}
          onPortion={write}
          onRemove={(written) => {
            rows.takeAway(written);
            setStep(null);
          }}
          onLogIn={onLogIn}
          onClose={onClose}
          fetchFn={fetchFn}
        />
      )}
      <RecipeSheet
        visible={recipe?.open === true}
        recipe={recipe?.recipe ?? null}
        // Its «Add to diary» writes on the day this page is on.
        today={day}
        onClose={closeRecipe}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  search: {
    // The field is as wide as its row.
    flexDirection: "row",
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  lists: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.xs,
    paddingBottom: space.lg,
  },
});
