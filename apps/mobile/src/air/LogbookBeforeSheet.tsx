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
import {
  type BeforeMuw,
  MAX_BEFORE_FLIGHTS,
  MAX_BEFORE_HOURS,
  beforeFromFields,
  fieldsOf,
} from "./logbookBefore";

type Props = {
  visible: boolean;
  /** What the pilot wrote before: the fields start from it. */
  before: BeforeMuw | null;
  /** «Save» with numbers (null for only zeros), or «Remove». */
  onSave: (before: BeforeMuw | null) => void;
  onClose: () => void;
};

/**
 * «Before MuW» (TASK-645, the user's answer 3 of 2026-12-22): flights,
 * hours and minutes the pilot flew before MuW, written once; «Save», and
 * «Remove» when there is something to remove. Kept on this phone only.
 */
export function LogbookBeforeSheet({ visible, before, onSave, onClose }: Props) {
  const insets = useContext(SafeAreaInsetsContext);
  return (
    <SheetModal visible={visible} onRequestClose={onClose} dim>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          style={[styles.backdrop, { minHeight: (insets?.top ?? 0) + space.xl }]}
          onPress={onClose}
          accessible={false}
          importantForAccessibility="no"
          testID="logbook-before-backdrop"
        />
        <View
          style={[styles.sheet, { paddingBottom: (insets?.bottom ?? 0) + space.lg }]}
          testID="logbook-before-sheet"
        >
          {visible && (
            <Form
              before={before}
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

function Field({
  label,
  value,
  max,
  onChange,
  testID,
}: {
  label: string;
  value: string;
  max: number;
  onChange: (text: string) => void;
  testID: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        keyboardType="number-pad"
        maxLength={String(max).length}
        placeholder="0"
        placeholderTextColor={color.textFaint}
        keyboardAppearance={keyboardTone}
        returnKeyType="done"
        accessibilityLabel={label}
        testID={testID}
      />
    </View>
  );
}

function Form({
  before,
  onSave,
  onClose,
}: {
  before: BeforeMuw | null;
  onSave: (before: BeforeMuw | null) => void;
  onClose: () => void;
}) {
  const [fields, setFields] = useState(() => fieldsOf(before));
  const form = beforeFromFields(fields.flights, fields.hours, fields.minutes);
  const invalid = form.kind === "invalid";
  return (
    <View style={styles.body}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {t("Before MuW")}
        </Text>
        <Tap
          style={styles.cancel}
          onPress={onClose}
          accessibilityRole="button"
          testID="logbook-before-cancel"
        >
          <Text style={styles.buttonText}>{t("Cancel")}</Text>
        </Tap>
      </View>
      <Field
        label={t("Flights")}
        value={fields.flights}
        max={MAX_BEFORE_FLIGHTS}
        onChange={(flights) => setFields({ ...fields, flights })}
        testID="logbook-before-flights"
      />
      <View style={styles.pair}>
        <Field
          label={t("Hours")}
          value={fields.hours}
          max={MAX_BEFORE_HOURS}
          onChange={(hours) => setFields({ ...fields, hours })}
          testID="logbook-before-hours"
        />
        <Field
          label={t("Minutes")}
          value={fields.minutes}
          max={59}
          onChange={(minutes) => setFields({ ...fields, minutes })}
          testID="logbook-before-minutes"
        />
      </View>
      <Text style={styles.note}>{t("Written by you. Kept on this phone only.")}</Text>
      <View style={styles.buttons}>
        {before !== null && (
          <Tap
            style={styles.button}
            onPress={() => onSave(null)}
            accessibilityRole="button"
            testID="logbook-before-remove"
          >
            <Text style={styles.buttonText}>{t("Remove")}</Text>
          </Tap>
        )}
        <Tap
          style={[styles.button, invalid && styles.disabled]}
          onPress={() => {
            if (form.kind !== "invalid") {
              onSave(form.kind === "some" ? form.before : null);
            }
          }}
          disabled={invalid}
          accessibilityRole="button"
          accessibilityState={{ disabled: invalid }}
          testID="logbook-before-save"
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
  pair: {
    flexDirection: "row",
    gap: space.md,
  },
  field: {
    flex: 1,
    gap: space.xs,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  input: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
    color: color.text,
    fontSize: fontSize.input,
    fontVariant: ["tabular-nums"],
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
