import { Fragment, type ReactNode, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../../i18n";
import type { Language } from "../../i18n/languages";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Cascade } from "../../ui/Cascade";
import { Hairline } from "../../ui/Hairline";
import { IconSquare } from "../../ui/IconSquare";
import { SectionCard } from "../../ui/SectionCard";
import { Tap } from "../../ui/Tap";
import { foodNameIn } from "../foodNames";
import { kcalOf } from "../foods";
import { portionsKcal } from "../intake";
import type { LocalDay } from "../localDay";
import { kcalLabel, mealTitle } from "../MealCard";
import { type DayMeals, type Meal, MEALS, type Portion } from "../plan";
import { isQuick } from "../quickAdd";
import { canWriteMealAsDayBefore } from "../useNutrition";
import { AddButton } from "./AddButton";
import { Chevron } from "./Chevron";
import { DAY_SHRINK, DAY_YELLOW, DAY_YELLOW_INK, useRoomBeside } from "./dayLook";
import { MEAL_ICONS } from "./mealIcons";

/** The square of a meal's sign, and the sign, in points. */
const SQUARE = 40;
const SIGN = 22;
/** The «⌄» beside a meal's name. */
const OPENS = 14;
const OPENS_GAP = space.xs + 2;

/** What a row takes that is not words: the edges of the page and of the
 * card, the sign, the «⌄», the «+» and the gaps. */
const ROW = 4 * space.lg + SQUARE + OPENS_GAP + OPENS + MIN_TAP_SIZE + 3 * space.md;
/** A meal's name and «1234 kcal», in points. The longest names are a little
 * more («Petit-déjeuner»), and get as much smaller. */
const ROW_WORDS = 90 + 64;

/** How high «Same as yesterday» is drawn: the touch is as high as any. */
const SAME = 32;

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
  day: LocalDay;
  today: LocalDay;
  meals: DayMeals;
  language: Language;
  /** «+» on a meal. */
  onAdd: (meal: Meal) => void;
  /** A food of a meal touched: its grams, or a «Quick add»'s numbers. */
  onPortion: (meal: Meal, index: number) => void;
  /** «Same as yesterday» on an empty meal. */
  onSame: (meal: Meal) => void;
  /** Under a meal: what «Add from a photo» leaves there (TASK-489 M). */
  under?: (meal: Meal) => ReactNode;
};

/**
 * The four meals of a day in one card (TASK-694, rule 6): the sign, the
 * name with the foods in a line under it, the calories and «+». A touch on
 * a meal opens its foods one by one, each with its grams and calories, to
 * change or take away; on an empty one it adds the first, as «+» does.
 * «Same as yesterday» is there only while the meal is empty, so that it
 * never takes away what was written.
 */
export function MealsCard({
  day,
  today,
  meals,
  language,
  onAdd,
  onPortion,
  onSame,
  under,
}: Props) {
  const [opened, setOpened] = useState<readonly Meal[]>([]);
  const same = day === today ? SAME_AS.today : SAME_AS.before;
  return (
    <SectionCard style={styles.card} testID="diary-meals">
      {MEALS.map((meal, index) => {
        const open = opened.includes(meal);
        return (
          <Fragment key={meal}>
            {index > 0 && <Hairline />}
            <MealRow
              meal={meal}
              portions={meals[meal]}
              language={language}
              open={open}
              onOpen={() =>
                setOpened(
                  open ? opened.filter((each) => each !== meal) : [...opened, meal],
                )
              }
              onAdd={() => onAdd(meal)}
              onPortion={(portion) => onPortion(meal, portion)}
              same={
                canWriteMealAsDayBefore(day, meal) ? (
                  <Tap
                    style={styles.same}
                    onPress={() => onSame(meal)}
                    accessibilityRole="button"
                    accessibilityLabel={t(same.label, { meal: mealTitle(meal) })}
                    testID={`meal-${meal}-same`}
                  >
                    <View style={styles.samePill}>
                      <Text style={styles.sameText}>{t(same.words)}</Text>
                    </View>
                  </Tap>
                ) : undefined
              }
            >
              {under?.(meal)}
            </MealRow>
          </Fragment>
        );
      })}
    </SectionCard>
  );
}

