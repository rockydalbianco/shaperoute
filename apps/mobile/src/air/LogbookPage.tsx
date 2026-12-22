import { type ReactNode, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import type { Units } from "../units/units";
import { TOP_TAKEOFFS } from "./logbook";
import type { BeforeMuw } from "./logbookBefore";
import { LogbookBeforeSheet } from "./LogbookBeforeSheet";
import {
  GoalBody,
  goalTitle,
  type LogbookGoal,
  pastGoalLine,
} from "./LogbookGoalSection";
import { goalOf } from "./logbookGoal";
import { LogbookGoalSheet } from "./LogbookGoalSheet";
import { type NotesShelf, phoneNotesShelf } from "./flightNotes";
import { FLIGHT_NOTE_ON } from "./flightNotesSwitch";
import {
  beforeLine,
  beforeSumsLine,
  partialLine,
  SumsColumn,
  sumsLine,
} from "./LogbookSums";
import type { ExportOutcome } from "./logbookExport";
import type { LogbookView } from "./useLogbook";

type Props = {
  visible: boolean;
  view: LogbookView;
  units: Units;
  /** Called once as the page opens: the takeoffs' names are asked then. */
  onShown: () => void;
  /** «Export CSV»: how it went. */
  onExport: () => Promise<ExportOutcome>;
  /** Writes or removes the flights before MuW (TASK-645); null hides
   * «Before MuW» (its switch off). */
  onSaveBefore?: ((before: BeforeMuw | null) => void) | null;
  /** The flight notes' file (TASK-659): with a note in it, a line over
   * «Export CSV» says the notes are in the file. Null with the switch off. */
  notesShelf?: NotesShelf | null;
  /** The pilot's goal for the year (TASK-655): its section under the two
   * columns. Null with the switch off, or signed out. */
  goal?: LogbookGoal | null;
  onClose: () => void;
};

/**
 * The whole logbook over the screen (TASK-617, the user's answers of
 * 2026-12-17): this year and in total; year by year; the wings with the
 * hours the gear counts, and «No wing»; the takeoffs, the 10 with most
 * hours and then «Show all takeoffs». Only hours: no deadline, no reminder.
 */
export function LogbookPage({
  visible,
  view,
  units,
  onShown,
  onExport,
  onSaveBefore = null,
  notesShelf = FLIGHT_NOTE_ON ? phoneNotesShelf : null,
  goal = null,
  onClose,
}: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {visible && (
          <Page
            view={view}
            units={units}
            onShown={onShown}
            onExport={onExport}
            onSaveBefore={onSaveBefore}
            notesShelf={notesShelf}
            goal={goal}
            onClose={onClose}
          />
        )}
      </SafeAreaProvider>
    </Modal>
  );
}

function Row({
  label,
  detail,
  value,
  testID,
}: {
  label: string;
  detail?: string;
  value: string;
  testID?: string;
}) {
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.rowText}>
        <Text style={styles.label}>{label}</Text>
        {detail !== undefined && <Text style={styles.muted}>{detail}</Text>}
      </View>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.box}>{children}</View>
    </View>
  );
}

