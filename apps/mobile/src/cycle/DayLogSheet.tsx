import { useContext, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { t } from "../i18n";
import type { LocalDay } from "../nutrition/localDay";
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
  type CycleDay,
  cycleDayOf,
  type Flow,
  FLOWS,
  NOTE_MAX,
  type Symptom,
  SYMPTOMS,
  withCycleDay,
} from "./cycleLog";
import { canEndOn } from "./cycleMonth";
import { appCycleLog, saveCycleLog } from "./cycleStore";
import {
  ESTIMATED,
  FLOW_NAMES,
  FLOW_TITLE,
  fullDayWords,
  NOT_KEPT,
  PERIOD_ENDED,
  PERIOD_STARTED,
  PHASE_NAMES,
  SYMPTOM_NAMES,
  SYMPTOMS_TITLE,
} from "./cycleTexts";
import { dayOfCycle, type Shown } from "./estimates";

type Props = {
  visible: boolean;
  /** The day written: one up to today. */
  day: LocalDay;
  /** The day the phone's calendar shows. */
  today: LocalDay;
  /** What the estimates may show (`estimates.ts`). */
  shown: Shown;
  onClose: () => void;
};

/** What of a day the sheet writes. */
type Draft = Omit<CycleDay, "day">;

/** Nothing written: what «Delete» leaves of a day. */
const NOTHING: Draft = { start: false, end: false, flow: null, symptoms: [], note: "" };

/**
 * The sheet of a day of «My cycle» (TASK-673 part A2, ADR-0491; the user's
 * choice 4): whether a period started or ended on it, the flow in three
 * levels, the symptoms out of eight, a note. All of it is hers to leave
 * out. «Save» keeps it on this phone, «Cancel» leaves the day as it was,
 * «Delete» empties it. «Period ended» is offered only with a period open.
 * Under the day, the phase it is in, with «Estimated» when MuW worked it
 * out. Nothing written here leaves the phone.
 */
export function DayLogSheet({ visible, day, today, shown, onClose }: Props) {
  const insets = useContext(SafeAreaInsetsContext);
  return (
    <SheetModal visible={visible} onRequestClose={onClose} dim>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable
          style={[styles.backdrop, { minHeight: (insets?.top ?? 0) + space.xl }]}
          onPress={onClose}
          accessible={false}
          importantForAccessibility="no"
          testID="day-log-backdrop"
        />
        <View
          style={[styles.sheet, { paddingBottom: (insets?.bottom ?? 0) + space.lg }]}
          testID="day-log-sheet"
        >
          {visible && <Form day={day} today={today} shown={shown} onClose={onClose} />}
        </View>
      </KeyboardAvoidingView>
    </SheetModal>
  );
}

