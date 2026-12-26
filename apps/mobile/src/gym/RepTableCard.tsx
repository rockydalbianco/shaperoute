import type { GymHistory } from "@shaperoute/shared-types";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { weightLabel } from "../body/bodyUnits";
import { t, tPlural } from "../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import type { Units } from "../units/units";
import { isBarbell } from "./barbellExercises";
import { gymStyles } from "./gymStyles";
import { type RepRow, repTable } from "./repTable";
import { WEIGHT_HELPS } from "./weightHelps";

/**
 * «For reps» in «History» (TASK-640, ADR-0392): what the estimated max means
 * at 1, 3, 5, 8, 10 and 12 reps, as tiles like the records'. Of the very
 * number written over the chart, so the two never disagree: none when the
 * last workout had only long sets (its number is no estimate), nor for a set
 * of the body, a timed one or a cardio block, nor on a machine whose weight
 * helps, where more reps ask for more of it. Numbers only, no advice.
 */
export function RepTableCard({
  history,
  units,
}: {
  history: GymHistory;
  units: Units;
}) {
  const latest = history.points.at(-1);
  if (
    history.measure !== "estimated_1rm_kg" ||
    latest === undefined ||
    !latest.estimated ||
    (history.exercise !== undefined && WEIGHT_HELPS.has(history.exercise))
  ) {
    return null;
  }
  const barbell = history.exercise !== undefined && isBarbell(history.exercise);
  const rows = repTable(latest.value, units, barbell);
  if (rows.length === 0) {
    return null;
  }
  return (
    <View style={styles.table} testID="rep-table">
      <Text style={styles.heading} accessibilityRole="header">
        {t("For reps")}
      </Text>
      <View style={styles.rows}>
        {rows.map((row) => (
          <RepTile key={row.reps} row={row} units={units} />
        ))}
      </View>
      <Text style={gymStyles.muted}>{t("Estimated from your sets. Not a test.")}</Text>
    </View>
  );
}

/** The weight for some reps; a touch writes its share of the max in its
 * place, another brings the weight back. Read aloud, both. */
function RepTile({ row, units }: { row: RepRow; units: Units }) {
  const [asShare, setAsShare] = useState(false);
  const reps = tPlural(row.reps, "{count} rep", "{count} reps");
  const weight = weightLabel(row.kg, units);
  const share = `${row.percent}%`;
  return (
    <Pressable
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
      onPress={() => setAsShare((was) => !was)}
      accessibilityRole="button"
      accessibilityLabel={`${reps}, ${weight}, ${share}`}
      testID={`rep-table-${row.reps}`}
    >
      <Text style={gymStyles.muted}>{reps}</Text>
      <Text style={styles.value}>{asShare ? share : weight}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  table: {
    gap: space.sm,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  rows: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  // Two beside each other, as the records under them: narrower, the longest
  // words («Wiederholungen») break in the middle.
  tile: {
    flexGrow: 1,
    flexBasis: 140,
    minHeight: MIN_TAP_SIZE,
    gap: space.xs,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    padding: space.md,
  },
  pressed: {
    opacity: 0.6,
  },
  value: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
});
