import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { Tap } from "../ui/Tap";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import type { ShareCsv } from "./logbookExport";
import {
  CardGoalBars,
  cardProgress,
  goalTexts,
  goalTitle,
  type LogbookGoal,
  useLogbookGoal,
} from "./LogbookGoalSection";
import { LogbookPage } from "./LogbookPage";
import { beforeLine, partialLine, SumsColumn, sumsLine } from "./LogbookSums";
import { type LogbookView, useLogbook } from "./useLogbook";

type CardProps = {
  view: LogbookView;
  units: Units;
  onOpen: () => void;
  /** The pilot's goal for the year (TASK-655): a thin bar under «This
   * year», only with a goal. Null with the switch off. */
  goal?: LogbookGoal | null;
};

/**
 * «Logbook» under «Your flights» (TASK-617, the user's answer 1 of
 * 2026-12-17): this year and in total, flights, hours and distance; a touch
 * opens the whole logbook.
 */
export function LogbookCard({ view, units, onOpen, goal = null }: CardProps) {
  const title = t("Logbook");
  const partial = partialLine(view);
  // The flights before MuW are flights too (TASK-645), hours only or not.
  const empty = view.total.flights === 0 && view.before === null;
  const before = view.before === null ? null : beforeLine(view.before);
  const progress = empty ? null : cardProgress(goal, view.years);
  const goalSaid =
    progress === null || goal === null
      ? ""
      : `; ${goalTitle(goal.year)}: ${goalTexts(progress).join(", ")}`;
  return (
    <Tap
      style={styles.box}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={
        empty
          ? `${title}, ${t("No flights yet")}`
          : `${title}, ${t("This year")}: ${sumsLine(view.thisYear, units)}; ${t("In total")}: ${sumsLine(view.total, units)}${before === null ? "" : `, ${before}`}${goalSaid}`
      }
      testID="logbook-card"
    >
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.muted} importantForAccessibility="no">
          ›
        </Text>
      </View>
      {empty ? (
        <Text style={styles.line}>{t("No flights yet")}</Text>
      ) : (
        <View
          style={styles.columns}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <SumsColumn
            title={t("This year")}
            sums={view.thisYear}
            units={units}
            testID="logbook-year"
          />
          <SumsColumn
            title={t("In total")}
            sums={view.total}
            units={units}
            testID="logbook-total"
          />
        </View>
      )}
      {progress !== null && <CardGoalBars progress={progress} />}
      {!empty && before !== null && (
        <Text
          style={styles.muted}
          importantForAccessibility="no"
          accessibilityElementsHidden
          testID="logbook-before-line"
        >
          {before}
        </Text>
      )}
      {partial !== null && (
        <Text style={styles.muted} testID="logbook-partial">
          {partial}
        </Text>
      )}
    </Tap>
  );
}

/**
 * The card with its page, for the account signed in; nothing until the
 * flights are read, and nothing when they cannot be (the page has «Try
 * again»; the card would only say the same).
 */
export function Logbook({
  fetchFn,
  cascade,
  share,
}: {
  fetchFn?: typeof fetch;
  /** Its place in the page's cascade (`Cascade`). */
  cascade: number;
  /** For the tests: the share sheet. */
  share?: ShareCsv;
}) {
  const logbook = useLogbook(fetchFn, undefined, share);
  const goal = useLogbookGoal();
  const units = useUnits();
  const [open, setOpen] = useState(false);
  if (logbook.state.kind !== "ok") {
    return null;
  }
  return (
    <Cascade index={cascade}>
      <LogbookCard
        view={logbook.state.view}
        units={units}
        onOpen={() => setOpen(true)}
        goal={goal}
      />
      <LogbookPage
        visible={open}
        view={logbook.state.view}
        units={units}
        onShown={logbook.nameTakeoffs}
        onExport={() => logbook.exportCsv(units)}
        onSaveBefore={logbook.saveBefore}
        goal={goal}
        onClose={() => setOpen(false)}
      />
    </Cascade>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    minHeight: MIN_TAP_SIZE,
  },
  head: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.sm,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  columns: {
    flexDirection: "row",
    gap: space.md,
  },
  line: {
    color: color.text,
    fontSize: fontSize.small,
    fontVariant: ["tabular-nums"],
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
