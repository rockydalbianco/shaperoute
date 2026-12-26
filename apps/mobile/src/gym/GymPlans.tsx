import type { GymPlan, GymProgram } from "@shaperoute/shared-types";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { CoachPage } from "../coach/CoachPage";
import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { useLanguage } from "../i18n/useLanguage";
import { SportIcon } from "../sportSigns/SportIcon";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { WEEK_DAYS } from "./planLimits";
import { GymPlanWizard, type WizardStep } from "./GymPlanWizard";
import { gymStyles } from "./gymStyles";
import { NextWorkout, nextWorkout } from "./NextWorkout";
import { adapts, markOf, withAdapt } from "./adapt";
import { isoDay, type KeptPlan, MAX_PLANS, useGymPlans } from "./plans";
import { PlanTable } from "./PlanTable";
import { cycleWeekOf, sessionsOfWeek } from "./program";
import { dayLetter, isRunDay } from "./proposal";
import { MARK_OF, sportOfSession } from "./SportsDoor";
import { doneOfWeek, useWeekDone, type WeekDone } from "./weekDone";

export { MAX_PLANS };

/** «Mon · Thu · 3 exercises»: a plan's days and how many exercises
 * (without them for a plan with weeks). */
export function planLine(plan: Pick<GymPlan, "days" | "items">, count = true): string {
  const days = plan.days.map((day) => t(WEEK_DAYS[day - 1]));
  if (!count) {
    return days.join(" · ");
  }
  const exercises =
    plan.items.length === 1
      ? t("1 exercise")
      : t("{n} exercises", { n: String(plan.items.length) });
  return [...days, exercises].join(" · ");
}

/**
 * «My plans» over the whole screen (TASK-411 C, ADR-0341; the guide of
 * 2026-11-10): one's own plans in their order; a plan with weeks as a card
 * with the week it is in and this week's workouts, the others as a row;
 * each opens in the guide, «New guided plan» makes one. Kept on the phone
 * and on the account, seen only by their owner.
 */
export function GymPlansSheet({
  visible,
  onClose,
  fetchFn,
  startNew = false,
  startPlan,
}: {
  visible: boolean;
  onClose: () => void;
  fetchFn?: typeof fetch;
  /** Open on a new plan's editor; back from it, the list (TASK-411 F). */
  startNew?: boolean;
  /** Open on this plan's page, as its row in the list does; leaving it
   * closes the sheet, back where it was touched (TASK-542, the user's
   * choice of 2026-12-04). */
  startPlan?: string;
}) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* Over the whole screen: the Pager's pages have no top edge of their own. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {visible && (
          <PlansPage
            onClose={onClose}
            fetchFn={fetchFn}
            startNew={startNew}
            startPlan={startPlan}
          />
        )}
      </SafeAreaProvider>
    </Modal>
  );
}

