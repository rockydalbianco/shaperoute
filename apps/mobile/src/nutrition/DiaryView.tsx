import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { dayLabel } from "../activities/activityText";
import { gymStyles } from "../gym/gymStyles";
import { t, tLater } from "../i18n";
import { useLanguage } from "../i18n/useLanguage";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { selectionFeel } from "../haptics/haptics";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import { useOnScreen } from "../ui/useOnScreen";
import { balanceOf, signedKcal } from "./activityEnergy";
import { AddFoodSheet } from "./AddFoodSheet";
import { CountUp } from "./CountUp";
import { ringShares } from "./dayRings";
import { EnergyRings } from "./EnergyRings";
import { EnergySheet } from "./EnergySheet";
import { intakeOf, macrosOf, plannedIntake } from "./intake";
import { addDays, type LocalDay, startOf, weekdayOf } from "./localDay";
import { MacroBars } from "./MacroBars";
import { MealCard, mealTitle } from "./MealCard";
import { leftKcal } from "./ownTarget";
import { FOOD_PHOTO_ON } from "./photo/foodPhotoOn";
import { FoodPhotoLink } from "./photo/FoodPhotoLink";
import { FoodPhotoResult } from "./photo/FoodPhotoResult";
import { MealPhotoParts } from "./photo/MealPhotoParts";
import {
  type Meal,
  MEALS,
  type Portion,
  withGrams,
  withoutPortion,
  withPortion,
} from "./plan";
import { TargetSheet } from "./TargetSheet";
import { dayKindOf, dayTargetOf, kindByRule, trainsBy } from "./trainingDay";
import { dayKindName, markAsOther } from "./trainingDayTexts";
import { TRAINING_TARGET_ON } from "./trainingTargetOn";
import { useDayEnergy } from "./useDayEnergy";
import {
  canWriteMealAsDayBefore,
  recentFor,
  useNutrition,
  writeDay,
  writeDayAsPlanned,
  writeMealAsDayBefore,
  writeDayKind,
  writeTarget,
} from "./useNutrition";
import { useShownDay } from "./useToday";
import { Celebration } from "./Celebration";
import { WaterCard } from "./WaterCard";
import { WATER_ON } from "./waterOn";
import { isQuick, withPortionAt } from "./quickAdd";
import { QUICK_ADD_ON } from "./quickAddOn";
import { WeekStrip } from "./WeekStrip";
import { MeasuresDueCard } from "./MeasuresDueCard";
import { WeighInCard } from "./WeighInCard";
import { WeightPage } from "./WeightPage";
import { WeightRow } from "./WeightRow";

/** The unit beside every number of energy (TASK-538, U3): written the same
 * in every language, as on the foods (MealCard.tsx). */
const KCAL = "kcal";

/** «284 kcal» as a screen reader hears it; «—» stays alone. */
function withKcal(value: string): string {
  return value === "—" ? value : `${value} ${KCAL}`;
}

/** «Today», «Yesterday», or the day as the activities write it
 * («Fri 2 Oct 2026»). */
export function diaryDayLabel(day: LocalDay, today: LocalDay): string {
  if (day === today) {
    return t("Today");
  }
  if (day === addDays(today, -1)) {
    return t("Yesterday");
  }
  return dayLabel(startOf(day)?.toISOString() ?? "");
}

// «Same as yesterday» (TASK-614): on today, and on a day before, where it
// copies the day before that one. In English; shown with t().
const SAME_AS = {
  today: {
    words: tLater("Same as yesterday"),
    label: tLater("{meal}: same as yesterday"),
  },
  before: {
    words: tLater("Same as the day before"),
    label: tLater("{meal}: same as the day before"),
  },
} as const;

type Props = {
  /** The phone's day, now. */
  today: LocalDay;
  /** The moment, for the rest counted so far today; a test gives its own. */
  now?: Date;
  /** «Log in», for «Add from a photo» without an account (part M): where
   * the app has the account. Left out, the words alone. */
  onLogIn?: () => void;
};

/** The portion the sheet is open on: a new one for a meal, or one touched.
 * `photo`: a new one, with the sheet on «Add from a photo» (part M). */
