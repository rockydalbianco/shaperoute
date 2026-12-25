import { type Ref, useImperativeHandle, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { selectionFeel } from "../../haptics/haptics";
import { t } from "../../i18n";
import { appLanguage } from "../../i18n/language";
import { useLanguage } from "../../i18n/useLanguage";
import { color, font, fontWeight, MIN_TAP_SIZE, space } from "../../theme/tokens";
import { PillButton } from "../../ui/PillButton";
import { Tap } from "../../ui/Tap";
import { useOnScreen } from "../../ui/useOnScreen";
import { AddFoodPage } from "../add/AddFoodPage";
import { EditPortion } from "../add/EditPortion";
import { Celebration } from "../Celebration";
import { EnergySheet } from "../EnergySheet";
import { intakeOf, macrosOf, plannedIntake } from "../intake";
import { addDays, type LocalDay, weekdayOf } from "../localDay";
import { MeasuresDueCard } from "../MeasuresDueCard";
import { FOOD_PHOTO_ON } from "../photo/foodPhotoOn";
import { FoodPhotoResult } from "../photo/FoodPhotoResult";
import { MealPhotoParts } from "../photo/MealPhotoParts";
import { type Meal, type Portion, withoutPortion } from "../plan";
import { withPortionAt } from "../quickAdd";
import { TargetSheet } from "../TargetSheet";
import { useDayEnergy } from "../useDayEnergy";
import {
  useNutrition,
  writeDay,
  writeDayAsPlanned,
  writeDayKind,
  writeMealAsDayBefore,
  writeTarget,
} from "../useNutrition";
import { useShownDay } from "../useToday";
import { WATER_ON } from "../waterOn";
import { WeekStrip } from "../WeekStrip";
import { WeighInCard } from "../WeighInCard";
import { WeightPage } from "../WeightPage";
import { wordDay } from "../weightParts";
import { Chevron } from "./Chevron";
import { DayHero } from "./DayHero";
import { targetOn } from "./dayTarget";
import { DayTiles } from "./DayTiles";
import { mealToAdd } from "./mealAt";
import { MealsCard } from "./MealsCard";
import { WaterDaySheet } from "./WaterDaySheet";
import { WeekDays } from "./WeekDays";
import { WeighInSheet } from "./WeighInSheet";

/** «Today, Friday 18 December», «Yesterday, …», «Wednesday 16 December»:
 * the day over its week, with a capital in every language. */
export function dayInWords(day: LocalDay, today: LocalDay): string {
  const words = wordDay(day, today);
  if (day === today) {
    return `${t("Today")}, ${words}`;
  }
  if (day === addDays(today, -1)) {
    return `${t("Yesterday")}, ${words}`;
  }
  return words.charAt(0).toLocaleUpperCase(appLanguage()) + words.slice(1);
}

/** What the page around the diary may ask of it. */
export type DayPageHandle = {
  /** The yellow «Add food»: on the meal of the hour, or on a day before on
   * the first empty one. */
  addFood: () => void;
};

type Props = {
  /** The phone's day, now. */
  today: LocalDay;
  /** The moment, for the rest counted so far today; a test gives its own. */
  now?: Date;
  /** «Log in», for «Add from a photo» without an account (TASK-489 M). */
  onLogIn?: () => void;
  handle?: Ref<DayPageHandle>;
};

/** What is open on a meal: «Add food», on «Add from a photo» with `photo`;
 * or, with its `index`, the food touched. */
type Open = { meal: Meal; index: number | null; photo?: boolean };

/** What else is open over the page, one at a time. */
type Sheet = "target" | "energy" | "weight" | "weigh-in" | "water" | "photo-list";

/**
 * The new «Diary» (TASK-694 part A1, ADR-0502), off until
 * NUTRITION_LOOK_ON: the day and its week over the rings with what is
 * «Left», the water and the weight, and the four meals in one card. It
 * shows and writes what `DiaryView.tsx` does, with the same functions and
 * under the same rules (its notes say them): only the page is another, and
 * «Add food» with it (part A2, `add/AddFoodPage.tsx`).
 */
export function DayPage({ today, now, onLogIn, handle }: Props) {
  const language = useLanguage();
  const nutrition = useNutrition();
  const [open, setOpen] = useState<Open | null>(null);
  const [shown, setShown] = useState<Open>({ meal: "breakfast", index: null });
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // At midnight the page goes on to the new day (TASK-678), but not under who
  // is writing: with a sheet open, or after a food written in this visit, it
  // stays on its day until it is seen anew.
  const seen = useOnScreen();
  const [wrote, setWrote] = useState(false);
  if (wrote && !seen) {
    setWrote(false);
  }
  const [day, setDay] = useShownDay(today, wrote || open !== null || sheet !== null);
  const at = now ?? new Date();
  // The week at the foot asks for the pages: its days reach further back.
  const energy = useDayEnergy(day, at, false);

  const meals = nutrition.mealsOn(day);
  // The day as «Add food» found it.
  const [found, setFound] = useState(meals);
  const eaten = intakeOf(meals);
  const { settings } = nutrition;
  const target = targetOn(day, energy, settings);
  const last = day >= today;
  const asPlanned =
    eaten === null && plannedIntake(nutrition.plan, weekdayOf(day)) !== null;
  // The page keeps what it was opened on while it goes down.
  const adding = open ?? shown;
  const touched =
    adding.index === null ? null : (meals[adding.meal][adding.index] ?? null);
  const close = () => setSheet(null);

  function show(next: Open) {
    setShown(next);
    setOpen(next);
    setFound(meals);
  }

  /** «Add food» writes by itself, food by food (`add/useMealRows.ts`). */
  function closeAdd() {
    if (meals !== found) {
      setWrote(true);
    }
    setOpen(null);
  }

  useImperativeHandle(handle, () => ({
    addFood() {
      const meal = mealToAdd(day, today, now ?? new Date(), meals);
      show({ meal, index: null });
    },
  }));

  /** The food touched, with other grams or, a «Quick add» (TASK-629), other
   * numbers. */
  function change(portion: Portion) {
    if (open !== null && open.index !== null) {
      writeDay(day, withPortionAt(meals, open.meal, open.index, portion));
      setWrote(true);
    }
    setOpen(null);
  }

  function remove() {
    if (open !== null && open.index !== null) {
      writeDay(day, withoutPortion(meals, open.meal, open.index));
      setWrote(true);
    }
    setOpen(null);
  }

  /** «Same as yesterday»: an empty meal takes the day before's. */
  function copyDayBefore(meal: Meal) {
    if (writeMealAsDayBefore(day, meal)) {
      setWrote(true);
      selectionFeel();
    }
  }

  function changeKind() {
    const other = target.kind === "training" ? "rest" : "training";
    if (writeDayKind(day, other, target.byRule, at)) {
      selectionFeel();
    }
  }

  return (
    <View style={styles.page} testID="nutrition-day">
      <View>
        <View style={styles.head}>
          <Tap
            style={styles.arrow}
            onPress={() => setDay(addDays(day, -1))}
            accessibilityRole="button"
            accessibilityLabel={t("Previous day")}
            testID="diary-previous"
          >
            <Chevron way="left" size={22} colour={color.text} />
          </Tap>
          <Text style={styles.day} accessibilityRole="header" testID="diary-day">
            {dayInWords(day, today)}
          </Text>
          <Tap
            style={[styles.arrow, last && styles.off]}
            onPress={() => setDay(addDays(day, 1))}
            disabled={last}
            accessibilityRole="button"
            accessibilityLabel={t("Next day")}
            accessibilityState={{ disabled: last }}
            testID="diary-next"
          >
            <Chevron way="right" size={22} colour={color.text} />
          </Tap>
        </View>
        <WeekDays day={day} today={today} now={at} onDay={setDay} />
      </View>

      {day === today && <Celebration />}
      {day === today && (
        <WeighInCard
          today={today}
          // Only for who took MuW's estimate: a number the user wrote stays theirs.
          onRecalculate={
            settings.targetFromEstimate ? () => setSheet("target") : undefined
          }
        />
      )}
      {/* The measurements of the month (TASK-674 part A): always here, for
          the notification touched to open their form; the card on today. */}
      <MeasuresDueCard shown={day === today} now={at} />

      <DayHero
        eaten={eaten?.kcal ?? null}
        energy={energy}
        target={target}
        macros={macrosOf(meals)}
        onUsed={() => setSheet("energy")}
        onTarget={() => setSheet("target")}
        onKind={changeKind}
      />
      <DayTiles
        day={day}
        today={today}
        onWeight={() => setSheet("weight")}
        onWeighIn={() => setSheet("weigh-in")}
        onWater={() => setSheet("water")}
      />
      {asPlanned && (
        <PillButton
          kind="neutral"
          label={t("Eaten as planned")}
          onPress={() => {
            writeDayAsPlanned(day);
            setWrote(true);
          }}
          testID="diary-as-planned"
        />
      )}
      {/* Keyed by the day: on another day no meal is open. */}
      <MealsCard
        key={day}
        day={day}
        today={today}
        meals={meals}
        language={language}
        onAdd={(meal) => show({ meal, index: null })}
        onPortion={(meal, index) => show({ meal, index })}
        onSame={copyDayBefore}
        under={
          FOOD_PHOTO_ON
            ? (meal) => (
                <MealPhotoParts
                  day={day}
                  meal={meal}
                  onCheck={() => setSheet("photo-list")}
                  onSearch={() => show({ meal, index: null })}
                  onRetry={() => show({ meal, index: null, photo: true })}
                />
              )
            : undefined
        }
      />
      {/* Eaten and used side by side, day by day: here until the page of
          the trend takes its place (part C). */}
      <WeekStrip day={day} today={today} now={at} onDay={setDay} />

      <AddFoodPage
        visible={open !== null && open.index === null}
        day={day}
        dayName={day === today ? undefined : dayInWords(day, today)}
        meal={adding.meal}
        photoFirst={adding.photo}
        onLogIn={onLogIn}
        onClose={closeAdd}
      />
      <EditPortion
        visible={open !== null && open.index !== null}
        meal={adding.meal}
        portion={touched}
        language={language}
        onPortion={change}
        onRemove={remove}
        onClose={() => setOpen(null)}
      />
      {FOOD_PHOTO_ON && (
        <FoodPhotoResult
          visible={sheet === "photo-list"}
          ownFoods={nutrition.ownFoods.foods}
          language={language}
          onClose={close}
        />
      )}
      <TargetSheet
        visible={sheet === "target"}
        target={settings.target}
        trainingTarget={settings.trainingTarget}
        onTarget={(kcal, fromEstimate, training) => {
          writeTarget(kcal, fromEstimate, training);
          close();
        }}
        onClose={close}
      />
      <EnergySheet visible={sheet === "energy"} energy={energy} onClose={close} />
      <WeightPage visible={sheet === "weight"} today={today} now={at} onClose={close} />
      <WeighInSheet visible={sheet === "weigh-in"} today={today} onClose={close} />
      {WATER_ON && (
        <WaterDaySheet visible={sheet === "water"} day={day} onClose={close} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: space.md,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  arrow: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  off: {
    opacity: 0.4,
  },
  day: {
    ...font.cardTitle,
    flexShrink: 1,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
    color: color.text,
  },
});
