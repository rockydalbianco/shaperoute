import type { GymExercises, GymSet } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { gymLevelsOf } from "../api/gym";
import { weightLabel } from "../body/bodyUnits";
import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { durationLabel } from "../screens/FinishScreen";
import { GYM } from "../sports/gym";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { useUnits } from "../units/useUnits";
import { exerciseName } from "./catalog";
import { ExerciseFigure } from "./ExerciseFigure";
import { rowsOf, setLabel } from "./ExerciseList";
import { figureLabel } from "./figures";
import { levelValue } from "./levelValue";
import { moveOf } from "./moves";
import { MuscleMap } from "./MuscleMap";
import { workedBy } from "./NextWorkout";

/** How many exercises the summary shows before «+ N more». */
export const SUMMARY_EXERCISES = 5;

/** The height of the body with the muscles worked. */
const BODY_HEIGHT = 120;

/** The side of an exercise's figure, and of the square it sits in. */
const FIGURE = 40;
const FIGURE_BOX = 52;

/** The height of a page of a workout's post with photos: 4:5, so a
 * photo standing up shows whole (TASK-620). */
export function gymPageHeight(width: number): number {
  return Math.round(width * 1.25);
}

/** The kilograms moved: the weight of each set with a load by its reps
 * (as `liftedKg` of the end of a workout, on the sets the API gives). */
export function liftedOf(sets: readonly GymSet[]): number {
  return sets.reduce(
    (total, set) =>
      set.kind === "load" ? total + (set.load_kg ?? 0) * (set.reps ?? 0) : total,
    0,
  );
}

/** The best set of an exercise: the heaviest, then the most reps, the
 * longest, the furthest; the first of equals. Null with one set alone. */
export function bestSetIndex(sets: readonly GymSet[]): number | null {
  if (sets.length < 2) {
    return null;
  }
  const score = (set: GymSet) => [
    set.load_kg ?? 0,
    set.reps ?? 0,
    set.distance_m ?? 0,
    set.duration_s ?? 0,
  ];
  let best = 0;
  sets.forEach((set, i) => {
    const a = score(set);
    const b = score(sets[best] as GymSet);
    for (let k = 0; k < a.length; k += 1) {
      if ((a[k] as number) !== (b[k] as number)) {
        if ((a[k] as number) > (b[k] as number)) {
          best = i;
        }
        return;
      }
    }
  });
  return best;
}

type Props = {
  width: number;
  /** At least this tall: the page of a post with photos is 4:5. */
  minHeight: number;
  /** One page among photos: room at the top for the page counter. */
  paged?: boolean;
  durationS: number;
  /** The exercises of the post; null while they come, when its owner
   * hides them, for an example. */
  exercises: GymExercises | null;
  /** Its energy, «184 kcal»; null when it is not known. */
  kcal: string | null;
  /** Its average heart rate (TASK-385 G); null when it is not shown. */
  heartBpm: number | null;
  language: Language;
};

/**
 * A workout at the gym in the Feed (TASK-620, ADR-0474, the user's «stile
 * Apple, deve attirare l'attenzione», 2026-12-16): the muscles it worked
 * beside its time, energy, kilograms lifted and heart rate in large
 * coloured numbers,
 * the levels it reached first on the yellow, and each exercise with its
 * moving figure and its sets, the best one marked; five, then «+ N more».
 * It grows with its rows: a long name goes to a new line, never cut.
 * Without its exercises (hidden, an older post, an example) its numbers
 * alone. A screen reader hears the card's words, not these.
 */
