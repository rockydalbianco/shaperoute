import { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { t } from "../i18n";
import { type LocalDay, localDayOf } from "../nutrition/localDay";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { Tap } from "../ui/Tap";
import { CycleCalendar } from "./CycleCalendar";
import { deleteAllCycleData } from "./cycleData";
import { CycleFirstTime } from "./CycleFirstTime";
import { type CycleLog, cycleDayOf, withPeriodEnd, withPeriodStart } from "./cycleLog";
import { canEndOn } from "./cycleMonth";
import {
  appCycleSettings,
  type CycleSettings,
  saveCycleSettings,
} from "./cycleSettings";
import { appCycleLog, saveCycleLog } from "./cycleStore";
import {
  CYCLE_TITLE,
  dayLine,
  DELETE_ALL,
  DELETE_QUESTION,
  DOCTOR_NOTE,
  ESTIMATED,
  ESTIMATED_FERTILE,
  ESTIMATED_OVULATION,
  ESTIMATES_NOTE,
  estimatesWords,
  NEXT_PERIOD,
  NOT_DELETED,
  NOT_KEPT,
  PERIOD_ENDED,
  PERIOD_STARTED,
  PHASE_NAMES,
  TURN_OFF,
  TURN_OFF_NOTE,
} from "./cycleTexts";
import { DayLogSheet } from "./DayLogSheet";
import { cycleEstimates, dayOfCycle, type Shown } from "./estimates";
import { useCycleLog, useCycleSettings } from "./useCycle";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** For the tests: the day the phone's calendar shows, instead of today. */
  today?: LocalDay;
  /** The band of the fertile days: FERTILE_DAYS_ON unless a test says
   * otherwise (`estimates.ts`). */
  fertileDays?: boolean;
};

/**
 * The page of «My cycle» (TASK-673 part A2, ADR-0491), opened from its row
 * in «Settings». While the section is off it is «Before you start», and
 * «I understand» turns the section on. On, from the top: today, with
 * «Period started» and «Period ended» one touch each; the next period and
 * the estimated ovulation, each said to be an estimate, or why MuW has
 * none; the calendar, a day of which opens its sheet; and, last, the ways
 * out — «Turn off», which keeps the data, and «Delete all my cycle data»,
 * which asks first.
 *
 * Everything shown is read from this phone and counted on it: the page
 * asks the network nothing and writes no log.
 */
export function CyclePage({ visible, onClose, today, fertileDays }: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* Its own edges, as «Body»: opened from «Profile», whose frame says
          top 0. Mounted with the page: each opening reads what is kept. */}
      {visible && (
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <Page onClose={onClose} given={today} fertileDays={fertileDays} />
        </SafeAreaProvider>
      )}
    </Modal>
  );
}

/** What the phone refused: to write, or to delete. */
type Refused = "kept" | "deleted" | null;

type PageProps = {
  onClose: () => void;
  given?: LocalDay;
  fertileDays?: boolean;
};

function Page({ onClose, given, fertileDays }: PageProps) {
  const insets = useSafeAreaInsets();
  const settings = useCycleSettings();
  const log = useCycleLog();
  // The day the page opened on: the phone's own calendar.
  const [today] = useState(() => given ?? localDayOf(new Date()));
  const [refused, setRefused] = useState<Refused>(null);
  const on = settings.on && settings.understood;

  function understood() {
    const kept = saveCycleSettings({
      ...appCycleSettings(),
      on: true,
      understood: true,
    });
    setRefused(kept ? null : "kept");
  }

  return (
    <View style={[styles.page, { paddingTop: insets.top }]} testID="cycle-page">
      <View style={styles.header}>
        <BackButton onPress={onClose} />
        <Text style={styles.title} accessibilityRole="header">
          {t(CYCLE_TITLE)}
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + space.xl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {refused !== null && (
          <Text
            style={styles.refused}
            accessibilityLiveRegion="polite"
            testID="cycle-refused"
          >
            {t(refused === "deleted" ? NOT_DELETED : NOT_KEPT)}
          </Text>
        )}
        {on ? (
          <Section
            log={log}
            settings={settings}
            today={today}
            fertileDays={fertileDays}
            onRefused={setRefused}
            onClose={onClose}
          />
        ) : (
          <CycleFirstTime onUnderstood={understood} />
        )}
      </ScrollView>
    </View>
  );
}

type SectionProps = {
  log: CycleLog;
  settings: CycleSettings;
  today: LocalDay;
  fertileDays?: boolean;
  onRefused: (what: Refused) => void;
  onClose: () => void;
};

