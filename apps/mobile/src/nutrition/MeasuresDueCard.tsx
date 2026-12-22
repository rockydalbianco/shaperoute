import { useState, useSyncExternalStore } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import {
  measuresNotNow,
  measureMonthSwitchedOn,
  useMeasureMonth,
} from "../body/measureReminder";
import { lastMeasureDay, measuresDue } from "../body/measuresDue";
import {
  measuresFormAsked,
  measuresFormShown,
  subscribeMeasuresForm,
} from "../body/measuresDoor";
import { useMeasurements } from "../body/useMeasurements";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { color, font, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { NutritionSheet } from "./AddFoodSheet";
import { type LocalDay, localDayOf } from "./localDay";
import { AddMeasurementsForm } from "./MeasurementsForm";
import { shortDay } from "./weightText";

type Props = {
  /** The card is shown: on the diary's today. The sheet of the form is
   * there either way, for the notification touched. */
  shown: boolean;
  /** The moment; a test gives its own. The day is the phone's real one, not
   * the diary's, which may be left on yesterday. */
  now?: Date;
};

/**
 * «Time for your measurements» (TASK-674 part A, the user's choice 4): in
 * the diary beside «Time to weigh in», from the 1st of the month until the
 * month's measurements are written, only to who wrote one already
 * (`measuresDue`), for the phone's real day. «Not now» takes it away for a
 * week, for this account; «Add measurements»
 * opens the five boxes of TASK-624 in a sheet of their own, as does the
 * monthly notification touched. Nothing while the part is off.
 */
export function MeasuresDueCard({ shown, now }: Props) {
  const measurements = useMeasurements();
  const setting = useMeasureMonth();
  const asked = useSyncExternalStore(subscribeMeasuresForm, measuresFormAsked);
  const [chosen, setChosen] = useState(false);

  if (!measureMonthSwitchedOn()) {
    return null;
  }
  // Open when touched here, or asked by the notification until it closes.
  const open = chosen || asked;
  const close = () => {
    setChosen(false);
    measuresFormShown();
  };
  const today: LocalDay = localDayOf(now ?? new Date());
  const last = lastMeasureDay(measurements);
  const due = shown && measuresDue(measurements, setting, today);

  return (
    <>
      {due && last !== null && (
        <View style={styles.card} testID="measures-due-card">
          <Text style={styles.title} accessibilityRole="header">
            {t("Time for your measurements")}
          </Text>
          <Text style={styles.muted}>
            {t("Last time: {date}", { date: shortDay(last, today) })}
          </Text>
          <View style={gymStyles.row}>
            <Tap
              style={gymStyles.button}
              onPress={() => measuresNotNow(today)}
              accessibilityRole="button"
              testID="measures-due-not-now"
            >
              <Text style={gymStyles.buttonText}>{t("Not now")}</Text>
            </Tap>
            <Tap
              style={gymStyles.button}
              onPress={() => setChosen(true)}
              accessibilityRole="button"
              testID="measures-due-add"
            >
              <Text style={gymStyles.buttonText}>{t("Add measurements")}</Text>
            </Tap>
          </View>
        </View>
      )}
      <NutritionSheet visible={open} onClose={close} testID="measures-due-sheet">
        {open && (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <AddMeasurementsForm today={today} onDone={close} />
          </ScrollView>
        )}
      </NutritionSheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
});
