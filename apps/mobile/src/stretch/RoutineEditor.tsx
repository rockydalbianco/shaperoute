import {
  STRETCH_ROUTINE_ITEMS_MAX,
  STRETCH_ROUTINE_NAME_MAX,
  type StretchRoutineItem,
  type StretchRoutinePosted,
  type StretchRoutineSeconds,
} from "@shaperoute/shared-types";
import { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { t } from "../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { CloseButton } from "../ui/CloseButton";
import { SectionHeader } from "../ui/SectionHeader";
import { Tap } from "../ui/Tap";
import { exerciseByKey } from "./allExercises";
import { categoryName } from "./categoryText";
import { PoseFigure } from "./CategoryTile";
import { SafeTop, StretchModal } from "./ExercisePage";
import {
  defaultSeconds,
  exerciseAreas,
  ROUTINE_SECONDS,
  routineExercises,
  routineMinutes,
} from "./routineItems";

type Props = {
  /** The routine changed; none for a new one. */
  routine: StretchRoutinePosted | null;
  /** Keeps it: «full» for a new one past the 20, and the page stays. */
  onSave: (routine: StretchRoutinePosted) => "full" | "kept";
  /** Only for a routine already kept. */
  onDelete?: () => void;
  onClose: () => void;
};

/** The figure's height in a row and in the list to choose from. */
const ROW_FIGURE = 44;
const PICK_FIGURE = 56;

/**
 * A routine of one's own made or changed (TASK-466 part E, ADR-0378): its
 * name, the exercises in the order chosen, each with its seconds (20, 30,
 * 45 or 60, per side for one with two sides), moved up and down or taken
 * out, and the whole length on top. «Add exercises» opens the stretching
 * exercises by area of the body, with their figure (`exerciseAreas`): a
 * touch adds one at the end. At most 20 exercises; a name left empty is
 * «My routine». An exercise a newer app added, which this one does not
 * know, is not shown but stays in the routine, at the end.
 */
export function RoutineEditor({ routine, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(routine?.name ?? "");
  const known = (item: StretchRoutineItem) =>
    exerciseByKey(item.exercise) !== undefined;
  const [items, setItems] = useState<StretchRoutineItem[]>(
    () => routine?.items.filter(known) ?? [],
  );
  // Kept as they are, after the others: this version cannot show them.
  const [unknown] = useState(() => routine?.items.filter((item) => !known(item)) ?? []);
  const [picking, setPicking] = useState(false);
  const [full, setFull] = useState(false);

  const { exercises } = useMemo(() => routineExercises(items), [items]);
  const room = STRETCH_ROUTINE_ITEMS_MAX - unknown.length - items.length;
  const tint = color.stretch.body;

  const move = (index: number, by: -1 | 1) => {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setItems(next);
  };
  const hold = (index: number, seconds: StretchRoutineSeconds) =>
    setItems(items.map((item, i) => (i === index ? { ...item, seconds } : item)));
  const add = (key: string) => {
    const exercise = exerciseByKey(key);
    if (exercise !== undefined && room > 0) {
      setItems([...items, { exercise: key, seconds: defaultSeconds(exercise) }]);
    }
  };
  const save = () => {
    const outcome = onSave({
      name: name.trim() === "" ? t("My routine") : name.trim(),
      items: [...items, ...unknown],
    });
    if (outcome === "full") {
      setFull(true);
    } else {
      onClose();
    }
  };
  const remove = () => {
    Alert.alert(t("Delete routine"), routine?.name, [
      { text: t("Cancel"), style: "cancel" },
      {
        text: t("Delete"),
        style: "destructive",
        onPress: () => {
          onDelete?.();
          onClose();
        },
      },
    ]);
  };

  return (
    <StretchModal onClose={onClose}>
      <View style={styles.page} testID="routine-editor">
        <SafeTop style={styles.bar}>
          <CloseButton onPress={onClose} testID="routine-editor-close" />
        </SafeTop>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title} accessibilityRole="header">
            {routine === null ? t("New routine") : t("Edit routine")}
          </Text>
          <Text style={styles.label}>{t("Name")}</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder={t("My routine")}
            placeholderTextColor={color.textFaint}
            maxLength={STRETCH_ROUTINE_NAME_MAX}
            accessibilityLabel={t("Name")}
            testID="routine-name"
          />
          <Text style={styles.total} testID="routine-total">
            {t("{minutes} min · {count} exercises", {
              minutes: exercises.length === 0 ? 0 : routineMinutes(exercises),
              count: exercises.length,
            })}
          </Text>
          {unknown.length > 0 && (
            <Text style={styles.note}>
              {t("Some exercises are from a newer MuW: update the app.")}
            </Text>
          )}

          {exercises.map((exercise, index) => (
            <View key={`${exercise.key}-${index}`} style={styles.row}>
              <View style={styles.rowTop}>
                <View style={styles.figure}>
                  <PoseFigure exercise={exercise} height={ROW_FIGURE} />
                </View>
                <Text style={styles.rowName}>
                  {index + 1}. {t(exercise.name)}
                </Text>
              </View>
              <View
                style={styles.chips}
                accessibilityRole="radiogroup"
                accessibilityLabel={t(exercise.name)}
              >
                {ROUTINE_SECONDS.map((seconds) => {
                  const chosen = items[index].seconds === seconds;
                  return (
                    <Tap
                      key={seconds}
                      style={[styles.chip, chosen && { borderColor: tint }]}
                      onPress={() => hold(index, seconds)}
                      accessibilityRole="radio"
                      accessibilityLabel={t("{seconds} s", { seconds })}
                      accessibilityState={{ checked: chosen }}
                      testID={`routine-seconds-${index}-${seconds}`}
                    >
                      <Text style={[styles.chipText, chosen && { color: tint }]}>
                        {t("{seconds} s", { seconds })}
                      </Text>
                    </Tap>
                  );
                })}
                {exercise.sides && <Text style={styles.sides}>{t("each side")}</Text>}
              </View>
              <View style={styles.actions}>
                <Tap
                  style={[styles.action, index === 0 && styles.off]}
                  disabled={index === 0}
                  onPress={() => move(index, -1)}
                  accessibilityRole="button"
                  accessibilityLabel={t("Move up")}
                  testID={`routine-up-${index}`}
                >
                  <Text style={styles.actionText}>↑</Text>
                </Tap>
                <Tap
                  style={[styles.action, index === items.length - 1 && styles.off]}
                  disabled={index === items.length - 1}
                  onPress={() => move(index, 1)}
                  accessibilityRole="button"
                  accessibilityLabel={t("Move down")}
                  testID={`routine-down-${index}`}
                >
                  <Text style={styles.actionText}>↓</Text>
                </Tap>
                <Tap
                  style={[styles.action, styles.wide]}
                  onPress={() => setItems(items.filter((_, i) => i !== index))}
                  accessibilityRole="button"
                  accessibilityLabel={`${t("Remove")}, ${t(exercise.name)}`}
                  testID={`routine-remove-${index}`}
                >
                  <Text style={[styles.actionText, styles.danger]}>{t("Remove")}</Text>
                </Tap>
              </View>
            </View>
          ))}

          <Tap
            style={[styles.add, room <= 0 && styles.off]}
            disabled={room <= 0}
            onPress={() => setPicking(true)}
            accessibilityRole="button"
            testID="routine-add"
          >
            <Text style={styles.addText}>+ {t("Add exercises")}</Text>
          </Tap>
          <Text style={styles.hint}>{t("Up to 20 exercises.")}</Text>
          {onDelete !== undefined && (
            <Tap
              style={styles.delete}
              onPress={remove}
              accessibilityRole="button"
              testID="routine-delete"
            >
              <Text style={[styles.actionText, styles.danger]}>
                {t("Delete routine")}
              </Text>
            </Tap>
          )}
        </ScrollView>
        <View style={styles.foot}>
          {full && (
            <Text style={styles.note} testID="routine-full">
              {t("You already have 20 routines: delete one to add this.")}
            </Text>
          )}
          <Tap
            style={[styles.save, items.length === 0 && styles.off]}
            disabled={items.length === 0}
            onPress={save}
            accessibilityRole="button"
            testID="routine-save"
          >
            <Text style={styles.saveText}>{t("Save routine")}</Text>
          </Tap>
        </View>
        {picking && (
          <ExerciseChooser
            items={items}
            room={room}
            onAdd={add}
            onClose={() => setPicking(false)}
          />
        )}
      </View>
    </StretchModal>
  );
}

/** The stretching exercises by area of the body, each with its figure: a
 * touch adds it to the routine; how many times it is there, on it. */
function ExerciseChooser({
  items,
  room,
  onAdd,
  onClose,
}: {
  items: readonly StretchRoutineItem[];
  room: number;
  onAdd: (key: string) => void;
  onClose: () => void;
}) {
  const areas = useMemo(() => exerciseAreas(), []);
  return (
    <StretchModal onClose={onClose}>
      <View style={styles.page} testID="routine-chooser">
        <SafeTop style={styles.bar}>
          <CloseButton onPress={onClose} testID="routine-chooser-close" />
        </SafeTop>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title} accessibilityRole="header">
            {t("Add exercises")}
          </Text>
          <Text style={styles.hint}>{t("Up to 20 exercises.")}</Text>
          {areas.map((area) => (
            <View key={area.category} style={styles.area}>
              <SectionHeader title={categoryName(area.category).toUpperCase()} />
              <View style={styles.grid}>
                {area.exercises.map((exercise) => {
                  const times = items.filter(
                    (item) => item.exercise === exercise.key,
                  ).length;
                  return (
                    <View key={exercise.key} style={styles.third}>
                      <Tap
                        style={[styles.pick, room <= 0 && styles.off]}
                        disabled={room <= 0}
                        onPress={() => onAdd(exercise.key)}
                        accessibilityRole="button"
                        accessibilityLabel={t(exercise.name)}
                        accessibilityValue={
                          times > 0 ? { text: String(times) } : undefined
                        }
                        testID={`routine-pick-${exercise.key}`}
                      >
                        <PoseFigure exercise={exercise} height={PICK_FIGURE} />
                        <Text style={styles.pickName} numberOfLines={2}>
                          {t(exercise.name)}
                        </Text>
                        {times > 0 && (
                          <View
                            style={[styles.badge, { backgroundColor: color.accent }]}
                          >
                            <Text style={styles.badgeText}>{times}</Text>
                          </View>
                        )}
                      </Tap>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
        <View style={styles.foot}>
          <Tap
            style={styles.save}
            onPress={onClose}
            accessibilityRole="button"
            testID="routine-chooser-done"
          >
            <Text style={styles.saveText}>{t("Done")}</Text>
          </Tap>
        </View>
      </View>
    </StretchModal>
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
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.xl,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  input: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.input,
  },
  total: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  row: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  figure: {
    width: ROW_FIGURE,
    alignItems: "center",
  },
  rowName: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.sm,
  },
  chip: {
    minHeight: MIN_TAP_SIZE,
    minWidth: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: color.border,
    backgroundColor: color.background,
  },
  chipText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  sides: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  actions: {
    flexDirection: "row",
    gap: space.sm,
  },
  action: {
    minHeight: MIN_TAP_SIZE,
    minWidth: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
  },
  wide: {
    paddingHorizontal: space.md,
  },
  off: {
    opacity: 0.4,
  },
  actionText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  danger: {
    color: color.error,
  },
  add: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: color.accent,
  },
  addText: {
    color: color.accent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  hint: {
    color: color.textFaint,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  delete: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  foot: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xxl,
    backgroundColor: color.background,
  },
  save: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  saveText: {
    color: color.onAccent,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  area: {
    gap: space.sm,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -space.xs,
    rowGap: space.sm,
  },
  third: {
    width: "33.333%",
    paddingHorizontal: space.xs,
  },
  pick: {
    alignItems: "center",
    gap: space.xs,
    minHeight: MIN_TAP_SIZE,
    padding: space.sm,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  pickName: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  badge: {
    position: "absolute",
    top: space.xs,
    right: space.xs,
    minWidth: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xs,
    borderRadius: radius.pill,
  },
  badgeText: {
    color: color.onAccent,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.bold,
  },
});