type Open = { meal: Meal; index: number | null; photo?: boolean };

/**
 * «Diary» (TASK-489 part B, ADR-0397): what the user ate on a day, meal by
 * meal, with the calories estimated for each portion and for the day. On
 * top, «Eaten», «Used (est.)» and «Balance». «Used (est.)» is the rest of
 * the body and the activities of the private list that began that day
 * (part C1); a tap opens what it is made of, where the user can write
 * their own numbers. Today the rest is counted up to now, and the page
 * says so. «Balance» is eaten less used, with its sign and «Surplus» or
 * «Deficit»: words, not a judgement, and none for a day with nothing
 * written. «My daily target» is there only if the user wrote one, with
 * what is «Left» of it.
 *
 * Since TASK-647, off until TRAINING_TARGET_ON: with a second number of the
 * user's, «On training days», the line says the kind of the day («Training
 * day · 2400 kcal (set by you)») and counts that day's number, «Left» and
 * the ring too; a tap under it («Mark as rest day») changes the kind of
 * that day only. A day with an activity other than a walk is a training
 * day (trainingDay.ts).
 *
 * «Eaten as planned» writes the whole day as the plan has it for that day
 * of the week. It is offered while the day has nothing written, so that it
 * never takes away what the user wrote by hand.
 *
 * The days after today cannot be written: a diary says what was eaten.
 *
 * Since part H the page moves: the two numbers are also two rings on one
 * scale, the numbers count up, the foods of a day come in one after the
 * other, and under the meals are the day's protein, carbohydrates and fat
 * and the week, a day to a pair of columns. The numbers are the same ones;
 * with «Reduce Motion» nothing moves.
 *
 * Since part K1 the weight is here too: on today, «Time to weigh in» when a
 * weigh-in is due and the congratulations; under the week, «Weight», which
 * opens the weight page.
 *
 * Since part M, off until FOOD_PHOTO_ON: «Add food» also takes a photo of
 * the meal. The meal's card then shows the photo being read and, when its
 * list is ready, «Check the list»; the photos whose list went to the diary
 * stay beside the meal.
 *
 * Since TASK-614, «Add food» opens on «Recent», the foods already in the
 * diary with the grams of the last time, and an empty meal offers «Same as
 * yesterday», the same meal of the day before; like «Eaten as planned» it
 * never writes over a meal with something in it.
 */
