import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { type ExportOutcome, shareCsv, type ShareCsv } from "../air/logbookExport";
import { appWeighIns, type WeighIn } from "../body/weighIns";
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
import { Tap } from "../ui/Tap";
import { NutritionSheet } from "./AddFoodSheet";
import { type DiaryLabels, diaryCsv, diaryFileName } from "./diaryCsv";
import {
  daysOfChoice,
  firstChoice,
  mondayOfChoice,
  type WeekChoice,
} from "./diaryWeek";
import type { LocalDay } from "./localDay";
import { mealTitle } from "./MealCard";
import type { DayMeals } from "./plan";
import { mealsOn as phoneMealsOn } from "./useNutrition";
import { dayMl } from "./water";
import { useWater } from "./waterStore";

type Props = {
  visible: boolean;
  /** The phone's day, now: the weeks are counted from it. */
  today: LocalDay;
  onClose: () => void;
  /** What was written on a day; the tests give their own. */
  mealsOn?: (day: LocalDay) => DayMeals;
  /** The weigh-ins kept; the tests give their own. */
  weighIns?: readonly WeighIn[];
  /** The phone's share sheet with the file; the tests give their own. */
  share?: ShareCsv;
};

// In English; shown with t() in the app's language.
const CHOICES: readonly { choice: WeekChoice; label: string }[] = [
  { choice: "this", label: tLater("This week") },
  { choice: "last", label: tLater("Last week") },
];

/**
 * «Send to my dietitian» (TASK-648, ADR-0397 precisazione 15): the user
 * picks the week, MuW makes the CSV on the phone (diaryCsv.ts) and opens
 * the phone's share sheet with it; the file is deleted as soon as the sheet
 * closes (`shareCsv`, as the logbook's). Nothing goes to MuW's server, no
 * one is kept as the file's addressee.
 */
export function DiarySendSheet({ visible, ...props }: Props) {
  return (
    <NutritionSheet visible={visible} onClose={props.onClose} testID="diary-send-sheet">
      {visible && <Send {...props} />}
    </NutritionSheet>
  );
}

function labels(): DiaryLabels {
  return {
    date: t("Date"),
    meal: t("Meal"),
    food: t("Food@@csv"),
    amount: t("Amount"),
    unit: t("Unit"),
    kcal: "kcal",
    protein: `${t("Protein")} (g)`,
    carbs: `${t("Carbs")} (g)`,
    fat: `${t("Fat")} (g)`,
    meals: {
      breakfast: mealTitle("breakfast"),
      lunch: mealTitle("lunch"),
      dinner: mealTitle("dinner"),
      snacks: mealTitle("snacks"),
    },
    water: t("Water"),
    weight: t("Weight"),
    quickAdd: t("Quick add"),
  };
}

function Send({
  today,
  onClose,
  mealsOn = phoneMealsOn,
  weighIns,
  share = shareCsv,
}: Omit<Props, "visible">) {
  const language = useLanguage();
  const water = useWater();
  const [choice, setChoice] = useState<WeekChoice>(() => firstChoice(today));
  const [outcome, setOutcome] = useState<ExportOutcome | null>(null);
  const [sending, setSending] = useState(false);

  const text = diaryCsv({
    days: daysOfChoice(choice, today),
    mealsOn,
    waterMl: (day) => dayMl(water, day),
    weighIns: weighIns ?? appWeighIns().entries,
    labels: labels(),
    language,
  });
  const off = text === null || sending;

  async function send() {
    if (text === null || sending) {
      return;
    }
    setSending(true);
    setOutcome(null);
    const result = await share(text, diaryFileName(mondayOfChoice(choice, today)));
    setSending(false);
    setOutcome(result);
  }

  return (
    <View style={styles.send}>
      <Text style={styles.title} accessibilityRole="header">
        {t("Send to my dietitian")}
      </Text>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {CHOICES.map((one) => (
          <Tap
            key={one.choice}
            style={[styles.choice, one.choice === choice && styles.choiceOn]}
            onPress={() => {
              setChoice(one.choice);
              setOutcome(null);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: one.choice === choice }}
            testID={`diary-send-${one.choice}`}
          >
            <Text style={styles.choiceText}>{t(one.label)}</Text>
          </Tap>
        ))}
      </View>
      <Text style={styles.small}>
        {t(
          "A CSV file with your diary, water and weight, day by day. You choose who gets it: MuW never sees it.",
        )}
      </Text>
      {text === null && (
        <Text style={styles.empty} testID="diary-send-empty">
          {t("Nothing to send: your diary is empty for these days.")}
        </Text>
      )}
      {(outcome === "failed" || outcome === "noSheet") && (
        <Text style={styles.empty} testID="diary-send-failed">
          {t("Not available")}
        </Text>
      )}
      <View style={styles.buttons}>
        <Tap
          style={[gymStyles.button, off && styles.off]}
          onPress={() => void send()}
          disabled={off}
          accessibilityRole="button"
          accessibilityState={{ disabled: off }}
          testID="diary-send-send"
        >
          <Text style={gymStyles.buttonText}>{t("Send")}</Text>
        </Tap>
        <Tap
          style={gymStyles.button}
          onPress={onClose}
          accessibilityRole="button"
          testID="diary-send-done"
        >
          <Text style={gymStyles.buttonText}>{t("Done")}</Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  send: {
    gap: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  choices: {
    flexDirection: "row",
    gap: space.xs,
  },
  choice: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  // The week chosen: a stronger edge, as the span of «Shopping list».
  choiceOn: {
    borderWidth: 2,
    borderColor: color.text,
    backgroundColor: color.surfaceRaised,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  empty: {
    ...font.body,
    color: color.textMuted,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
  },
  off: {
    opacity: 0.4,
  },
});
