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
  MAX_GOAL_DIGITS,
  type YearGoal,
  goalFields,
  goalFromFields,
} from "./logbookGoal";
import { goalTitle } from "./LogbookGoalSection";

type Props = {
  visible: boolean;
  year: number;
  /** This year's goal: the fields start from it. */
  goal: YearGoal | null;
  /** «Save» with a goal, or «Remove» (null). */
  onSave: (goal: YearGoal | null) => void;
  onClose: () => void;
};

/**
 * «My goal for {year}» (TASK-655, the user's answers 4 and 5 of
 * 2026-12-23): hours, flights or both, whole numbers of at most four
 * digits from the number pad; «Save» off with both empty or zero; «Remove»
 * when there is a goal to remove. Written by the pilot, kept on this phone
 * only.
 */
export function LogbookGoalSheet({ visible, year, goal, onSave, onClose }: Props) {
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
          testID="logbook-goal-backdrop"
        />
        <View
          style={[styles.sheet, { paddingBottom: (insets?.bottom ?? 0) + space.lg }]}
          testID="logbook-goal-sheet"
        >
          {visible && (
            <Form
              year={year}
              goal={goal}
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
  onChange,
  testID,
}: {
  label: string;
  value: string;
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
        maxLength={MAX_GOAL_DIGITS}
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
  year,
  goal,
  onSave,
  onClose,
}: {
  year: number;
  goal: YearGoal | null;
  onSave: (goal: YearGoal | null) => void;
  onClose: () => void;
}) {
  const [fields, setFields] = useState(() => goalFields(goal));
  const form = goalFromFields(fields.hours, fields.flights);
  // Nothing to save without a number: «Remove» takes a goal away.
  const off = form.kind !== "some";
  return (
    <View style={styles.body}>
      <View style={styles.head}>
        <Text style={[styles.title, styles.grow]} accessibilityRole="header">
          {goalTitle(year)}
        </Text>
        <Tap
          style={styles.cancel}
          onPress={onClose}
          accessibilityRole="button"
          testID="logbook-goal-cancel"
        >
          <Text style={styles.buttonText}>{t("Cancel")}</Text>
        </Tap>
      </View>
      <View style={styles.pair}>
        <Field
          label={t("Hours")}
          value={fields.hours}
          onChange={(hours) => setFields({ ...fields, hours })}
          testID="logbook-goal-hours-field"
        />
        <Field
          label={t("Flights")}
          value={fields.flights}
          onChange={(flights) => setFields({ ...fields, flights })}
          testID="logbook-goal-flights-field"
        />
      </View>
      <Text style={styles.note}>{t("Written by you. Kept on this phone only.")}</Text>
      <View style={styles.buttons}>
        {goal !== null && (
          <Tap
            style={styles.button}
            onPress={() => onSave(null)}
            accessibilityRole="button"
            testID="logbook-goal-remove"
          >
            <Text style={styles.buttonText}>{t("Remove")}</Text>
          </Tap>
        )}
        <Tap
          style={[styles.button, off && styles.disabled]}
          onPress={() => {
            if (form.kind === "some") {
              onSave(form.goal);
            }
          }}
          disabled={off}
          accessibilityRole="button"
          accessibilityState={{ disabled: off }}
          testID="logbook-goal-save"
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
  grow: {
    flexShrink: 1,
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
