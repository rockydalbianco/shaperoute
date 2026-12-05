import { useState } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { RoutinePostFlow } from "../feed/RoutinePostFlow";

import { t } from "../i18n";
import { startCategorySession } from "../stretchSport/StretchSessionHost";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { CloseButton } from "../ui/CloseButton";
import { SectionHeader } from "../ui/SectionHeader";
import { Tap } from "../ui/Tap";
import { PoseFigure } from "./CategoryTile";
import { SafeTop, StretchModal } from "./ExercisePage";
import { hasRoomFor, type KeptRoutine, useMyRoutines } from "./routineStore";
import { RoutineEditor } from "./RoutineEditor";
import { routineExercises, routineMinutes } from "./routineItems";

/** The routine a session of one's own is saved under: not a category of
 * «Body» and the rest, so no category name is ever asked of it. */
export const MY_ROUTINE_KEY = "myRoutine";

const FIGURE = 40;

type Props = {
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
};

/**
 * «My routines» on the stretching home (TASK-466 part E, ADR-0378), for
 * whoever is signed in: the routines made, each with the figure of its
 * first exercise, its length and how many exercises. A touch starts it on
 * the stretching screen, saved as a stretching session like the others;
 * «Edit» opens it in the editor; «Post» puts it in the Feed (TASK-466 part
 * EB2: a line, who sees it, «Post»); «New routine» makes one, unless there
 * are 20 already. Signed out, nothing: the routines are an account's.
 */
export function MyRoutines({ fetchFn }: Props) {
  const { owner, routines, keep, drop } = useMyRoutines(fetchFn);
  // The routine open in the editor: «new» for one not made yet.
  const [editing, setEditing] = useState<KeptRoutine | "new" | null>(null);
  const [full, setFull] = useState(false);
  // The routine being posted in the Feed.
  const [posting, setPosting] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  if (owner === null) {
    return null;
  }

  const start = (routine: KeptRoutine) => {
    const { exercises } = routineExercises(routine.items);
    if (exercises.length > 0) {
      startCategorySession(MY_ROUTINE_KEY, routineMinutes(exercises), exercises);
    }
  };
  const make = () => {
    if (hasRoomFor(owner)) {
      setFull(false);
      setEditing("new");
    } else {
      setFull(true);
    }
  };

  return (
    <View style={styles.part} testID="my-routines">
      <SectionHeader title={t("My routines").toUpperCase()} />
      {routines.map((routine) => {
        const { exercises, unknown } = routineExercises(routine.items);
        const first = exercises[0];
        return (
          <View key={routine.key} style={styles.row}>
            <Tap
              style={styles.open}
              disabled={exercises.length === 0}
              onPress={() => start(routine)}
              accessibilityRole="button"
              accessibilityLabel={`${t("Start")}, ${routine.name}`}
              testID={`my-routine-${routine.key}`}
            >
              <View style={styles.figure}>
                {first !== undefined && <PoseFigure exercise={first} height={FIGURE} />}
              </View>
              <View style={styles.words}>
                <Text style={styles.name} numberOfLines={1}>
                  {routine.name}
                </Text>
                <Text style={styles.detail}>
                  {t("{minutes} min · {count} exercises", {
                    minutes: exercises.length === 0 ? 0 : routineMinutes(exercises),
                    count: exercises.length,
                  })}
                </Text>
                {unknown > 0 && (
                  <Text style={styles.detail}>
                    {t("Some exercises are from a newer MuW: update the app.")}
                  </Text>
                )}
              </View>
            </Tap>
            <Tap
              style={styles.edit}
              onPress={() => setEditing(routine)}
              accessibilityRole="button"
              accessibilityLabel={`${t("Edit")}, ${routine.name}`}
              testID={`my-routine-edit-${routine.key}`}
            >
              <Text style={styles.editText}>{t("Edit")}</Text>
            </Tap>
            {exercises.length > 0 && (
              <Tap
                style={styles.edit}
                onPress={() => setPosting(routine.key)}
                accessibilityRole="button"
                accessibilityLabel={`${t("Post")}, ${routine.name}`}
                testID={`my-routine-post-${routine.key}`}
              >
                <Text style={styles.editText}>{t("Post")}</Text>
              </Tap>
            )}
          </View>
        );
      })}
      <Tap
        style={styles.add}
        onPress={make}
        accessibilityRole="button"
        testID="my-routines-new"
      >
        <Text style={styles.addText}>+ {t("New routine")}</Text>
      </Tap>
      {full && (
        <Text style={styles.detail} testID="my-routines-full">
          {t("You already have 20 routines: delete one to add this.")}
        </Text>
      )}
      {posting !== null && (
        <StretchModal onClose={() => setPosting(null)}>
          <View style={styles.page} testID="my-routine-posting">
            <SafeTop style={styles.bar}>
              <CloseButton
                onPress={() => setPosting(null)}
                testID="my-routine-posting-close"
              />
            </SafeTop>
            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              <RoutinePostFlow
                chosenKey={posting}
                onDone={() => setPosting(null)}
                fetchFn={fetchFn}
                width={width - 2 * space.lg}
              />
            </ScrollView>
          </View>
        </StretchModal>
      )}
      {editing !== null && (
        <RoutineEditor
          routine={editing === "new" ? null : editing}
          onSave={(routine) =>
            keep(editing === "new" ? null : editing.key, routine) === "full"
              ? "full"
              : "kept"
          }
          onDelete={editing === "new" ? undefined : () => drop(editing.key)}
          onClose={() => setEditing(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    paddingHorizontal: space.lg,
    alignItems: "flex-end",
  },
  content: {
    paddingHorizontal: space.lg,
    paddingBottom: space.xl,
  },
  part: {
    gap: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingRight: space.sm,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  open: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE,
    padding: space.sm,
  },
  figure: {
    width: FIGURE,
    alignItems: "center",
  },
  words: {
    flex: 1,
    gap: space.xs / 2,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  detail: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  edit: {
    minHeight: MIN_TAP_SIZE,
    minWidth: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
  },
  editText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  add: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  addText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