function Section({
  log,
  settings,
  today,
  fertileDays,
  onRefused,
  onClose,
}: SectionProps) {
  const shown: Shown = { understood: settings.understood, fertileDays };
  const estimates = cycleEstimates(log, today, shown);
  const words = estimatesWords(estimates, today);
  const entry = cycleDayOf(log, today);
  const phase = dayOfCycle(log, today, today, shown);
  const line = dayLine(entry);
  const [chosen, setChosen] = useState<LocalDay | null>(null);
  const [asking, setAsking] = useState(false);

  /** Writes the log; a phone that refuses is said, not hidden. */
  function write(next: CycleLog) {
    onRefused(saveCycleLog(next) ? null : "kept");
  }

  function turnOff() {
    // The data stays: only the section goes off (the user's choice, row 51).
    if (saveCycleSettings({ ...appCycleSettings(), on: false })) {
      onClose();
    } else {
      onRefused("kept");
    }
  }

  function deleteAll() {
    setAsking(false);
    if (deleteAllCycleData()) {
      onClose();
    } else {
      // Something is still on the phone: nothing is said to be deleted.
      onRefused("deleted");
    }
  }

  return (
    <View style={styles.section}>
      <View style={styles.card} testID="cycle-today">
        <Text style={styles.cardTitle} accessibilityRole="header">
          {t("Today")}
        </Text>
        {phase !== null && phase.phase !== null && (
          <Text style={styles.muted} testID="cycle-today-phase">
            {phase.estimated
              ? `${t(PHASE_NAMES[phase.phase])} · ${t(ESTIMATED)}`
              : t(PHASE_NAMES[phase.phase])}
          </Text>
        )}
        <View style={styles.chips}>
          <Mark
            label={t(PERIOD_STARTED)}
            on={entry.start}
            onPress={() => write(withPeriodStart(appCycleLog(), today, !entry.start))}
          />
          {canEndOn(log, today) && (
            <Mark
              label={t(PERIOD_ENDED)}
              on={entry.end}
              onPress={() => write(withPeriodEnd(appCycleLog(), today, !entry.end))}
            />
          )}
        </View>
        {line !== "" && (
          <Text style={styles.muted} testID="cycle-today-line">
            {line}
          </Text>
        )}
        <Tap
          style={styles.plain}
          onPress={() => setChosen(today)}
          accessibilityRole="button"
          accessibilityLabel={`${t("Edit")}, ${t("Today")}`}
          testID="cycle-today-edit"
        >
          <Text style={styles.plainText}>{t("Edit")}</Text>
        </Tap>
      </View>

      <View style={styles.card} testID="cycle-estimates">
        <View style={styles.row}>
          <Text style={styles.cardTitle} accessibilityRole="header">
            {t(NEXT_PERIOD)}
          </Text>
          {words.estimated && <Text style={styles.tag}>{t(ESTIMATED)}</Text>}
        </View>
        {words.next !== null && (
          <Text style={styles.value} testID="cycle-next">
            {words.next}
          </Text>
        )}
        {words.notes.map((note) => (
          <Text key={note} style={styles.muted}>
            {note}
          </Text>
        ))}
        {words.ovulation !== null && (
          <View style={styles.more}>
            <Text style={styles.label}>{t(ESTIMATED_OVULATION)}</Text>
            <Text style={styles.text} testID="cycle-ovulation">
              {words.ovulation}
            </Text>
          </View>
        )}
        {words.fertile !== null && (
          <View style={styles.more}>
            <Text style={styles.label}>{t(ESTIMATED_FERTILE)}</Text>
            <Text style={styles.text} testID="cycle-fertile">
              {words.fertile}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <CycleCalendar
          log={log}
          estimates={estimates}
          today={today}
          chosen={chosen}
          onDay={setChosen}
        />
        {/* Always under the calendar, estimates or not (choice 5b). */}
        <Text style={styles.muted}>{t(ESTIMATES_NOTE)}</Text>
      </View>

      <Text style={styles.note}>{t(DOCTOR_NOTE)}</Text>

      <View style={styles.ways}>
        <Tap
          style={styles.button}
          onPress={turnOff}
          accessibilityRole="button"
          testID="cycle-turn-off"
        >
          <Text style={styles.buttonText}>{t(TURN_OFF)}</Text>
        </Tap>
        <Text style={styles.note}>{t(TURN_OFF_NOTE)}</Text>
        {asking ? (
          <View style={styles.card} testID="cycle-delete-question">
            <Text style={styles.text}>{t(DELETE_QUESTION)}</Text>
            <View style={styles.answers}>
              <Tap
                style={[styles.button, styles.answer]}
                onPress={() => setAsking(false)}
                accessibilityRole="button"
              >
                <Text style={styles.buttonText}>{t("Cancel")}</Text>
              </Tap>
              <Tap
                style={[styles.button, styles.answer]}
                onPress={deleteAll}
                accessibilityRole="button"
                testID="cycle-delete-yes"
              >
                <Text style={[styles.buttonText, styles.danger]}>{t("Delete")}</Text>
              </Tap>
            </View>
          </View>
        ) : (
          <Tap
            style={styles.button}
            onPress={() => setAsking(true)}
            accessibilityRole="button"
            testID="cycle-delete"
          >
            <Text style={[styles.buttonText, styles.danger]}>{t(DELETE_ALL)}</Text>
          </Tap>
        )}
      </View>

      <DayLogSheet
        visible={chosen !== null}
        day={chosen ?? today}
        today={today}
        shown={shown}
        onClose={() => setChosen(null)}
      />
    </View>
  );
}

/** «Period started», «Period ended»: one touch writes it, another takes it
 * back. */
function Mark({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Tap
      style={[styles.chip, on && styles.chipOn]}
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  title: {
    ...font.heading,
    flex: 1,
    color: color.text,
  },
  content: {
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  section: {
    gap: space.lg,
  },
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  cardTitle: {
    ...font.cardTitle,
    color: color.text,
  },
  tag: {
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    overflow: "hidden",
    backgroundColor: color.surfaceRaised,
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.medium,
  },
  value: {
    ...font.heading,
    color: color.text,
  },
  more: {
    gap: space.xs,
    paddingTop: space.sm,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
  note: {
    ...font.small,
    paddingHorizontal: space.xs,
    color: color.textMuted,
  },
  refused: {
    ...font.small,
    color: color.error,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  // As the choices of the day's sheet (`./DayLogSheet`).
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
  plain: {
    alignSelf: "flex-start",
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  plainText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textDecorationLine: "underline",
  },
  ways: {
    gap: space.sm,
    paddingTop: space.lg,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  danger: {
    color: color.error,
  },
  answers: {
    flexDirection: "row",
    gap: space.md,
  },
  answer: {
    flex: 1,
  },
});
