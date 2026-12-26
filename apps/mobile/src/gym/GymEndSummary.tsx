import type { GymSet } from "@shaperoute/shared-types";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { weightLabel } from "../body/bodyUnits";
import { t } from "../i18n";
import { appLanguage } from "../i18n/language";
import { color, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import type { Units } from "../units/units";
import { countsLabel, rowsOf, setLabel } from "./ExerciseList";
import { gymStyles } from "./gymStyles";
import { MuscleMap } from "./MuscleMap";
import { workedBy } from "./NextWorkout";
import { weightHelps } from "./weightHelps";
import type { LoggedSet } from "./workout";

/** The height of the small body of the summary. */
const BODY_HEIGHT = 96;

/** The kilograms moved: the weight of each set with a load by its reps; 0
 * without one. The help of a machine is not lifted. */
export function liftedKg(
  sets: readonly Pick<GymSet, "exercise" | "kind" | "load_kg" | "reps">[],
): number {
  return sets.reduce(
    (total, set) =>
      set.kind === "load" && !weightHelps(set.exercise)
        ? total + (set.load_kg ?? 0) * (set.reps ?? 0)
        : total,
    0,
  );
}

/**
 * What the workout was, over the form of its post (TASK-511 part B, the
 * user's «Riquadro in cima»): the small body with the muscles worked, the
 * exercises with their sets, each set to touch to correct it, and how many
 * sets and kilograms in all. With no set, «No sets logged». Under the
 * totals, how it went against the last workout of the same plan (TASK-664).
 */
export function GymEndSummary({
  sets,
  units,
  versus = null,
  onSet,
}: {
  sets: readonly LoggedSet[];
  units: Units;
  /** versusLast.ts: «vs last Push: +320 kg · 4 min faster»; null for none. */
  versus?: string | null;
  /** A set touched: to correct it or take it away. */
  onSet: (set: LoggedSet) => void;
}) {
  const language = appLanguage();
  if (sets.length === 0) {
    return (
      <View style={styles.card} testID="gym-end-summary">
        <Text style={gymStyles.muted} testID="gym-end-no-sets">
          {t("No sets logged")}
        </Text>
      </View>
    );
  }
  const rows = rowsOf(sets, language);
  const worked = workedBy(
    sets.map((set) => ({ exercise: set.exercise, kind: set.kind, sets: 1 })),
  );
  const kg = liftedKg(sets);
  const totals = [
    countsLabel(rows.length, sets.length),
    ...(kg > 0 ? [t("{load} lifted", { load: weightLabel(kg, units) })] : []),
  ].join(" · ");
  // rowsOf groups the workout's own sets: found again, with their numbers.
  const logged = (set: object) => sets.find((one) => one === set);
  return (
    <View style={styles.card} testID="gym-end-summary">
      <View style={styles.top}>
        {worked !== null && (
          <MuscleMap
            worked={worked}
            height={BODY_HEIGHT}
            language={language}
            testID="gym-end-muscles"
          />
        )}
        <View style={styles.words}>
          <Text style={[gymStyles.text, styles.totals]} testID="gym-end-totals">
            {totals}
          </Text>
          {versus !== null && (
            <Text style={gymStyles.muted} testID="gym-end-versus">
              {versus}
            </Text>
          )}
        </View>
      </View>
      {rows.map((row, i) => (
        <View key={`${row.name}-${i}`} style={styles.row}>
          <Text style={[gymStyles.text, styles.name]}>{row.name}</Text>
          <View style={styles.sets}>
            {row.sets.map((set) => {
              const own = logged(set);
              return own === undefined ? null : (
                <Pressable
                  key={own.n}
                  style={styles.set}
                  onPress={() => onSet(own)}
                  accessibilityRole="button"
                  testID={`gym-set-${own.n}`}
                >
                  <Text style={gymStyles.text}>{setLabel(own, units)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  totals: {
    fontWeight: fontWeight.semibold,
  },
  row: {
    gap: space.xs,
  },
  name: {
    fontWeight: fontWeight.semibold,
  },
  sets: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  set: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
});
