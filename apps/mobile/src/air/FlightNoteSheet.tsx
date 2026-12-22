import { useContext, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { t } from "../i18n";
import { keyboardTone } from "../theme/keyboardTone";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { SheetModal } from "../ui/SheetModal";
import { Tap } from "../ui/Tap";
import { MAX_NOTE_CHARS, counterShown, noteFromField, noteLength } from "./flightNotes";

type Props = {
  visible: boolean;
  /** The note written before: the field starts from it. */
  text: string | null;
  /** «Remove» is there: in «My activities», with a note (answer 2). */
  removable: boolean;
  /** «Save» with the text (null when the field is empty), or «Remove». */
  onSave: (text: string | null) => void;
  onClose: () => void;
};

/**
 * The flight note's sheet (TASK-659, the user's answers of 2026-12-23): one
 * field of free text on several lines, at most 280 characters, the counter
 * only in the last 30; «Save» and «Cancel», «Remove» in «My activities».
 * The sheet rises with the keyboard, «Save» right under the field: the
 * keyboard never covers it (the Coordinatore's condition 5). Kept on this
 * phone only, never in the post.
 */
export function FlightNoteSheet({ visible, text, removable, onSave, onClose }: Props) {
  const insets = useContext(SafeAreaInsetsContext);
  return (
    <SheetModal visible={visible} onRequestClose={onClose} dim>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        testID="flight-note-keyboard"
      >
        <Pressable
          style={[styles.backdrop, { minHeight: (insets?.top ?? 0) + space.xl }]}
          onPress={onClose}
          accessible={false}
          importantForAccessibility="no"
          testID="flight-note-backdrop"
        />
        <View
          style={[styles.sheet, { paddingBottom: (insets?.bottom ?? 0) + space.lg }]}
          testID="flight-note-sheet"
        >
          {visible && (
            <Form
              text={text}
              removable={removable}
              onSave={(value) => {
                onSave(value);
                onClose();
              }}
              onClose={onClose}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </SheetModal>
  );
}

function Form({
  text,
  removable,
  onSave,
  onClose,
}: {
  text: string | null;
  removable: boolean;
  onSave: (text: string | null) => void;
  onClose: () => void;
}) {
  const [field, setField] = useState(text ?? "");
  const form = noteFromField(field);
  const tooLong = form.kind === "tooLong";
  return (
    <View style={styles.body}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {t("Flight note")}
        </Text>
        <Tap
          style={styles.cancel}
          onPress={onClose}
          accessibilityRole="button"
          testID="flight-note-cancel"
        >
          <Text style={styles.buttonText}>{t("Cancel")}</Text>
        </Tap>
      </View>
      <TextInput
        style={styles.input}
        value={field}
        onChangeText={setField}
        multiline
        autoFocus
        placeholder={t("Conditions, exercises, anything to remember")}
        placeholderTextColor={color.textFaint}
        keyboardAppearance={keyboardTone}
        accessibilityLabel={t("Flight note")}
        testID="flight-note-field"
      />
      {counterShown(field) && (
        <Text
          style={[styles.counter, tooLong && styles.over]}
          accessibilityLiveRegion="polite"
          testID="flight-note-counter"
        >
          {t("{count} of {max} characters", {
            count: noteLength(field.trim()),
            max: MAX_NOTE_CHARS,
          })}
        </Text>
      )}
      <Text style={styles.note}>
        {t("Only you see this note. Kept on this phone only.")}
      </Text>
      <View style={styles.buttons}>
        {removable && text !== null && (
          <Tap
            style={styles.button}
            onPress={() => onSave(null)}
            accessibilityRole="button"
            testID="flight-note-remove"
          >
            <Text style={styles.buttonText}>{t("Remove")}</Text>
          </Tap>
        )}
        <Tap
          style={[styles.button, tooLong && styles.disabled]}
          onPress={() => {
            if (form.kind !== "tooLong") {
              onSave(form.kind === "some" ? form.text : null);
            }
          }}
          disabled={tooLong}
          accessibilityRole="button"
          accessibilityState={{ disabled: tooLong }}
          testID="flight-note-save"
        >
          <Text style={styles.buttonText}>{t("Save")}</Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  backdrop: {
    flexGrow: 1,
  },
  sheet: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
    backgroundColor: color.surface,
  },
  body: {
    gap: space.md,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  cancel: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  input: {
    minHeight: MIN_TAP_SIZE * 2,
    maxHeight: MIN_TAP_SIZE * 4,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
    color: color.text,
    fontSize: fontSize.input,
    textAlignVertical: "top",
  },
  counter: {
    ...font.small,
    color: color.textMuted,
    textAlign: "right",
  },
  over: {
    color: color.error,
  },
  note: {
    ...font.small,
    color: color.textMuted,
  },
  buttons: {
    flexDirection: "row",
    gap: space.md,
  },
  button: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  disabled: {
    opacity: 0.4,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
