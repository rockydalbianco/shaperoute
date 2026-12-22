import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t, tPlural } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import type { YearSums } from "./logbook";
import {
  type GoalProgress,
  type Goals,
  type GoalShelf,
  type Progress,
  type YearGoal,
  goalYear,
  phoneGoalShelf,
  withGoal,
  yearProgress,
} from "./logbookGoal";
import { LOGBOOK_GOAL_ON } from "./logbookGoalSwitch";

/**
 * The pilot's goal for the year in the logbook (TASK-655 part B, the user's
 * answers and texts of 2026-12-23): the section «My goal for {year}» of the
 * page, with «Set my goal for {year}» or the bars and «Edit»; a thin bar
 * under «This year» on the card, only with a goal; a past year's goal in
 * its row of «By year». Written by the pilot only: no goal proposed, no
 * reminder, never «behind»; past the goal the bar stays full and the true
 * number is read.
 */

/** The goal of the account signed in, with the switch on. */
export type LogbookGoal = {
  /** The year a goal is written for: the logbook's «This year». */
  year: number;
  goals: Goals;
  /** Writes this year's goal, or removes it with null. */
  save: (goal: YearGoal | null) => void;
};

/**
 * The goals of the account signed in: read from its file once per account,
 * then what was saved for it; another account never sees them, not even
 * for one render. Null signed out or with the switch off: nothing is read.
 */
export function useLogbookGoal(
  shelf: GoalShelf = phoneGoalShelf,
  on: boolean = LOGBOOK_GOAL_ON,
): LogbookGoal | null {
  const { account } = useFollowsDoor();
  const owner =
    account.state.status === "signedIn" ? String(account.state.session.user.id) : null;
  // The year of when the page came, as the logbook's «This year»: a render
  // reads no clock.
  const [year] = useState(() => goalYear(Date.now()));
  const kept = useMemo(
    () => (on && owner !== null ? shelf.load() : null),
    [on, owner, shelf],
  );
  const [saved, setSaved] = useState<{ owner: string; goals: Goals } | null>(null);
  const goals =
    owner === null || kept === null
      ? null
      : saved !== null && saved.owner === owner
        ? saved.goals
        : kept;
  const save = useCallback(
    (goal: YearGoal | null) => {
      if (owner === null || goals === null) {
        return;
      }
      const next = withGoal(goals, year, goal);
      shelf.save(next);
      setSaved({ owner, goals: next });
    },
    [owner, goals, year, shelf],
  );
  return goals === null ? null : { year, goals, save };
}

/** «32 h of 50 h»: the hours done, whole, rounded down. */
export function hoursGoalText(bar: Progress): string {
  return t("{done} h of {goal} h", { done: bar.done, goal: bar.goal });
}

/** «41 of 60 flights», «0 of 1 flight». */
export function flightsGoalText(bar: Progress): string {
  return tPlural(bar.goal, "{done} of {count} flight", "{done} of {count} flights", {
    done: bar.done,
  });
}

/** The bars' words, one for each number written. */
export function goalTexts(progress: GoalProgress): string[] {
  return [
    ...(progress.hours === null ? [] : [hoursGoalText(progress.hours)]),
    ...(progress.flights === null ? [] : [flightsGoalText(progress.flights)]),
  ];
}

/** «48 h of 50 h · 30 of 40 flights» for a past year's row of «By year»
 * (the user's answer 3): its own goal against its own flights; null for
 * this year (the section has it) or a year without a goal. */
export function pastGoalLine(
  goal: LogbookGoal | null,
  years: readonly YearSums[],
  year: number,
): string | null {
  if (goal === null || year === goal.year) {
    return null;
  }
  const progress = yearProgress(goal.goals, years, year);
  return progress === null ? null : goalTexts(progress).join(" · ");
}

function Bar({
  bar,
  text,
  thin,
  testID,
}: {
  bar: Progress;
  text: string;
  thin: boolean;
  testID: string;
}) {
  return (
    <View
      style={styles.bar}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={text}
      accessibilityValue={{ min: 0, max: bar.goal, now: Math.min(bar.done, bar.goal) }}
      testID={testID}
    >
      {!thin && <Text style={styles.barText}>{text}</Text>}
      <View style={[styles.track, thin && styles.trackThin]}>
        <View
          style={[styles.fill, { width: `${Math.round(bar.fraction * 1000) / 10}%` }]}
          testID={`${testID}-fill`}
        />
      </View>
    </View>
  );
}

function Bars({
  progress,
  thin,
  testID,
}: {
  progress: GoalProgress;
  thin: boolean;
  testID: string;
}) {
  return (
    <>
      {progress.hours !== null && (
        <Bar
          bar={progress.hours}
          text={hoursGoalText(progress.hours)}
          thin={thin}
          testID={`${testID}-hours`}
        />
      )}
      {progress.flights !== null && (
        <Bar
          bar={progress.flights}
          text={flightsGoalText(progress.flights)}
          thin={thin}
          testID={`${testID}-flights`}
        />
      )}
    </>
  );
}

/** «My goal for 2026». */
export function goalTitle(year: number): string {
  return t("My goal for {year}", { year: String(year) });
}

/**
 * The inside of the page's section (answer 4): «Set my goal for {year}»
 * without a goal; with one, a bar for each number written and «Edit».
 */
export function GoalBody({
  goal,
  years,
  onEdit,
}: {
  goal: LogbookGoal;
  years: readonly YearSums[];
  onEdit: () => void;
}) {
  const progress = yearProgress(goal.goals, years, goal.year);
  if (progress === null) {
    return (
      <Pressable
        style={({ pressed }) => [styles.more, pressed && styles.pressed]}
        onPress={onEdit}
        accessibilityRole="button"
        testID="logbook-goal-set"
      >
        <Text style={styles.moreText}>
          {t("Set my goal for {year}", { year: String(goal.year) })}
        </Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.row} testID="logbook-goal-row">
      <View style={styles.bars}>
        <Bars progress={progress} thin={false} testID="logbook-goal" />
      </View>
      <Pressable
        style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`${t("Edit")}: ${goalTitle(goal.year)}`}
        testID="logbook-goal-edit"
      >
        <Text style={styles.moreText}>{t("Edit")}</Text>
      </Pressable>
    </View>
  );
}

/** The card's thin bars under «This year»: nothing without a goal. */
export function CardGoalBars({ progress }: { progress: GoalProgress }) {
  return (
    <View
      style={styles.cardBars}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID="logbook-card-goal"
    >
      <View style={styles.bars}>
        <Bars progress={progress} thin testID="logbook-card-goal" />
      </View>
      {/* Under «This year» only: «In total» has no goal. */}
      <View style={styles.bars} />
    </View>
  );
}

/** This year's bars of a goal, for the card; null without one. */
export function cardProgress(
  goal: LogbookGoal | null,
  years: readonly YearSums[],
): GoalProgress | null {
  return goal === null ? null : yearProgress(goal.goals, years, goal.year);
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    minHeight: MIN_TAP_SIZE,
  },
  bars: {
    flex: 1,
    gap: space.sm,
  },
  cardBars: {
    flexDirection: "row",
    gap: space.md,
  },
  bar: {
    gap: space.xs,
  },
  barText: {
    color: color.text,
    fontSize: fontSize.small,
    fontVariant: ["tabular-nums"],
  },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: color.border,
    overflow: "hidden",
  },
  trackThin: {
    height: 4,
  },
  // Plain ink: the brand yellow means the route only (tokens.ts).
  fill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: color.text,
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
  moreText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  pressed: {
    opacity: 0.85,
  },
});
