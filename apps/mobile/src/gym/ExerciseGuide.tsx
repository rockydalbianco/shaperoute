import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { Tap } from "../ui/Tap";
import { useUnits } from "../units/useUnits";
import type { GymExercise } from "./catalog";
import { ExerciseFigure } from "./ExerciseFigure";
import { ExerciseHistory } from "./ExerciseHistoryPage";
import { FigureZoom } from "./FigureZoom";
import { groupName } from "./groups";
import { GuideHistoryLine } from "./GuideHistoryLine";
import { FIGURE_ZOOM_ON, GUIDE_TIPS_ON } from "./guideFlags";
import { guideOf } from "./guides";
import { gymStyles } from "./gymStyles";
import { moveOf } from "./moves";
import { MuscleCaption, MuscleMap } from "./MuscleMap";
import { musclesOf } from "./muscles";
import { tipsOf } from "./tips";
import { useExerciseHistory } from "./useExerciseHistory";

/** The side of the big figure of the guide. */
export const GUIDE_FIGURE_SIZE = 200;
/** The height of the bodies beside it, with the muscles worked (TASK-465). */
export const GUIDE_BODY_HEIGHT = 132;

/**
 * How to do an exercise (TASK-411 part E, ADR-0341): the figure big, beside
 * it the body with the muscles it works (TASK-465), its three steps and
 * what to watch out for; «Add to workout» when it is opened
 * from «+ Exercise». In place of what was on the screen, not over it: the
 * picker and the workout are already in a sheet. Under «Watch out», the
 * exercise's best and «History» (TASK-483 B, the user's «Sì, anche
 * fuori»), the history opening in place of the guide. With its switch on
 * (`guideFlags`), a touch on the figure opens it over the whole screen
 * (TASK-636 part A); the small one waits still under it. With the other
 * switch on, «Tips» and «Make it easier» come under «Watch out» (TASK-636
 * part B), for an exercise that has them.
 */
export function ExerciseGuide({
  exercise,
  language,
  onBack,
  onAdd,
}: {
  exercise: GymExercise;
  language: Language;
  onBack: () => void;
  onAdd?: () => void;
}) {
  const guide = guideOf(exercise.key, language);
  const move = moveOf(exercise.key);
  const worked = musclesOf(exercise.key);
  const tips = GUIDE_TIPS_ON ? tipsOf(exercise.key, language) : null;
  const units = useUnits();
  const history = useExerciseHistory({ exercise: exercise.key, kind: exercise.kind });
  const [historyOpen, setHistoryOpen] = useState(false);
  // The figure over the whole screen (TASK-636 part A).
  const [zoomOpen, setZoomOpen] = useState(false);
  const [openedMs] = useState(() => Date.now());
  // The chip stands out of the glass (TASK-469 A7c).
  if (historyOpen) {
    return (
      <ExerciseHistory
        title={exercise.names[language]}
        state={history}
        units={units}
        nowMs={openedMs}
        onBack={() => setHistoryOpen(false)}
      />
    );
  }
  return (
    <View style={styles.guide} testID={`guide-${exercise.key}`}>
      <View style={styles.top}>
        <BackButton onPress={onBack} testID="guide-back" />
        <View style={styles.titles}>
          <Text style={gymStyles.title} accessibilityRole="header">
            {exercise.names[language]}
          </Text>
          <Text style={gymStyles.muted}>{groupName(exercise.group, language)}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {move !== null && (
          <View style={styles.stage}>
            <View style={styles.pictures}>
              {FIGURE_ZOOM_ON ? (
                <Tap
                  onPress={() => setZoomOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t("Enlarge")}
                  testID="guide-figure-enlarge"
                >
                  <ExerciseFigure
                    move={move}
                    size={GUIDE_FIGURE_SIZE}
                    still={zoomOpen}
                    testID="guide-figure"
                  />
                </Tap>
              ) : (
                <ExerciseFigure
                  move={move}
                  size={GUIDE_FIGURE_SIZE}
                  testID="guide-figure"
                />
              )}
              {worked !== null && (
                <MuscleMap
                  worked={worked}
                  height={GUIDE_BODY_HEIGHT}
                  language={language}
                  detail
                  labelled={false}
                  testID="guide-muscles"
                />
              )}
            </View>
            {worked !== null && (
              <MuscleCaption
                worked={worked}
                language={language}
                testID="guide-muscle-names"
              />
            )}
          </View>
        )}
        {guide !== null && (
          <>
            <Text style={styles.heading} accessibilityRole="header">
              {t("How to do it")}
            </Text>
            {guide.slice(0, 3).map((step, index) => (
              <View key={index} style={styles.step}>
                <View style={styles.number}>
                  <Text style={styles.numberText} importantForAccessibility="no">
                    {index + 1}
                  </Text>
                </View>
                <Text style={[gymStyles.text, styles.stepText]}>{step}</Text>
              </View>
            ))}
            <View style={styles.watch} accessible testID="guide-watch-out">
              <Text style={styles.watchTitle}>{`⚠︎ ${t("Watch out")}`}</Text>
              <Text style={gymStyles.text}>{guide[3]}</Text>
            </View>
          </>
        )}
        {tips !== null && (
          <>
            <View style={styles.section} testID="guide-tips">
              <Text style={styles.heading} accessibilityRole="header">
                {t("Tips")}
              </Text>
              {tips.slice(0, 2).map((tip, index) => (
                <View key={index} style={styles.tip}>
                  <Text style={styles.bullet} importantForAccessibility="no">
                    •
                  </Text>
                  <Text style={[gymStyles.text, styles.tipText]}>{tip}</Text>
                </View>
              ))}
            </View>
            <View style={styles.section} testID="guide-easier">
              <Text style={styles.heading} accessibilityRole="header">
                {t("Make it easier")}
              </Text>
              <Text style={gymStyles.text}>{tips[2]}</Text>
            </View>
          </>
        )}
        <GuideHistoryLine
          state={history}
          units={units}
          onHistory={() => setHistoryOpen(true)}
        />
        {onAdd !== undefined && (
          <Pressable
            style={[gymStyles.button, gymStyles.primary]}
            onPress={onAdd}
            accessibilityRole="button"
            testID="guide-add"
          >
            <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
              {t("Add to workout")}
            </Text>
          </Pressable>
        )}
      </ScrollView>
      {zoomOpen && move !== null && (
        <FigureZoom
          move={move}
          title={exercise.names[language]}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </View>
  );
}

const NUMBER_SIZE = 28;

const styles = StyleSheet.create({
  guide: {
    flex: 1,
    gap: space.sm,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  titles: {
    flex: 1,
  },
  body: {
    gap: space.md,
    paddingBottom: space.xxl,
  },
  stage: {
    alignItems: "center",
    gap: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    paddingVertical: space.md,
  },
  // The bodies beside the figure; under it on a narrow screen.
  pictures: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  step: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.sm,
  },
  number: {
    width: NUMBER_SIZE,
    height: NUMBER_SIZE,
    borderRadius: NUMBER_SIZE / 2,
    borderWidth: 1,
    borderColor: color.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  stepText: {
    flex: 1,
    paddingTop: space.xs,
  },
  section: {
    gap: space.sm,
  },
  tip: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.sm,
  },
  bullet: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  tipText: {
    flex: 1,
  },
  watch: {
    gap: space.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.warning,
    padding: space.md,
  },
  watchTitle: {
    color: color.warning,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
