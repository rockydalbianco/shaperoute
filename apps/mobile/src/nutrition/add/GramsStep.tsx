import { useState } from "react";
import { StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";

import { readNumber } from "../../body/bodyUnits";
import { gymStyles } from "../../gym/gymStyles";
import { t, tLater } from "../../i18n";
import type { Language } from "../../i18n/languages";
import { keyboardTone } from "../../theme/keyboardTone";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { buttonGlass } from "../../ui/buttonGlass";
import { Hairline } from "../../ui/Hairline";
import { PillButton } from "../../ui/PillButton";
import { SectionCard } from "../../ui/SectionCard";
import { Tap } from "../../ui/Tap";
import { useGlassMode } from "../../ui/useGlassMode";
import { DAY_LARGE_TEXT, DAY_SHRINK } from "../day/dayLook";
import { foodNameIn } from "../foodNames";
import { type Food, kcalOf } from "../foods";
import { macrosOf } from "../intake";
import { kcalLabel } from "../MealCard";
import { GRAMS, type Meal, NO_MEALS, type Portion, portionOf } from "../plan";
import { StepPage } from "./AddFrame";
import { addToMeal } from "./AddHead";

/** The round «−» and «+», in points: two fingers find them. */
const ROUND = 56;

/** Up to these grams «−» and «+» go by the smaller of the two steps. */
const SMALL = 50;
const STEPS = { small: 5, large: 10 } as const;

/**
 * The grams after a touch of «+» (1) or «−» (−1): the next round number,
 * fives up to 50 g and tens after, within what a portion weighs. From an
 * empty field it starts from nothing, not from a portion MuW thought of.
 */
export function stepped(grams: number, way: 1 | -1): number {
  const step = (way > 0 ? grams < SMALL : grams <= SMALL) ? STEPS.small : STEPS.large;
  const next =
    way > 0
      ? Math.floor(grams / step) * step + step
      : Math.ceil(grams / step) * step - step;
  return Math.min(GRAMS.max, Math.max(GRAMS.min, next));
}

type Props = {
  food: Food;
  language: Language;
  /** The meal it goes in, for the words of the button. */
  meal: Meal;
  /** What the field starts from: the grams of the portion, or of the last
   * time; empty for a food never written. */
  start: string;
  /** It is in the diary already: «Save» and «Remove», not «Add to dinner». */
  written: boolean;
  onPortion: (portion: Portion) => void;
  onRemove: () => void;
  /** «Edit», for a food of the user's, with what is typed so far. */
  onEdit?: (typed: string) => void;
  onBack?: () => void;
  onClose: () => void;
};

/**
 * How much of a food (TASK-694, the board's «Quantità»): the grams typed or
 * stepped, the calories of that portion as an estimate and, where they are
 * known, its protein, carbohydrates and fat. The calories are the ones the
 * diary will count, from the same function.
 */
export function GramsStep({
  food,
  language,
  meal,
  start,
  written,
  onPortion,
  onRemove,
  onEdit,
  onBack,
  onClose,
}: Props) {
  const [text, setText] = useState(start);
  const typed = readNumber(text);
  const made = typed === null ? null : portionOf(food, typed);
  const from = typed ?? 0;
  const per100g = `${kcalLabel(food.kcalPer100g)} / 100 g`;
  const theirs = food.fromOpenFoodFacts === true ? t("from Open Food Facts") : null;
  const add = () => made !== null && onPortion(made);
  return (
    <StepPage
      onBack={onBack}
      onClose={onClose}
      foot={
        written ? (
          <View style={styles.buttons}>
            <PillButton
              kind="danger"
              label={t("Remove")}
              onPress={onRemove}
              style={styles.button}
              testID="add-food-remove"
            />
            <PillButton
              kind="primary"
              label={t("Save")}
              onPress={add}
              disabled={made === null}
              style={styles.button}
              testID="add-food-confirm"
            />
          </View>
        ) : (
          <PillButton
            kind="primary"
            label={addToMeal(meal)}
            onPress={add}
            disabled={made === null}
            style={styles.wide}
            testID="add-food-confirm"
          />
        )
      }
      testID="add-food-grams"
    >
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {foodNameIn(food, language)}
        </Text>
        <Text
          style={styles.muted}
          accessibilityLabel={[
            t("{kcal} per 100 g", { kcal: kcalLabel(food.kcalPer100g) }),
            theirs,
          ]
            .filter(Boolean)
            .join(", ")}
        >
          {[per100g, theirs].filter(Boolean).join(" · ")}
        </Text>
      </View>
      <SectionCard>
        <View style={styles.amount}>
          <Round
            mark="−"
            label={t("Less {field}", { field: t("Grams") })}
            disabled={from <= GRAMS.min}
            onPress={() => setText(String(stepped(from, -1)))}
            testID="add-food-grams-less"
          />
          <TextInput
            style={[gymStyles.input, styles.number]}
            value={text}
            onChangeText={setText}
            keyboardType="number-pad"
            maxLength={String(GRAMS.max).length}
            // The number is as large as it can be already.
            maxFontSizeMultiplier={1}
            placeholderTextColor={color.textFaint}
            keyboardAppearance={keyboardTone}
            returnKeyType="done"
            autoFocus
            // A number typed takes the place of the one of the last time.
            selectTextOnFocus
            accessibilityLabel={t("Grams")}
            testID="add-food-grams-input"
          />
          <Round
            mark="+"
            label={t("More {field}", { field: t("Grams") })}
            disabled={from >= GRAMS.max}
            onPress={() => setText(String(stepped(from, 1)))}
            testID="add-food-grams-more"
          />
        </View>
        <Text
          style={[styles.muted, styles.centred]}
          importantForAccessibility="no"
          accessibilityElementsHidden
        >
          {t("Grams")}
        </Text>
      </SectionCard>
      <Holds portion={made} />
      {onEdit !== undefined && (
        <PillButton
          kind="neutral"
          label={t("Edit")}
          onPress={() => onEdit(text)}
          style={styles.edit}
          testID="add-food-edit-own"
        />
      )}
    </StepPage>
  );
}

/** «−» or «+» beside the grams. */
function Round({
  mark,
  label,
  disabled,
  onPress,
  testID,
}: {
  mark: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  const face = buttonGlass(useGlassMode(), "round");
  return (
    <Tap
      style={[styles.round, face, disabled && gymStyles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      <Text style={styles.mark} maxFontSizeMultiplier={DAY_LARGE_TEXT}>
        {mark}
      </Text>
    </Tap>
  );
}

// In English; shown with t() in the app's language.
const MACROS = [
  { kind: "protein", name: tLater("Protein") },
  { kind: "carbs", name: tLater("Carbs") },
  { kind: "fat", name: tLater("Fat") },
] as const;

/** What the portion holds: «—» until its grams are a portion's. Protein,
 * carbohydrates and fat only for a food that has the three, as the diary
 * counts them. */
function Holds({ portion }: { portion: Portion | null }) {
  const { fontScale } = useWindowDimensions();
  const large = fontScale > DAY_LARGE_TEXT;
  const kcal = portion === null ? "—" : kcalLabel(kcalOf(portion.food, portion.grams));
  const macros =
    portion === null ? null : macrosOf({ ...NO_MEALS, breakfast: [portion] });
  const grams =
    macros === null
      ? null
      : { protein: macros.proteinG, carbs: macros.carbsG, fat: macros.fatG };
  return (
    <SectionCard>
      <View
        style={styles.estimate}
        accessible
        accessibilityLabel={`${t("Estimate")}, ${kcal}`}
      >
        <Text style={styles.kcal} testID="add-food-estimate">
          {kcal}
        </Text>
        <Text style={styles.muted}>{t("Estimate")}</Text>
      </View>
      {grams !== null && (
        <>
          <Hairline />
          <View
            style={[styles.macros, large && styles.macrosUnder]}
            testID="add-food-macros"
          >
            {MACROS.map(({ kind, name }) => (
              <View
                key={kind}
                style={[styles.macro, large && styles.macroUnder]}
                accessible
                accessibilityLabel={`${t(name)}, ${grams[kind]} g`}
              >
                <Text style={styles.grams}>{`${grams[kind]} g`}</Text>
                <View style={styles.macroName}>
                  <View style={[styles.dot, { backgroundColor: color[kind] }]} />
                  <Text
                    style={styles.macroWord}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={DAY_SHRINK}
                  >
                    {t(name)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </>
      )}
    </SectionCard>
  );
}

/** The dot of a macro, in points. */
const DOT = 8;

const styles = StyleSheet.create({
  head: {
    alignItems: "center",
    paddingVertical: space.sm,
  },
  title: {
    ...font.title,
    textAlign: "center",
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
  centred: {
    textAlign: "center",
  },
  amount: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
    paddingTop: space.sm,
  },
  // As wide as «5000»; narrower where the row has less.
  number: {
    flexShrink: 1,
    width: 2 * ROUND + space.lg,
    minHeight: ROUND + space.sm,
    textAlign: "center",
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  round: {
    width: ROUND,
    height: ROUND,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  mark: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.medium,
    color: color.text,
  },
  estimate: {
    alignItems: "center",
  },
  kcal: {
    ...font.title,
    fontVariant: ["tabular-nums"],
    color: color.text,
  },
  macros: {
    flexDirection: "row",
    gap: space.sm,
  },
  macrosUnder: {
    flexDirection: "column",
  },
  macro: {
    flex: 1,
    alignItems: "center",
  },
  macroUnder: {
    flex: 0,
    flexDirection: "row-reverse",
    justifyContent: "space-between",
  },
  grams: {
    ...font.cardTitle,
    fontVariant: ["tabular-nums"],
    color: color.text,
  },
  macroName: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: radius.pill,
  },
  // With no line height, as every text that shrinks (`ui/StatBlock.tsx`).
  macroWord: {
    flexShrink: 1,
    fontSize: fontSize.small,
    color: color.textMuted,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
  },
  button: {
    flex: 1,
  },
  wide: {
    minHeight: MIN_TAP_SIZE + space.sm,
  },
  edit: {
    alignSelf: "center",
  },
});