function Form({ day, today, shown, onClose }: Omit<Props, "visible">) {
  // What the phone has now: the sheet starts from it and writes over it.
  const [log] = useState(appCycleLog);
  const kept = cycleDayOf(log, day);
  const [draft, setDraft] = useState<Draft>(() => ({
    start: kept.start,
    end: kept.end,
    flow: kept.flow,
    symptoms: kept.symptoms,
    note: kept.note,
  }));
  const [refused, setRefused] = useState(false);
  const change = (part: Partial<Draft>) => setDraft((was) => ({ ...was, ...part }));
  const written =
    kept.start ||
    kept.end ||
    kept.flow !== null ||
    kept.symptoms.length > 0 ||
    kept.note !== "";
  // A period may end on the day it starts: the start as it is drawn counts.
  const mayEnd =
    draft.end || canEndOn(withCycleDay(log, day, { start: draft.start }), day);
  const phase = dayOfCycle(log, day, today, shown);

  function keep(what: Draft) {
    if (saveCycleLog(withCycleDay(appCycleLog(), day, what))) {
      onClose();
    } else {
      // Still shown until the app closes, but not on the phone: say so.
      setRefused(true);
    }
  }

  return (
    <View style={styles.body}>
      <View style={styles.head}>
        <View style={styles.titles}>
          <Text style={styles.title} accessibilityRole="header">
            {day === today ? t("Today") : fullDayWords(day)}
          </Text>
          {phase !== null && phase.phase !== null && (
            <Text style={styles.phase} testID="day-log-phase">
              {phase.estimated
                ? `${t(PHASE_NAMES[phase.phase])} · ${t(ESTIMATED)}`
                : t(PHASE_NAMES[phase.phase])}
            </Text>
          )}
        </View>
        <Tap
          style={styles.cancel}
          onPress={onClose}
          accessibilityRole="button"
          testID="day-log-cancel"
        >
          <Text style={styles.buttonText}>{t("Cancel")}</Text>
        </Tap>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.fields}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.chips}>
          <Chip
            role="checkbox"
            label={t(PERIOD_STARTED)}
            on={draft.start}
            onPress={() => change({ start: !draft.start })}
          />
          {mayEnd && (
            <Chip
              role="checkbox"
              label={t(PERIOD_ENDED)}
              on={draft.end}
              onPress={() => change({ end: !draft.end })}
            />
          )}
        </View>
        <Text style={styles.label}>{t(FLOW_TITLE)}</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {FLOWS.map((flow: Flow) => (
            <Chip
              key={flow}
              role="radio"
              label={t(FLOW_NAMES[flow])}
              on={draft.flow === flow}
              // Touched again, the level goes: the flow is hers to leave out.
              onPress={() => change({ flow: draft.flow === flow ? null : flow })}
            />
          ))}
        </View>
        <Text style={styles.label}>{t(SYMPTOMS_TITLE)}</Text>
        <View style={styles.chips}>
          {SYMPTOMS.map((symptom: Symptom) => {
            const on = draft.symptoms.includes(symptom);
            return (
              <Chip
                key={symptom}
                role="checkbox"
                label={t(SYMPTOM_NAMES[symptom])}
                on={on}
                onPress={() =>
                  change({
                    symptoms: on
                      ? draft.symptoms.filter((one) => one !== symptom)
                      : [...draft.symptoms, symptom],
                  })
                }
              />
            );
          })}
        </View>
        <Text style={styles.label}>{t("Note")}</Text>
        <TextInput
          style={styles.input}
          value={draft.note}
          onChangeText={(note) => change({ note })}
          multiline
          maxLength={NOTE_MAX}
          placeholder={t("Add a note")}
          placeholderTextColor={color.textFaint}
          keyboardAppearance={keyboardTone}
          accessibilityLabel={t("Note")}
          testID="day-log-note"
        />
      </ScrollView>
      {refused && (
        <Text style={styles.refused} accessibilityLiveRegion="polite">
          {t(NOT_KEPT)}
        </Text>
      )}
      <View style={styles.buttons}>
        {written && (
          <Tap
            style={styles.button}
            onPress={() => keep(NOTHING)}
            accessibilityRole="button"
            testID="day-log-delete"
          >
            <Text style={styles.buttonText}>{t("Delete")}</Text>
          </Tap>
        )}
        <Tap
          style={styles.button}
          onPress={() => keep(draft)}
          accessibilityRole="button"
          testID="day-log-save"
        >
          <Text style={styles.buttonText}>{t("Save")}</Text>
        </Tap>
      </View>
    </View>
  );
}

type ChipProps = {
  role: "checkbox" | "radio";
  label: string;
  on: boolean;
  onPress: () => void;
};

/** One choice of the sheet: filled when it is on, and read as checked. */
function Chip({ role, label, on, onPress }: ChipProps) {
  return (
    <Tap
      style={[styles.chip, on && styles.chipOn]}
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Tap>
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
    flexShrink: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
    backgroundColor: color.surface,
  },
  body: {
    flexShrink: 1,
    gap: space.md,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  titles: {
    flex: 1,
    gap: space.xs,
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  phase: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  cancel: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  scroll: {
    flexShrink: 1,
  },
  fields: {
    gap: space.sm,
  },
  label: {
    marginTop: space.xs,
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  chipOn: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  chipText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  chipTextOn: {
    color: color.background,
    fontWeight: fontWeight.semibold,
  },
  input: {
    minHeight: MIN_TAP_SIZE * 2,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
    color: color.text,
    fontSize: fontSize.input,
    textAlignVertical: "top",
  },
  refused: {
    color: color.error,
    fontSize: fontSize.small,
  },
  // As the buttons of the other sheets (`../air/FlightNoteSheet`).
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
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