function MealRow({
  meal,
  portions,
  language,
  open,
  onOpen,
  onAdd,
  onPortion,
  same,
  children,
}: {
  meal: Meal;
  portions: readonly Portion[];
  language: Language;
  /** Its foods are shown one by one. */
  open: boolean;
  onOpen: () => void;
  onAdd: () => void;
  onPortion: (index: number) => void;
  /** «Same as yesterday», when the meal can take it. */
  same?: ReactNode;
  children?: ReactNode;
}) {
  const beside = useRoomBeside(ROW, ROW_WORDS);
  const title = mealTitle(meal);
  const empty = portions.length === 0;
  // The names have commas of their own («Pasta, cooked»): a dot between two.
  const foods = portions.map(({ food }) => foodNameIn(food, language)).join(" · ");
  const kcal = empty ? "—" : kcalLabel(portionsKcal(portions));
  const total = (
    <Text style={styles.kcal} testID={`meal-${meal}-kcal`}>
      {empty ? (
        kcal
      ) : (
        <>
          <Text style={styles.number}>{kcal.split(" ")[0]}</Text>
          {` ${kcal.split(" ")[1]}`}
        </>
      )}
    </Text>
  );
  const inside = (
    <>
      <IconSquare colour={color.food} size={SQUARE} testID={`meal-${meal}-sign`}>
        <Image
          source={MEAL_ICONS[meal]}
          style={styles.sign}
          accessibilityIgnoresInvertColors
        />
      </IconSquare>
      <View style={styles.words}>
        <View style={styles.nameLine}>
          <Text
            style={styles.title}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={DAY_SHRINK}
            accessibilityRole={empty ? "header" : undefined}
          >
            {title}
          </Text>
          {!empty && <Chevron way={open ? "up" : "down"} size={OPENS} />}
        </View>
        {!empty && !open && (
          <Text style={styles.foods} numberOfLines={2} testID={`meal-${meal}-foods`}>
            {foods}
          </Text>
        )}
        {!beside && total}
        {empty && same}
      </View>
      {beside && total}
    </>
  );
  return (
    <View testID={`meal-${meal}`}>
      <View style={styles.row}>
        {empty ? (
          // For the finger only, as wide as a meal with foods: a screen
          // reader has the name, «Same as yesterday» and the «+».
          <Tap
            style={styles.main}
            onPress={onAdd}
            accessible={false}
            importantForAccessibility="no"
            testID={`meal-${meal}-row`}
          >
            {inside}
          </Tap>
        ) : (
          <Tap
            style={styles.main}
            onPress={onOpen}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${kcal}, ${foods}`}
            accessibilityState={{ expanded: open }}
            testID={`meal-${meal}-row`}
          >
            {inside}
          </Tap>
        )}
        <AddButton
          label={`${t("Add food")}, ${title}`}
          onPress={onAdd}
          testID={`meal-${meal}-add`}
        />
      </View>
      {!empty && open && (
        <View style={styles.list}>
          {portions.map((portion, index) => (
            // Each food comes in after the one above it (TASK-489 H).
            <Cascade key={`${portion.food.key}-${index}`} index={index}>
              <FoodLine
                portion={portion}
                language={language}
                onPress={() => onPortion(index)}
                testID={`meal-${meal}-portion-${index}`}
              />
            </Cascade>
          ))}
        </View>
      )}
      {children}
    </View>
  );
}

/** «Pasta, cooked · 180 g … 284 kcal»; a «Quick add» (TASK-629) has no
 * grams to say. */
function FoodLine({
  portion,
  language,
  onPress,
  testID,
}: {
  portion: Portion;
  language: Language;
  onPress: () => void;
  testID: string;
}) {
  const name = foodNameIn(portion.food, language);
  const kcal = kcalLabel(kcalOf(portion.food, portion.grams));
  const grams = isQuick(portion.food) ? null : `${portion.grams} g`;
  return (
    <Tap
      style={styles.food}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[name, grams, kcal].filter(Boolean).join(", ")}
      testID={testID}
    >
      <Text style={styles.foodName} numberOfLines={2}>
        {name}
        {grams !== null && <Text style={styles.foodGrams}>{` · ${grams}`}</Text>}
      </Text>
      <Text style={styles.foodKcal}>{kcal}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  // Each row has its own room, over and under its line.
  card: {
    gap: 0,
    paddingVertical: space.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.md,
  },
  main: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  sign: {
    width: SIGN,
    height: SIGN,
    tintColor: color.food,
  },
  words: {
    flex: 1,
  },
  nameLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: OPENS_GAP,
  },
  // With no line height, as every text that shrinks (`ui/StatBlock.tsx`).
  title: {
    flexShrink: 1,
    fontSize: font.cardTitle.fontSize,
    letterSpacing: font.cardTitle.letterSpacing,
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  foods: {
    ...font.small,
    color: color.textMuted,
  },
  kcal: {
    ...font.small,
    color: color.textMuted,
  },
  number: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
    color: color.text,
  },
  // The touch is as high as any other; the pill inside it is lower, and the
  // row does not grow by the difference.
  same: {
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: MIN_TAP_SIZE,
    marginBottom: (SAME - MIN_TAP_SIZE) / 2,
  },
  samePill: {
    minHeight: SAME,
    justifyContent: "center",
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: DAY_YELLOW,
  },
  sameText: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: DAY_YELLOW_INK,
  },
  // Under the name, past the sign.
  list: {
    paddingLeft: SQUARE + space.md,
    paddingBottom: space.sm,
  },
  food: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  foodName: {
    ...font.body,
    flexShrink: 1,
    color: color.text,
  },
  foodGrams: {
    color: color.textMuted,
  },
  foodKcal: {
    ...font.body,
    color: color.text,
  },
});
