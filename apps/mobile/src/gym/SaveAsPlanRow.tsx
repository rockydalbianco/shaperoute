import { type GymSet, MAX_GYM_PLANS } from "@shaperoute/shared-types";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { t } from "../i18n";
import { color, space } from "../theme/tokens";
import { MAX_NAME } from "./ExercisePicker";
import { gymStyles } from "./gymStyles";
import { WEEK_DAYS } from "./planLimits";
import { isoDay, keepPlanFirst, plansOf } from "./plans";
import { planNameOf, workoutToPlan } from "./workoutToPlan";

/**
 * «Save as plan» at the end of a free workout (TASK-638, the user's D2–D5
 * of 2026-12-22): over «Discard / Save», a row; a touch opens «Plan name»,
 * written in as «Workout 22 Dec», and «Save plan» keeps the plan at once,
 * whatever is done with the workout after; it is in «My plans», sent with
 * the plans' next sync. Then the row says «Added to your plans». With 20
 * plans already, the touch says so, as from the Feed.
 * Its days (the user's choice of 2026-12-23): Mon–Sun under the name, the
 * day the workout began on already chosen (after midnight too); with no
 * day, no «Save plan», since a plan with no day never comes as «Today».
 * Kept first in «My plans», so on its days it is the one «Today» shows.
 */
export function SaveAsPlanRow({
  owner,
  sets,
  startedMs,
}: {
  owner: number;
  sets: readonly GymSet[];
  startedMs: number;
}) {
  const [step, setStep] = useState<"row" | "name" | "added">("row");
  const [name, setName] = useState(() => planNameOf(startedMs).slice(0, MAX_NAME));
  const [days, setDays] = useState<number[]>(() => [isoDay(new Date(startedMs))]);
  const items = workoutToPlan(sets);
  if (items.length === 0) {
    return null;
  }

  if (step === "added") {
    return (
      <Text
        style={gymStyles.muted}
        accessibilityRole="alert"
        testID="save-as-plan-added"
      >
        {t("Added to your plans")}
      </Text>
    );
  }

  if (step === "name") {
    const trimmed = name.trim();
    const ready = trimmed !== "" && days.length > 0;
    return (
      <View style={styles.name} testID="save-as-plan-name">
        <TextInput
          style={gymStyles.input}
          value={name}
          onChangeText={setName}
          maxLength={MAX_NAME}
          placeholder={t("Plan name")}
          placeholderTextColor={color.textFaint}
          accessibilityLabel={t("Plan name")}
          testID="save-as-plan-input"
        />
        <Text style={gymStyles.muted}>{t("Days")}</Text>
        <View style={styles.days}>
          {WEEK_DAYS.map((day, i) => {
            const number = i + 1;
            const on = days.includes(number);
            return (
              <Pressable
                key={day}
                style={[gymStyles.chip, on && gymStyles.chipOn]}
                onPress={() =>
                  setDays((was) =>
                    on
                      ? was.filter((one) => one !== number)
                      : [...was, number].sort((a, b) => a - b),
                  )
                }
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={t(day)}
                testID={`save-as-plan-day-${number}`}
              >
                <Text style={[gymStyles.chipText, on && gymStyles.chipTextOn]}>
                  {t(day)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          style={[gymStyles.button, !ready && gymStyles.disabled]}
          disabled={!ready}
          onPress={() => {
            keepPlanFirst(owner, { name: trimmed, days, items });
            setStep("added");
          }}
          accessibilityRole="button"
          testID="save-as-plan-save"
        >
          <Text style={gymStyles.buttonText}>{t("Save plan")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable
      style={gymStyles.button}
      onPress={() => {
        if (plansOf(owner).length >= MAX_GYM_PLANS) {
          Alert.alert(t("You already have 20 plans: delete one to add this."));
          return;
        }
        setStep("name");
      }}
      accessibilityRole="button"
      testID="save-as-plan"
    >
      <Text style={gymStyles.buttonText}>{t("Save as plan")}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  name: {
    gap: space.sm,
  },
  // Seven days in a row, onto a second one with large text.
  days: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
});
