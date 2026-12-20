import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { t } from "../i18n";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { SheetModal } from "../ui/SheetModal";
import { useGlassSheet } from "../ui/SheetGlass";
import { saveExerciseSetup, SETUP_MAX, useExerciseSetup } from "./exerciseSetup";
import { EXERCISE_SETUP_ON } from "./exerciseSetupOn";

/**
 * «My setup» under the name of an exercise (TASK-630 part A, the user's
 * choices and texts of 2026-12-21): a grey line with the user's note, at
 * most two lines, or «My setup» when there is none; touching it opens a
 * sheet with one field to write or change it. Nothing with the switch off.
 */
export function ExerciseSetupLine({ setupKey }: { setupKey: string }) {
  if (!EXERCISE_SETUP_ON) {
    return null;
  }
  return <SetupLine setupKey={setupKey} />;
}

function SetupLine({ setupKey }: { setupKey: string }) {
  const note = useExerciseSetup(setupKey);
  const [open, setOpen] = useState(false);
  const line = note === "" ? t("My setup") : note;
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.line, pressed && styles.pressed]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={line}
        accessibilityHint={t("Change my setup")}
        testID="exercise-setup"
      >
        <Text style={styles.lineText} numberOfLines={2} ellipsizeMode="tail">
          {line}
        </Text>
      </Pressable>
      {open && (
        <SetupSheet
          note={note}
          onSave={(text) => {
            saveExerciseSetup(setupKey, text);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** «My setup»: one field, «Save», «Cancel», and «Clear» for a note kept. */
export function SetupSheet({
  note,
  onSave,
  onClose,
}: {
  note: string;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [glassSheet, glassBack] = useGlassSheet();
  const [draft, setDraft] = useState(note);
  return (
    <SheetModal visible onRequestClose={onClose} dim testID="exercise-setup-sheet">
      <View style={styles.backdrop}>
        <Pressable
          style={styles.outside}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("Cancel")}
          testID="exercise-setup-outside"
        />
        <View
          style={[
            styles.sheet,
            glassSheet,
            { paddingBottom: insets.bottom + space.lg },
          ]}
        >
          {glassBack}
          <View style={styles.handle} />
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.title} accessibilityRole="header">
              {t("My setup")}
            </Text>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={() => onSave(draft)}
              placeholder={t("e.g. Seat 4 · narrow grip")}
              placeholderTextColor={color.textMuted}
              accessibilityLabel={t("My setup")}
              maxLength={SETUP_MAX}
              autoFocus
              returnKeyType="done"
              testID="exercise-setup-input"
            />
            <Text style={styles.note}>
              {t("Only on this phone: nobody else sees it.")}
            </Text>
            <View style={styles.buttons}>
              {note !== "" && (
                <Pressable
                  style={({ pressed }) => [styles.button, pressed && styles.pressed]}
                  onPress={() => onSave("")}
                  accessibilityRole="button"
                  testID="exercise-setup-clear"
                >
                  <Text style={styles.buttonText}>{t("Clear")}</Text>
                </Pressable>
              )}
              <Pressable
                style={({ pressed }) => [styles.button, pressed && styles.pressed]}
                onPress={onClose}
                accessibilityRole="button"
                testID="exercise-setup-cancel"
              >
                <Text style={styles.buttonText}>{t("Cancel")}</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.button,
                  styles.save,
                  pressed && styles.pressed,
                ]}
                onPress={() => onSave(draft)}
                accessibilityRole="button"
                testID="exercise-setup-save"
              >
                <Text style={[styles.buttonText, styles.saveText]}>{t("Save")}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  line: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  lineText: {
    ...font.small,
    color: color.textMuted,
  },
  pressed: {
    opacity: 0.6,
  },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  outside: {
    flex: 1,
  },
  sheet: {
    maxHeight: "80%",
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: color.border,
  },
  content: {
    gap: space.md,
    paddingTop: space.md,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  input: {
    ...font.body,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    color: color.text,
  },
  note: {
    ...font.small,
    color: color.textMuted,
  },
  buttons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: space.sm,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    minWidth: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  save: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  buttonText: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  saveText: {
    color: color.onAccent,
  },
});