function PlansPage({
  onClose,
  fetchFn,
  startNew,
  startPlan,
}: {
  onClose: () => void;
  fetchFn?: typeof fetch;
  startNew: boolean;
  startPlan?: string;
}) {
  const insets = useSafeAreaInsets();
  const { plans, keep, drop } = useGymPlans(fetchFn);
  // This week of the gym calendar, for «This week: 1 of 3 done» and the
  // next workout (TASK-506 C); null without an account.
  const done = useWeekDone(fetchFn);
  const language = useLanguage();
  // The plan in the guide: «new», a plan's key, or none (the list); and
  // the step it opens on.
  const [editing, setEditing] = useState<{ key: string; at: WizardStep } | null>(() =>
    startNew
      ? { key: "new", at: "goal" }
      : startPlan !== undefined && plans.some((one) => one.key === startPlan)
        ? { key: startPlan, at: "plan" }
        : null,
  );
  // Opened on one plan: done with it, the sheet closes.
  const leave = () =>
    startPlan !== undefined && editing?.key === startPlan
      ? onClose()
      : setEditing(null);
  // «Coach» (TASK-491 part C): its page over the list, «‹» back to it.
  const [coaching, setCoaching] = useState(false);
  // «Table» (TASK-506 A): the key of the plan shown as a table.
  const [tableOf, setTableOf] = useState<string | null>(null);
  const page = {
    paddingTop: insets.top + space.lg,
    paddingBottom: insets.bottom + space.lg,
  };
  const today = new Date();

  if (coaching) {
    return (
      <View style={[styles.coach, page]} testID="gym-coach">
        <CoachPage onBack={() => setCoaching(false)} fetchFn={fetchFn} />
      </View>
    );
  }

  const tabled = plans.find((one) => one.key === tableOf);
  if (tabled?.program != null) {
    return (
      <View style={[styles.screen, page]} testID="gym-plan-table">
        <PlanTable
          name={tabled.name}
          program={tabled.program}
          today={today}
          onBack={() => setTableOf(null)}
          onWeeks={() => {
            setTableOf(null);
            setEditing({ key: tabled.key, at: "weeks" });
          }}
        />
      </View>
    );
  }

  if (editing !== null) {
    const plan = plans.find((one) => one.key === editing.key) ?? null;
    return (
      <View style={[styles.screen, page]} testID="gym-plan">
        <GymPlanWizard
          plan={plan}
          startAt={plan === null ? "goal" : editing.at}
          onSave={(draft) => {
            keep(plan === null ? null : plan.key, draft);
            leave();
          }}
          onDelete={
            plan === null
              ? undefined
              : () => {
                  drop(plan.key);
                  leave();
                }
          }
          onClose={() => (startNew && plans.length === 0 ? onClose() : leave())}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, page]} testID="gym-plans">
      <View style={styles.top}>
        <Text style={styles.title} accessibilityRole="header">
          {t("My plans")}
        </Text>
        <Pressable
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("Close")}
          testID="gym-plans-close"
        >
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        <Pressable
          style={({ pressed }) => [styles.plan, pressed && styles.pressed]}
          onPress={() => setCoaching(true)}
          accessibilityRole="button"
          testID="gym-plans-coach"
        >
          <View style={styles.planText}>
            <Text style={styles.name}>{t("Coach")}</Text>
            <Text style={gymStyles.muted}>{t("Based on your last 4 weeks")}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        {plans.map((plan) =>
          plan.program != null ? (
            <ProgramCard
              key={plan.key}
              plan={plan}
              program={plan.program}
              today={today}
              done={done}
              language={language}
              onEdit={(at) => setEditing({ key: plan.key, at })}
              onTable={() => setTableOf(plan.key)}
              onAdapt={(on) =>
                keep(plan.key, {
                  name: plan.name,
                  days: plan.days,
                  items: plan.items,
                  program: withAdapt(plan.program!, on),
                })
              }
            />
          ) : (
            <Pressable
              key={plan.key}
              style={({ pressed }) => [styles.plan, pressed && styles.pressed]}
              onPress={() => setEditing({ key: plan.key, at: "plan" })}
              accessibilityRole="button"
              testID="gym-plan-row"
            >
              <View style={styles.planText}>
                <Text style={styles.name}>{plan.name}</Text>
                <Text style={gymStyles.muted}>
                  {`${planLine(plan)} · ${t("always the same")}`}
                </Text>
                {plan.refused !== undefined && (
                  <RefusedPlan full={plan.refused === "full"} />
                )}
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ),
        )}
      </ScrollView>
      {plans.length < MAX_PLANS && (
        <Pressable
          style={({ pressed }) => [
            plans.length === 0 ? styles.newFirst : styles.newMore,
            pressed && styles.pressed,
          ]}
          onPress={() => setEditing({ key: "new", at: "goal" })}
          accessibilityRole="button"
          testID="gym-plan-new"
        >
          <Text style={plans.length === 0 ? styles.newFirstText : styles.newMoreText}>
            {`+  ${t("New guided plan")}`}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/** A plan the API refused (TASK-704): before, nothing said that it was kept
 * only on this phone. Never for a network that is not there. */
function RefusedPlan({ full }: { full: boolean }) {
  return (
    <Text style={styles.refused} testID="gym-plan-refused">
      {full
        ? t("You already have 20 plans: delete one to add this.")
        : t(
            "Only on this phone: your account couldn't save this plan. Touch «Edit», check its days and save it again.",
          )}
    </Text>
  );
}

/** A plan with weeks: its name, the week it is in and the cycle as
 * dashes, this week's workouts on their days (today ringed), «Edit»,
 * «Weeks» and «Table». */
function ProgramCard({
  plan,
  program,
  today,
  done,
  language,
  onEdit,
  onTable,
  onAdapt,
}: {
  plan: KeptPlan;
  program: GymProgram;
  today: Date;
  /** This week of the gym calendar; null without an account (TASK-506 C). */
  done: WeekDone | null;
  language: Language;
  onEdit: (at: WizardStep) => void;
  /** «Table»: the whole plan on one page (TASK-506 A). */
  onTable: () => void;
  /** «Adapts to how it went» turned on or off (TASK-488). */
  onAdapt: (on: boolean) => void;
}) {
  const where = cycleWeekOf(program, today);
  const week = where?.week ?? 1;
  const sessions = sessionsOfWeek(program, week, where?.cycle ?? 0);
  const todayDay = isoDay(today);
  // The next workout, and how many of this week's are done (TASK-506 C).
  const coming = nextWorkout(program, today, done?.worked.has(todayDay) ?? false);
  const thisWeek = done === null ? null : doneOfWeek(program, plan.name, done, today);
  // ↑ = ↓ under the days the answers moved (TASK-488, the mockup H3).
  const marked = sessions.some((one) => markOf(program, one.day) !== null);
  // A, B, C… for the gym's days, A and B for the bodyweight ones, as the
  // guide writes them (`dayLetter`); a run or an outing day has its sport's
  // line sign, null in the map (TASK-510; the run's emoji since TASK-506 D,
  // «RUN» before, and outing and bodyweight days fell into the gym's
  // letters as «@», one before «A»).
  const letters = new Map(
    program.sessions.map((session) => [
      session.day,
      isRunDay(session) || session.outing !== undefined
        ? null
        : dayLetter(program.sessions, session.day),
    ]),
  );
  return (
    <View style={styles.program} testID="gym-plan-program">
      <View style={styles.programTop}>
        {where !== null ? (
          <Text style={styles.badge}>{t("In progress").toUpperCase()}</Text>
        ) : (
          <Text style={styles.badgeQuiet}>
            {t("From {day}", { day: program.starts_on.split("-").reverse().join("/") })}
          </Text>
        )}
        {program.weeks > 1 && (
          <Text style={gymStyles.muted}>
            {t("Week {n} of {total}", {
              n: String(week),
              total: String(program.weeks),
            })}
          </Text>
        )}
      </View>
      <View style={styles.planText}>
        <Text style={styles.programName}>{plan.name}</Text>
        <Text style={gymStyles.muted}>
          {/* Those of its week: the race's day is of its own week only. */}
          {planLine(
            {
              days: program.sessions.map((one) => one.day).sort((a, b) => a - b),
              items: [],
            },
            false,
          )}
        </Text>
        {thisWeek !== null && thisWeek.total > 0 && (
          <Text style={gymStyles.muted} testID="gym-plan-done">
            {t("This week: {done} of {total} done", {
              done: String(thisWeek.done),
              total: String(thisWeek.total),
            })}
          </Text>
        )}
        {plan.refused !== undefined && <RefusedPlan full={plan.refused === "full"} />}
      </View>
      {program.weeks > 1 && (
        <View style={styles.dashes} accessibilityElementsHidden>
          {Array.from({ length: program.weeks }, (_, i) => (
            <View
              key={i}
              style={[
                styles.dash,
                i < week - 1 && styles.dashDone,
                i === week - 1 && where !== null && styles.dashNow,
              ]}
            />
          ))}
        </View>
      )}
      <View style={styles.days}>
        {WEEK_DAYS.map((day, index) => {
          const number = index + 1;
          const session = sessions.find((one) => one.day === number);
          const isToday = number === todayDay && where !== null;
          return (
            <View key={day} style={styles.dayColumn}>
              <Text style={[styles.dayName, isToday && styles.dayNameToday]}>
                {t(day).slice(0, 1)}
              </Text>
              {session !== undefined ? (
                <View
                  style={[
                    styles.dayDot,
                    session.run !== undefined && styles.dayDotRun,
                    number < todayDay && where !== null && styles.dayDotPast,
                    isToday && styles.dayDotToday,
                  ]}
                  accessibilityLabel={`${t(day)}: ${session.name}`}
                >
                  {session.run !== undefined || session.outing !== undefined ? (
                    <SportIcon
                      activity={MARK_OF[sportOfSession(session)]}
                      size={fontSize.small}
                      tint={
                        number < todayDay && where !== null
                          ? color.onAccent
                          : color.runDay
                      }
                    />
                  ) : (
                    <Text
                      style={[
                        styles.dayLetter,
                        session.run !== undefined && styles.dayLetterRun,
                        number < todayDay && where !== null && styles.dayLetterPast,
                      ]}
                    >
                      {letters.get(number) ?? "•"}
                    </Text>
                  )}
                </View>
              ) : (
                <View style={styles.dayEmpty} />
              )}
              {marked && (
                <Text
                  style={styles.dayMark}
                  testID={`gym-plan-mark-${number}`}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                >
                  {session === undefined ? " " : (markOf(program, number) ?? " ")}
                </Text>
              )}
            </View>
          );
        })}
      </View>
      {marked && (
        <Text style={gymStyles.muted}>
          {t("↑ one step more · = the same · ↓ one step back")}
        </Text>
      )}
      {coming !== null && (
        <NextWorkout
          program={program}
          coming={coming}
          now={today}
          language={language}
        />
      )}
      <View style={styles.adapt}>
        <View style={styles.planText}>
          <Text style={styles.adaptTitle}>{t("Adapts to how it went")}</Text>
          <Text style={gymStyles.muted}>
            {t("Off: no question at the end, the weeks grow as planned.")}
          </Text>
        </View>
        <Switch
          value={adapts(program)}
          onValueChange={onAdapt}
          accessibilityLabel={t("Adapts to how it went")}
          testID="gym-plan-adapt"
        />
      </View>
      <View style={gymStyles.row}>
        <Pressable
          style={({ pressed }) => [styles.ghost, pressed && styles.pressed]}
          onPress={() => onEdit("plan")}
          accessibilityRole="button"
          testID="gym-plan-edit"
        >
          <Text style={styles.ghostText}>{t("Edit")}</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.ghost, pressed && styles.pressed]}
          onPress={() => onEdit("weeks")}
          accessibilityRole="button"
          testID="gym-plan-weeks"
        >
          <Text style={styles.ghostText}>{t("Weeks")}</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.ghost, pressed && styles.pressed]}
          onPress={onTable}
          accessibilityRole="button"
          testID="gym-plan-table-open"
        >
          <Text style={styles.ghostText}>{t("Table")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const DOT = 32;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    gap: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: color.background,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  // The Coach's page keeps its own side margins.
  coach: {
    flex: 1,
    backgroundColor: color.background,
  },
  title: {
    color: color.text,
    fontSize: 28,
    lineHeight: 33,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.5,
  },
  list: {
    gap: space.md,
    paddingBottom: space.lg,
  },
  plan: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE,
    padding: space.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  planText: {
    flex: 1,
    gap: space.xs,
  },
  chevron: {
    color: color.textFaint,
    fontSize: fontSize.heading,
  },
  pressed: {
    opacity: 0.7,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  program: {
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.sheet,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  programTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badge: {
    ...font.label,
    color: color.onAccent,
    backgroundColor: color.accent,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  badgeQuiet: {
    ...font.label,
    color: color.textMuted,
  },
  programName: {
    color: color.text,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: fontWeight.bold,
  },
  dashes: {
    flexDirection: "row",
    gap: 6,
  },
  dash: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: color.surfaceRaised,
  },
  dashDone: {
    backgroundColor: color.accent,
  },
  dashNow: {
    backgroundColor: color.accent,
    opacity: 0.55,
  },
  days: {
    flexDirection: "row",
  },
  dayColumn: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
  },
  dayName: {
    ...font.detail,
    color: color.textMuted,
  },
  dayNameToday: {
    color: color.text,
    fontWeight: fontWeight.bold,
  },
  dayDot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: color.border,
  },
  dayDotPast: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  dayDotToday: {
    borderWidth: 2,
    borderColor: color.accent,
  },
  dayEmpty: {
    width: DOT,
    height: DOT,
  },
  dayLetter: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
  dayDotRun: {
    borderColor: color.runDay,
  },
  dayLetterRun: {
    color: color.runDay,
    fontSize: fontSize.label,
  },
  dayLetterPast: {
    color: color.onAccent,
  },
  dayMark: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
  adapt: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  refused: {
    ...font.small,
    color: color.error,
  },
  adaptTitle: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  ghost: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  ghostText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  close: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: MIN_TAP_SIZE / 2,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  closeText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  newFirst: {
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  newFirstText: {
    color: color.onAccent,
    fontSize: 17,
    fontWeight: fontWeight.bold,
  },
  newMore: {
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  newMoreText: {
    color: color.text,
    fontSize: 17,
    fontWeight: fontWeight.bold,
  },
});