export function DiaryView({ today, now, onLogIn }: Props) {
  const language = useLanguage();
  const nutrition = useNutrition();
  const [open, setOpen] = useState<Open | null>(null);
  const [shown, setShown] = useState<Open>({ meal: "breakfast", index: null });
  const [targetOpen, setTargetOpen] = useState(false);
  const [energyOpen, setEnergyOpen] = useState(false);
  const [weightOpen, setWeightOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  // At midnight the page goes on to the new day (TASK-678), but not under who
  // is writing: with a sheet open, or after a food written in this visit, it
  // stays on its day, now «Yesterday», until it is seen anew.
  const seen = useOnScreen();
  const [wrote, setWrote] = useState(false);
  if (wrote && !seen) {
    setWrote(false);
  }
  const writing =
    wrote || open !== null || targetOpen || energyOpen || weightOpen || listOpen;
  const [day, setDay] = useShownDay(today, writing);
  const at = now ?? new Date();
  // The week under the diary asks for the pages: its days reach further back.
  const energy = useDayEnergy(day, at, false);

  const meals = nutrition.mealsOn(day);
  const eaten = intakeOf(meals);
  const { target, trainingTarget, dayKinds } = nutrition.settings;
  // «On training days» (TASK-647): the kind of the day, and its target.
  const twoTargets = TRAINING_TARGET_ON && target !== null && trainingTarget !== null;
  const trains = trainsBy(energy.activities, energy.others);
  const kind = dayKindOf(day, trains, dayKinds);
  const dayTarget = twoTargets ? dayTargetOf(target, trainingTarget, kind) : target;
  const left = leftKcal(dayTarget, eaten?.kcal ?? null);
  const balance = balanceOf(eaten?.kcal ?? null, energy);
  const usedKcal = energy.used?.used ?? null;
  const used = usedKcal === null ? "—" : String(usedKcal);
  const last = day >= today;
  const asPlanned =
    eaten === null && plannedIntake(nutrition.plan, weekdayOf(day)) !== null;
  // The sheet keeps what it was opened on while it goes down.
  const sheet = open ?? shown;
  const touched =
    sheet.index === null ? null : (meals[sheet.meal][sheet.index] ?? null);
  // «Recent» (TASK-614): for a new food only, read from the diary itself.
  const recent = sheet.index === null ? recentFor(day, sheet.meal) : undefined;
  const same = day === today ? SAME_AS.today : SAME_AS.before;

  function show(next: Open) {
    setShown(next);
    setOpen(next);
  }

  function write(portion: Portion) {
    if (open === null) {
      return;
    }
    writeDay(
      day,
      open.index === null
        ? withPortion(meals, open.meal, portion)
        : // A «Quick add» changed (TASK-629): its numbers, not its grams.
          isQuick(portion.food)
          ? withPortionAt(meals, open.meal, open.index, portion)
          : withGrams(meals, open.meal, open.index, portion.grams),
    );
    setWrote(true);
    if (open.index === null) {
      // A food on the plate: a light touch of the phone.
      selectionFeel();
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

  function remove() {
    if (open !== null && open.index !== null) {
      writeDay(day, withoutPortion(meals, open.meal, open.index));
      setWrote(true);
    }
    setOpen(null);
  }

  return (
    <View style={styles.diary} testID="nutrition-diary">
      <View style={styles.days}>
        <Tap
          style={styles.arrow}
          onPress={() => setDay(addDays(day, -1))}
          accessibilityRole="button"
          accessibilityLabel={t("Previous day")}
          testID="diary-previous"
        >
          <Text style={styles.arrowMark}>‹</Text>
        </Tap>
        <Text style={styles.day} accessibilityRole="header" testID="diary-day">
          {diaryDayLabel(day, today)}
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
          <Text style={styles.arrowMark}>›</Text>
        </Tap>
      </View>

      {day === today && <Celebration />}
      {day === today && (
        <WeighInCard
          today={today}
          // Only for who took MuW's estimate: a number the user wrote stays theirs.
          onRecalculate={
            nutrition.settings.targetFromEstimate
              ? () => setTargetOpen(true)
              : undefined
          }
        />
      )}
      {/* The measurements of the month (TASK-674 part A): always here, for
          the notification touched to open their form; the card on today. */}
      <MeasuresDueCard shown={day === today} now={at} />

      <View style={styles.card}>
        <View style={styles.top}>
          <EnergyRings shares={ringShares(eaten?.kcal ?? null, usedKcal, dayTarget)} />
          <View style={styles.numbers}>
            <Figure
              label={t("Eaten")}
              value={eaten === null ? "—" : String(eaten.kcal)}
              count={eaten?.kcal ?? null}
              mark={color.food}
              testID="diary-unit-eaten"
            />
            <Tap
              style={styles.number}
              onPress={() => setEnergyOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`${t("Used (est.)")}, ${withKcal(used)}`}
              testID="diary-used"
            >
              <View style={styles.labelLine}>
                <Dot colour={color.energy} testID="diary-dot-used" />
                <Text style={styles.numberLabel}>{`${t("Used (est.)")} ›`}</Text>
              </View>
              <View style={styles.valueLine}>
                <CountUp style={styles.numberValue} value={usedKcal} />
                {usedKcal !== null && <Unit testID="diary-unit-used" />}
              </View>
            </Tap>
            <Figure
              label={t("Balance")}
              value={balance === null ? "—" : signedKcal(balance.balance)}
              count={balance?.balance ?? null}
              format={signedKcal}
              note={
                balance === null || balance.kind === "even"
                  ? undefined
                  : balance.kind === "surplus"
                    ? t("Surplus")
                    : t("Deficit")
              }
              testID="diary-unit-balance"
            />
          </View>
        </View>
        {energy.soFar && (
          <Text style={styles.soFar} testID="diary-so-far">
            {t("Today the energy at rest is counted up to now.")}
          </Text>
        )}
        <Hairline />
        <Tap
          style={styles.target}
          onPress={() => setTargetOpen(true)}
          accessibilityRole="button"
          testID="diary-target"
        >
          {dayTarget === null || left === null ? (
            <Text style={styles.link}>{t("Set my daily target")}</Text>
          ) : (
            <>
              {/* Long in some languages: it takes a second line, and what
                  is left stays whole beside it. */}
              <Text
                style={[styles.targetText, styles.targetName]}
                testID="diary-target-name"
              >
                {twoTargets
                  ? `${dayKindName(kind)} · ${dayTarget} ${KCAL} ${t("(set by you)")}`
                  : `${t("My daily target")} ${dayTarget} ${KCAL} ${t("(set by you)")}`}
              </Text>
              <Text style={styles.targetText} testID="diary-left">
                {`${t("Left")} ${left} ${KCAL}`}
              </Text>
            </>
          )}
        </Tap>
        {twoTargets && (
          <Tap
            style={styles.dayKind}
            onPress={() => {
              if (
                writeDayKind(
                  day,
                  kind === "training" ? "rest" : "training",
                  kindByRule(trains),
                  at,
                )
              ) {
                selectionFeel();
              }
            }}
            accessibilityRole="button"
            testID="diary-day-kind"
          >
            <Text style={styles.dayKindText}>{markAsOther(kind)}</Text>
          </Tap>
        )}
      </View>

      {asPlanned && (
        <Tap
          style={[gymStyles.button, styles.planned]}
          onPress={() => {
            writeDayAsPlanned(day);
            setWrote(true);
          }}
          accessibilityRole="button"
          testID="diary-as-planned"
        >
          <Text style={gymStyles.buttonText}>{t("Eaten as planned")}</Text>
        </Tap>
      )}

      {/* Keyed by the day too: on another day the foods come in again. */}
      {MEALS.map((meal) => (
        <MealCard
          key={`${day}-${meal}`}
          meal={meal}
          portions={meals[meal]}
          language={language}
          onAdd={() => show({ meal, index: null })}
          onPortion={(index) => show({ meal, index })}
          beside={
            <>
              {canWriteMealAsDayBefore(day, meal) && (
                <Tap
                  style={styles.same}
                  onPress={() => copyDayBefore(meal)}
                  accessibilityRole="button"
                  accessibilityLabel={t(same.label, { meal: mealTitle(meal) })}
                  testID={`meal-${meal}-same`}
                >
                  <Text style={styles.sameText}>{t(same.words)}</Text>
                </Tap>
              )}
              {FOOD_PHOTO_ON && (
                <FoodPhotoLink
                  onPress={() => show({ meal, index: null, photo: true })}
                  testID={`meal-${meal}-photo-add`}
                  of={mealTitle(meal)}
                />
              )}
            </>
          }
        >
          {FOOD_PHOTO_ON && (
            <MealPhotoParts
              day={day}
              meal={meal}
              onCheck={() => setListOpen(true)}
              onSearch={() => show({ meal, index: null })}
              onRetry={() => show({ meal, index: null, photo: true })}
            />
          )}
        </MealCard>
      ))}

      {/* Water (TASK-611), off until the user has seen it. */}
      {WATER_ON && <WaterCard day={day} />}
      {eaten !== null && <MacroBars macros={macrosOf(meals)} />}
      <WeekStrip day={day} today={today} now={at} onDay={setDay} />
      <WeightRow onOpen={() => setWeightOpen(true)} />

      <AddFoodSheet
        visible={open !== null}
        meal={sheet.meal}
        portion={touched}
        ownFoods={nutrition.ownFoods.foods}
        language={language}
        onPortion={write}
        onRemove={remove}
        onClose={() => setOpen(null)}
        photo={{ day, first: sheet.photo === true, onLogIn }}
        recent={recent}
        quickAdd={QUICK_ADD_ON}
      />
      {FOOD_PHOTO_ON && (
        <FoodPhotoResult
          visible={listOpen}
          ownFoods={nutrition.ownFoods.foods}
          language={language}
          onClose={() => setListOpen(false)}
        />
      )}
      <TargetSheet
        visible={targetOpen}
        target={target}
        trainingTarget={trainingTarget}
        onTarget={(kcal, fromEstimate, training) => {
          writeTarget(kcal, fromEstimate, training);
          setTargetOpen(false);
        }}
        onClose={() => setTargetOpen(false)}
      />
      <EnergySheet
        visible={energyOpen}
        energy={energy}
        onClose={() => setEnergyOpen(false)}
      />
      <WeightPage
        visible={weightOpen}
        today={today}
        now={at}
        onClose={() => setWeightOpen(false)}
      />
    </View>
  );
}

function Figure({
  label,
  value,
  count,
  format,
  note,
  mark,
  testID,
}: {
  label: string;
  /** The number as it is said: screen readers hear this, not the count. */
  value: string;
  /** The number the figure counts up to; null for «—». */
  count: number | null;
  format?: (value: number) => string;
  /** A word beside the number: «Surplus», «Deficit». */
  note?: string;
  /** The colour of this figure's ring, as a dot before its label. */
  mark?: string;
  /** Of the «kcal» beside the number. */
  testID: string;
}) {
  return (
    <View
      style={styles.number}
      accessible
      accessibilityLabel={[label, withKcal(value), note].filter(Boolean).join(", ")}
    >
      <View style={styles.labelLine}>
        {mark !== undefined && <Dot colour={mark} testID="diary-dot-eaten" />}
        <Text style={styles.numberLabel}>{label}</Text>
      </View>
      <View style={styles.valueLine}>
        <CountUp style={styles.numberValue} value={count} format={format} />
        {count !== null && <Unit testID={testID} />}
        {note !== undefined && <Text style={styles.numberLabel}>{note}</Text>}
      </View>
    </View>
  );
}

/** «kcal», small and grey after a number: not after «—». The figure's label
 * says it already. */
function Unit({ testID }: { testID: string }) {
  return (
    <Text style={styles.numberLabel} testID={testID}>
      {KCAL}
    </Text>
  );
}

/** Which ring a figure is: a dot of the ring's colour. The label says it
 * already, so a screen reader passes over it. */
function Dot({ colour, testID }: { colour: string; testID: string }) {
  return (
    <View
      style={[styles.dot, { backgroundColor: colour }]}
      importantForAccessibility="no"
      accessibilityElementsHidden
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  diary: {
    gap: space.md,
  },
  days: {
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
  arrowMark: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.medium,
  },
  off: {
    opacity: 0.4,
  },
  day: {
    ...font.cardTitle,
    color: color.text,
  },
  card: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  // The rings, and beside them the numbers they show.
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    paddingBottom: space.md,
  },
  numbers: {
    flex: 1,
    gap: space.sm,
  },
  number: {
    gap: space.xs / 2,
  },
  valueLine: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.sm,
  },
  labelLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  dot: {
    width: space.sm,
    height: space.sm,
    borderRadius: space.sm / 2,
  },
  numberLabel: {
    ...font.small,
    color: color.textMuted,
  },
  numberValue: {
    ...font.heading,
    color: color.text,
  },
  soFar: {
    ...font.small,
    color: color.textMuted,
    paddingBottom: space.md,
  },
  target: {
    minHeight: MIN_TAP_SIZE,
    paddingVertical: space.xs,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  targetText: {
    ...font.small,
    color: color.textMuted,
  },
  targetName: {
    flexShrink: 1,
  },
  // «Mark as rest day» (TASK-647): under the line of the target.
  dayKind: {
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: MIN_TAP_SIZE,
  },
  dayKindText: {
    ...font.small,
    color: color.text,
    textDecorationLine: "underline",
  },
  link: {
    ...font.body,
    color: color.text,
    textDecorationLine: "underline",
  },
  planned: {
    flex: 0,
  },
  // As «Add food» beside it (MealCard.tsx).
  same: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  sameText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textDecorationLine: "underline",
  },
});