export function GymFeedSummary({
  width,
  minHeight,
  paged = false,
  durationS,
  exercises,
  kcal,
  heartBpm,
  language,
}: Props) {
  const units = useUnits();
  const sets = exercises?.sets ?? [];
  const rows = rowsOf(sets, language);
  const shown = rows.slice(0, SUMMARY_EXERCISES);
  const more = rows.length - shown.length;
  const worked =
    sets.length === 0
      ? null
      : workedBy(
          rows.map((row) => ({
            exercise: row.sets[0]?.exercise,
            kind: row.sets[0]?.kind ?? "load",
            sets: 1,
          })),
        );
  const lifted = liftedOf(sets);
  const levels = gymLevelsOf(exercises?.new_levels);
  const numbers = [
    {
      key: "time",
      label: t("Time"),
      value: durationLabel(durationS * 1000),
      style: styles.time,
    },
    ...(kcal === null
      ? []
      : [{ key: "kcal", label: t("Energy"), value: kcal, style: styles.energy }]),
    ...(lifted > 0
      ? [
          {
            key: "lifted",
            label: t("Lifted"),
            value: weightLabel(lifted, units),
            style: styles.lifted,
          },
        ]
      : []),
    ...(heartBpm === null
      ? []
      : [
          {
            key: "heart",
            label: t("Avg heart rate"),
            value: `${heartBpm} bpm`,
            style: styles.heart,
          },
        ]),
  ];
  return (
    <View
      style={[styles.card, paged && styles.paged, { width, minHeight }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="gym-feed-summary"
    >
      <Text style={styles.kind}>{`${GYM.emoji} ${t(GYM.name)}`}</Text>
      <View style={styles.top}>
        {worked === null ? (
          <Text style={styles.emoji}>{GYM.emoji}</Text>
        ) : (
          <MuscleMap
            worked={worked}
            height={BODY_HEIGHT}
            language={language}
            labelled={false}
            testID="gym-feed-muscles"
          />
        )}
        <View style={styles.numbers}>
          {numbers.map((number) => (
            <View key={number.key} testID={`gym-feed-${number.key}`}>
              <Text style={styles.label}>{number.label}</Text>
              <Text style={[styles.value, number.style]}>{number.value}</Text>
            </View>
          ))}
        </View>
      </View>
      {levels.length > 0 && (
        <View style={styles.levels} testID="gym-feed-levels">
          {levels.map((level) => (
            <Text key={level.exercise} style={styles.level}>
              {t("New level: {figure} · {exercise} {value}", {
                figure: figureLabel(level.level),
                exercise: exerciseName({ exercise: level.exercise }, language),
                value: levelValue(level, units),
              })}
            </Text>
          ))}
        </View>
      )}
      {shown.map((row, i) => {
        const key = row.sets[0]?.exercise;
        const move = key === undefined ? null : moveOf(key);
        const best = bestSetIndex(row.sets);
        return (
          <View key={`${row.name}-${i}`} style={styles.row} testID="gym-feed-exercise">
            <View style={styles.figure}>
              {move === null ? (
                <Text style={styles.figureEmoji}>{GYM.emoji}</Text>
              ) : (
                <ExerciseFigure move={move} size={FIGURE} />
              )}
            </View>
            <View style={styles.rowText}>
              <Text style={styles.name}>{row.name}</Text>
              <View style={styles.sets}>
                {row.sets.map((set, n) => (
                  <Text
                    key={n}
                    style={[styles.set, n === best && styles.bestSet]}
                    testID={n === best ? "gym-feed-best-set" : undefined}
                  >
                    {setLabel(set, units)}
                  </Text>
                ))}
              </View>
            </View>
          </View>
        );
      })}
      {more > 0 && (
        <Text style={styles.more} testID="gym-feed-more">
          {more === 1 ? t("+ 1 more") : t("+ {n} more", { n: String(more) })}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    backgroundColor: color.surface,
  },
  // Under the counter of the pages (FeedPost's, 12 pt from the top).
  paged: {
    paddingTop: space.xxl + space.md,
  },
  kind: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: color.readiness.easy,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
  },
  emoji: {
    fontSize: fontSize.display,
  },
  numbers: {
    flex: 1,
    gap: space.sm,
  },
  label: {
    ...font.detail,
    color: color.textMuted,
  },
  value: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.semibold,
  },
  time: {
    color: color.readiness.easy,
  },
  energy: {
    color: color.energy,
  },
  lifted: {
    color: color.readiness.train,
  },
  heart: {
    color: color.readiness.heart,
  },
  levels: {
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.accent,
  },
  level: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: color.onAccent,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  figure: {
    width: FIGURE_BOX,
    height: FIGURE_BOX,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  figureEmoji: {
    fontSize: fontSize.heading,
  },
  rowText: {
    flex: 1,
    gap: space.xs,
  },
  name: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  sets: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  set: {
    ...font.detail,
    color: color.textMuted,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: "hidden",
    backgroundColor: color.surfaceRaised,
  },
  bestSet: {
    color: color.onAccent,
    backgroundColor: color.accent,
    fontWeight: fontWeight.semibold,
  },
  more: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: color.readiness.easy,
  },
});
