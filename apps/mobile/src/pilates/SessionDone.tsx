import { StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { BodyFigure } from "../figure/BodyFigure";
import { t } from "../i18n";
import { color, font, radius, space } from "../theme/tokens";
import { PillButton } from "../ui/PillButton";
import { StatBlock } from "../ui/StatBlock";
import { clockText } from "../units/duration";
import { exerciseByKey } from "./exercises";
import { MOTIONS } from "./motions";
import type { PilatesSession } from "./sessions";
import { SCREEN, sessionName, TOOL_NAMES } from "./texts";

const FIGURE_SHARE = 0.3;
const FIGURE_MAX = 280;

/** «Core · Mat»: the session and what it was done with, each said once. */
export function sessionLine(session: PilatesSession): string {
  const tools = session.exercises.flatMap((key) => {
    const tool = exerciseByKey(key)?.tool;
    return tool === undefined ? [] : [t(TOOL_NAMES[tool])];
  });
  return [...new Set([sessionName(session.key) ?? "", ...tools])].join(" · ");
}

/**
 * The end of a session (TASK-676 part D1, the sketch the user approved): how
 * long it was, the exercises done to their last repetition, all the
 * repetitions, and whether to keep it. No heart rate: a session MuW guides
 * has none. The figure stands still.
 */
export function SessionDone({
  session,
  figureKey,
  seconds,
  exercises,
  reps,
  onSave,
  onDiscard,
}: {
  session: PilatesSession;
  /** The exercise the figure shows. */
  figureKey: string;
  seconds: number;
  exercises: number;
  reps: number;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const { height } = useWindowDimensions();
  const motion = MOTIONS[figureKey];
  const tiles = [
    { label: t("Time"), value: clockText(seconds, { rounding: "floor" }) },
    { label: t("Exercises"), value: String(exercises) },
    { label: t("Reps"), value: String(reps) },
  ];
  return (
    <>
      {motion !== undefined && (
        <BodyFigure
          pose={motion}
          height={Math.min(FIGURE_MAX, height * FIGURE_SHARE)}
          still
          testID="pilates-figure"
        />
      )}
      <View>
        <Text style={styles.title} accessibilityRole="header">
          {t(SCREEN.done)}
        </Text>
        <Text style={styles.line}>{sessionLine(session)}</Text>
      </View>
      <View style={styles.tiles}>
        {tiles.map(({ label, value }) => (
          <View key={label} style={styles.tile}>
            <StatBlock label={label} value={value} size="large" />
          </View>
        ))}
      </View>
      <View style={styles.buttons}>
        <PillButton kind="primary" label={t("Save")} onPress={onSave} />
        <PillButton kind="danger" label={t("Discard")} onPress={onDiscard} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  title: {
    ...font.title,
    color: color.text,
    textAlign: "center",
  },
  line: {
    ...font.body,
    color: color.textMuted,
    textAlign: "center",
  },
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  tile: {
    flexGrow: 1,
    flexBasis: "40%",
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  buttons: {
    gap: space.sm,
  },
});
