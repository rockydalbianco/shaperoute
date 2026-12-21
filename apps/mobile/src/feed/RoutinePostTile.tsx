import type { StretchRoutinePosted } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../gym/gymStyles";
import { t, tPlural } from "../i18n";
import { PoseFigure } from "../stretch/CategoryTile";
import { routineExercises, routineMinutes } from "../stretch/routineItems";
import { color, font, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";

/** How many figures the tile shows: the first exercises. */
export const TILE_FIGURES = 5;
const FIGURE = 44;

/** «10 min · 8 exercises», counting only the exercises this version
 * knows: those it can do. */
export function routineLine(routine: StretchRoutinePosted): string {
  const { exercises } = routineExercises(routine.items);
  return `${t("{minutes} min", { minutes: exercises.length === 0 ? 0 : routineMinutes(exercises) })} · ${tPlural(exercises.length, "{count} exercise", "{count} exercises")}`;
}

type Props = {
  routine: StretchRoutinePosted;
  /** The author's line; null or absent: none. */
  description?: string | null;
  width: number;
  /** Opens the routine whole; without it the tile is not a button. */
  onOpen?: () => void;
};

/**
 * A stretching routine posted, in the Feed (TASK-466 part EB, ADR-0378,
 * the user's «Sì, così» of 2026-11-26): «Stretching routine», its name,
 * «10 min · 8 exercises» and the figures of its first exercises; the
 * author's line, optional, above. Tapped, the routine opens whole
 * (RoutinePostDetail). Also shown before «Post», without the tap.
 */
export function RoutinePostTile({ routine, description = null, width, onOpen }: Props) {
  const { exercises } = routineExercises(routine.items);
  const label = [t("Stretching routine"), routine.name, routineLine(routine)].join(
    ". ",
  );
  const body = (
    <>
      <Text style={styles.kind}>{t("Stretching routine").toUpperCase()}</Text>
      <Text style={styles.title} numberOfLines={2}>
        {routine.name}
      </Text>
      <Text style={gymStyles.muted}>{routineLine(routine)}</Text>
      <View
        style={styles.figures}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {exercises.slice(0, TILE_FIGURES).map((exercise, i) => (
          <View key={i} style={styles.figure} testID="routine-tile-figure">
            <PoseFigure exercise={exercise} height={FIGURE} />
          </View>
        ))}
      </View>
    </>
  );
  return (
    <View style={[styles.tile, { width }]} testID="routine-tile">
      {description !== null && description.trim() !== "" && (
        <Text style={gymStyles.text} testID="routine-tile-line">
          {description}
        </Text>
      )}
      {onOpen === undefined ? (
        <View style={styles.card} accessible accessibilityLabel={label}>
          {body}
        </View>
      ) : (
        <Tap
          style={styles.card}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={label}
          testID="routine-tile-open"
        >
          {body}
        </Tap>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    gap: space.sm,
  },
  card: {
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.card,
    backgroundColor: color.surfaceRaised,
  },
  kind: {
    ...font.label,
    color: color.textMuted,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  figures: {
    flexDirection: "row",
    gap: space.md,
    marginTop: space.sm,
  },
  figure: {
    width: FIGURE,
    height: FIGURE,
    alignItems: "center",
    justifyContent: "center",
  },
});
