import { StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { BodyFigure } from "../figure/BodyFigure";
import { t } from "../i18n";
import { color, font, fontWeight, space } from "../theme/tokens";
import { PillButton } from "../ui/PillButton";
import { MOTIONS } from "./motions";
import type { SessionStep } from "./sessions";
import { classicName, exerciseName, POSITION_NAMES, SCREEN, TOOL_NAMES } from "./texts";

/** How much of the phone's height the figure takes, before an exercise. */
const FIGURE_SHARE = 0.34;
const FIGURE_MAX = 320;

/**
 * Before each exercise (TASK-676 part D1, the sketch the user approved):
 * the figure already shows it, and what one needs, how one lies and how many
 * repetitions are said. It goes only at the touch of «Start when ready»:
 * one may still be moving the springs or looking for the ring.
 */
export function SessionPrepare({
  step,
  onStart,
  onSkip,
}: {
  step: SessionStep;
  onStart: () => void;
  onSkip: () => void;
}) {
  const { height } = useWindowDimensions();
  const { exercise, reps } = step;
  const classic = classicName(exercise.key);
  const count = t(SCREEN.slowReps, { count: reps });
  const rows = [
    { label: t(SCREEN.need), value: t(TOOL_NAMES[exercise.tool]) },
    { label: t("Position"), value: t(POSITION_NAMES[exercise.position]) },
    {
      label: t(SCREEN.howMany),
      value: exercise.sides === 2 ? `${count}, ${t("each side")}` : count,
    },
  ];
  const motion = MOTIONS[exercise.key];
  return (
    <>
      {motion !== undefined && (
        <BodyFigure
          pose={motion}
          height={Math.min(FIGURE_MAX, height * FIGURE_SHARE)}
          breathing
          testID="pilates-figure"
        />
      )}
      <View>
        <Text style={styles.name} accessibilityRole="header">
          {exerciseName(exercise.key)}
        </Text>
        {classic !== null && <Text style={styles.classic}>{classic}</Text>}
      </View>
      <View>
        {rows.map(({ label, value }) => (
          <View
            key={label}
            style={styles.row}
            accessible
            accessibilityLabel={`${label}: ${value}`}
          >
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.follow}>{t(SCREEN.follow)}</Text>
      <View style={styles.buttons}>
        <PillButton kind="primary" label={t(SCREEN.start)} onPress={onStart} />
        <PillButton kind="neutral" label={t(SCREEN.skip)} onPress={onSkip} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  name: {
    ...font.title,
    color: color.text,
    textAlign: "center",
  },
  classic: {
    ...font.small,
    color: color.textMuted,
    textAlign: "center",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border,
  },
  label: {
    ...font.body,
    color: color.textMuted,
  },
  value: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
    flexShrink: 1,
    textAlign: "right",
  },
  follow: {
    ...font.small,
    color: color.textMuted,
    textAlign: "center",
  },
  buttons: {
    gap: space.sm,
  },
});
