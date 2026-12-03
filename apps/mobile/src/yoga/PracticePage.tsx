import { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { ExercisePage } from "../stretch/ExercisePage";
import type { Exercise } from "../stretch/exercises";
import { rememberChoice, useChoices } from "../stretch/stretchChoices";
import { startCategorySession } from "../stretchSport/StretchSessionHost";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
  tracking,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import {
  asCategory,
  composePractice,
  firstMinutes,
  GROUP_TINT,
  practiceByKey,
} from "./practices";
import { BACK_PRACTICES, practiceName, sessionLine } from "./practiceText";
import { YOGA } from "./useYogaWeek";

type Props = {
  /** The practice opened, by its key. */
  practiceKey: string;
  onClose: () => void;
};

/**
 * A yoga practice's page (TASK-531 part B3, ADR-0426): how long, and under
 * it the session that length makes, pose by pose, with «Start». It is the
 * page of a stretching category (`stretch/CategoryPage.tsx`) without its
 * other choices: a practice has its level, and yoga is done on a mat. A
 * practice with one length shows no choice. «Start» keeps the length for
 * the next time and opens the stretching screen on that session, saved as
 * yoga. A row opens that pose's page.
 */
export function PracticePage({ practiceKey, onClose }: Props) {
  const practice = practiceByKey(practiceKey);
  const choices = useChoices();
  const [asked, setAsked] = useState<number | null>(null);
  // The pose whose page is open, with its time in this session.
  const [shown, setShown] = useState<Exercise | null>(null);
  if (practice === undefined) {
    return null;
  }
  const of = asCategory(practice);
  const minutes = asked ?? choices[practice.key]?.minutes ?? firstMinutes(practice);
  const routine = composePractice(practice, minutes);
  const tint = color.stretch[GROUP_TINT[practice.group]];
  const name = practiceName(practice.key) ?? "";
  const start = () => {
    rememberChoice(of, routine.choice);
    startCategorySession(
      practice.key,
      routine.choice.minutes,
      routine.exercises,
      YOGA,
    );
    onClose();
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.page} testID="yoga-practice-page">
        <View style={styles.bar}>
          <Tap
            style={styles.close}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("Close")}
            testID="yoga-practice-close"
          >
            <Text style={styles.closeText}>✕</Text>
          </Tap>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title} accessibilityRole="header">
            {name}
          </Text>
          {practice.minutes.length > 1 && (
            <>
              <Text style={styles.section}>{t("Length")}</Text>
              <View
                style={styles.choices}
                accessibilityRole="radiogroup"
                accessibilityLabel={t("Length")}
                testID="yoga-minutes"
              >
                {practice.minutes.map((length) => {
                  const chosen = length === routine.choice.minutes;
                  const text = t("{minutes} min", { minutes: length });
                  return (
                    <Tap
                      key={length}
                      style={[styles.choice, chosen && { borderColor: tint }]}
                      onPress={() => setAsked(length)}
                      accessibilityRole="radio"
                      accessibilityLabel={text}
                      accessibilityState={{ checked: chosen }}
                      testID={`yoga-minutes-${length}`}
                    >
                      <Text style={[styles.choiceText, chosen && { color: tint }]}>
                        {text}
                      </Text>
                    </Tap>
                  );
                })}
              </View>
            </>
          )}

          <View style={styles.summary} testID="yoga-summary">
            <Text style={styles.summaryText}>{sessionLine(practice, routine)}</Text>
          </View>
          {BACK_PRACTICES.includes(practice.key) && (
            <Text style={styles.care}>
              {t("This is not medical advice. If your back hurts, see a doctor.")}
            </Text>
          )}

          <View style={styles.list}>
            {routine.exercises.map((exercise, i) => (
              <Tap
                key={`${exercise.key}-${i}`}
                style={styles.row}
                onPress={() => setShown(exercise)}
                accessibilityRole="button"
                accessibilityLabel={`${i + 1}. ${t(exercise.name)}`}
                testID={`yoga-row-${i}`}
              >
                <View style={styles.rail}>
                  <View style={[styles.number, { borderColor: tint }]}>
                    <Text style={[styles.numberText, { color: tint }]}>{i + 1}</Text>
                  </View>
                  {i < routine.exercises.length - 1 && <View style={styles.line} />}
                </View>
                <View style={styles.rowWords}>
                  <Text style={styles.rowName}>{t(exercise.name)}</Text>
                  <Text style={styles.rowTime}>
                    {exercise.sides
                      ? t("{seconds} s each side", { seconds: exercise.seconds })
                      : t("{seconds} s", { seconds: exercise.seconds })}
                  </Text>
                </View>
              </Tap>
            ))}
          </View>
          <Text style={styles.stop}>{t("Stop if it hurts.")}</Text>
        </ScrollView>
        <View style={styles.foot}>
          <Tap
            style={styles.start}
            onPress={start}
            accessibilityRole="button"
            accessibilityLabel={`${t("Start")}, ${name}`}
            testID="yoga-practice-start"
          >
            <Text style={styles.startText}>{t("Start")}</Text>
          </Tap>
        </View>
        {shown !== null && (
          <ExercisePage exercise={shown} tint={tint} onClose={() => setShown(null)} />
        )}
      </View>
    </Modal>
  );
}

const NUMBER = 28;

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    paddingTop: space.xxl * 1.5,
    paddingHorizontal: space.lg,
    alignItems: "flex-end",
  },
  close: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  closeText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.xl,
  },
  title: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.title,
  },
  section: {
    color: color.textMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: tracking.label,
    textTransform: "uppercase",
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  choice: {
    flexGrow: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  summary: {
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  summaryText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  care: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  list: {
    marginTop: space.sm,
  },
  row: {
    flexDirection: "row",
    gap: space.md,
    minHeight: NUMBER + space.lg,
  },
  rail: {
    width: NUMBER,
    alignItems: "center",
  },
  number: {
    width: NUMBER,
    height: NUMBER,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 2,
    backgroundColor: color.background,
  },
  numberText: {
    fontSize: fontSize.detail,
    fontWeight: fontWeight.bold,
  },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: color.border,
  },
  rowWords: {
    flex: 1,
    gap: space.xs / 2,
    paddingBottom: space.md,
  },
  rowName: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  rowTime: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  stop: {
    color: color.textFaint,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  foot: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xxl,
    backgroundColor: color.background,
  },
  start: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  startText: {
    color: color.onAccent,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
});