function Page({
  view,
  units,
  onShown,
  onExport,
  onSaveBefore,
  notesShelf = null,
  goal = null,
  onClose,
}: Omit<Props, "visible">) {
  const insets = useSafeAreaInsets();
  const [allTakeoffs, setAllTakeoffs] = useState(false);
  const [editingBefore, setEditingBefore] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  // «Export CSV» under way, and what came of the last one.
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState<ExportOutcome | null>(null);
  // Whoever gets the file reads the notes (TASK-659, the Coordinatore's
  // condition b): said when there is one. Read as the page opens.
  const [withNotes] = useState(
    () => notesShelf !== null && Object.keys(notesShelf.load()).length > 0,
  );

  async function exportCsv() {
    setExporting(true);
    setExported(null);
    const outcome = await onExport();
    setExporting(false);
    setExported(outcome);
  }
  useEffect(() => {
    onShown();
    // Once, as the page opens: new names come into `view` by themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const partial = partialLine(view);
  const takeoffs = allTakeoffs ? view.takeoffs : view.takeoffs.slice(0, TOP_TAKEOFFS);
  // The flights before MuW are flights too (TASK-645), hours only or not.
  const empty = view.total.flights === 0 && view.before === null;
  // «My goal for {year}» under the two columns (TASK-655, the user's answer
  // 4): a goal can be set before the year's first flight too.
  const goalSection =
    goal === null ? null : (
      <Section title={goalTitle(goal.year)}>
        <GoalBody goal={goal} years={view.years} onEdit={() => setEditingGoal(true)} />
      </Section>
    );
  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg },
      ]}
      testID="logbook-page"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Logbook")}
      </Text>
      <ScrollView contentContainerStyle={styles.body}>
        {partial !== null && <Text style={styles.muted}>{partial}</Text>}
        {empty ? (
          <>
            <Text style={styles.label}>{t("No flights yet")}</Text>
            {goalSection}
          </>
        ) : (
          <>
            <View style={[styles.box, styles.columns]}>
              <SumsColumn
                title={t("This year")}
                sums={view.thisYear}
                units={units}
                testID="logbook-page-year"
              />
              <SumsColumn
                title={t("In total")}
                sums={view.total}
                units={units}
                testID="logbook-page-total"
              />
            </View>
            {view.before !== null && (
              <Text style={styles.muted} testID="logbook-page-before-line">
                {beforeLine(view.before)}
              </Text>
            )}
            {goalSection}
            {view.years.length > 0 && (
              <Section title={t("By year")}>
                {view.years.map((year, at) => (
                  <View key={year.year}>
                    {at > 0 && <Hairline />}
                    <Row
                      label={String(year.year)}
                      detail={pastGoalLine(goal, view.years, year.year) ?? undefined}
                      value={sumsLine(year.sums, units)}
                      testID={`logbook-year-${year.year}`}
                    />
                  </View>
                ))}
              </Section>
            )}
            {view.wings !== null &&
              (view.wings.wings.length > 0 || view.wings.noWing !== null) && (
                <Section title={t("Wings")}>
                  {view.wings.wings.map((wing, at) => (
                    <View key={wing.id}>
                      {at > 0 && <Hairline />}
                      <Row
                        label={wing.name}
                        detail={wing.retired ? t("Retired") : undefined}
                        value={sumsLine(wing.sums, units)}
                        testID={`logbook-wing-${wing.id}`}
                      />
                    </View>
                  ))}
                  {view.wings.noWing !== null && (
                    <View>
                      {view.wings.wings.length > 0 && <Hairline />}
                      <Row
                        label={t("No wing")}
                        value={sumsLine(view.wings.noWing, units)}
                        testID="logbook-no-wing"
                      />
                    </View>
                  )}
                  <Text style={[styles.muted, styles.note]}>
                    {t(
                      "Hours of a wing count every flight it is linked to in your gear.",
                    )}
                  </Text>
                </Section>
              )}
            {view.takeoffs.length > 0 && (
              <Section title={t("Takeoffs")}>
                {takeoffs.map((takeoff, at) => (
                  <View key={takeoff.key}>
                    {at > 0 && <Hairline />}
                    <Row
                      label={takeoff.name ?? t("Takeoff")}
                      value={sumsLine(takeoff.sums, units)}
                      testID={`logbook-takeoff-${at}`}
                    />
                  </View>
                ))}
                {!allTakeoffs && view.takeoffs.length > TOP_TAKEOFFS && (
                  <Pressable
                    style={({ pressed }) => [styles.more, pressed && styles.pressed]}
                    onPress={() => setAllTakeoffs(true)}
                    accessibilityRole="button"
                    testID="logbook-all-takeoffs"
                  >
                    <Text style={styles.moreText}>{t("Show all takeoffs")}</Text>
                  </Pressable>
                )}
              </Section>
            )}
          </>
        )}
        {onSaveBefore !== null && onSaveBefore !== undefined && (
          <Section title={t("Before MuW")}>
            {view.before === null ? (
              <Pressable
                style={({ pressed }) => [styles.more, pressed && styles.pressed]}
                onPress={() => setEditingBefore(true)}
                accessibilityRole="button"
                testID="logbook-before-add"
              >
                <Text style={styles.moreText}>{t("Add flights before MuW")}</Text>
              </Pressable>
            ) : (
              <View style={styles.row} testID="logbook-before-row">
                <Text style={[styles.label, styles.rowText]}>
                  {beforeSumsLine(view.before)}
                </Text>
                <Pressable
                  style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
                  onPress={() => setEditingBefore(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t("Edit")}: ${t("Before MuW")}`}
                  testID="logbook-before-edit"
                >
                  <Text style={styles.moreText}>{t("Edit")}</Text>
                </Pressable>
              </View>
            )}
            <Text style={[styles.muted, styles.note]}>
              {t("Written by you. Kept on this phone only.")}
            </Text>
          </Section>
        )}
      </ScrollView>
      {onSaveBefore !== null && onSaveBefore !== undefined && (
        <LogbookBeforeSheet
          visible={editingBefore}
          before={view.before}
          onSave={onSaveBefore}
          onClose={() => setEditingBefore(false)}
        />
      )}
      {goal !== null && (
        <LogbookGoalSheet
          visible={editingGoal}
          year={goal.year}
          goal={goalOf(goal.goals, goal.year)}
          onSave={goal.save}
          onClose={() => setEditingGoal(false)}
        />
      )}
      {exported !== null && exported !== "shared" && (
        <Text style={[styles.muted, styles.center]} testID="logbook-export-failed">
          {t("Not available")}
        </Text>
      )}
      {!empty && withNotes && (
        <Text style={[styles.muted, styles.center]} testID="logbook-export-notes">
          {t("Your flight notes are in the file.")}
        </Text>
      )}
      {!empty && (
        <Pressable
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          onPress={() => void exportCsv()}
          disabled={exporting}
          accessibilityRole="button"
          accessibilityState={{ busy: exporting, disabled: exporting }}
          testID="logbook-export"
        >
          {exporting ? (
            <ActivityIndicator color={color.text} />
          ) : (
            <Text style={styles.closeText}>{t("Export CSV")}</Text>
          )}
        </Pressable>
      )}
      <Pressable
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        onPress={onClose}
        accessibilityRole="button"
        testID="logbook-close"
      >
        <Text style={styles.closeText}>{t("Close")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    gap: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: color.background,
  },
  title: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    textAlign: "center",
  },
  body: {
    gap: space.lg,
    paddingBottom: space.lg,
  },
  section: {
    gap: space.sm,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  box: {
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  columns: {
    flexDirection: "row",
    gap: space.md,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    minHeight: MIN_TAP_SIZE,
  },
  rowText: {
    flexShrink: 1,
  },
  label: {
    color: color.text,
    fontSize: fontSize.body,
  },
  value: {
    color: color.text,
    fontSize: fontSize.small,
    fontVariant: ["tabular-nums"],
    textAlign: "right",
    flexShrink: 1,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  note: {
    paddingTop: space.sm,
  },
  center: {
    textAlign: "center",
  },
  edit: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.sm,
  },
  more: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  // Plain ink: the brand yellow means the route only (tokens.ts).
  moreText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  pressed: {
    opacity: 0.85,
  },
  close: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  closeText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
