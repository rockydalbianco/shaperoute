import {
  type GymPlan,
  type GymPlanGoal,
  type GymPlanMode,
  type GymPlanRunner,
  type GymPlanSession,
  type GymPlanTarget,
  type GymProgram,
  MAX_GYM_PROGRAM_ITEMS as MAX_PROGRAM_ITEMS,
} from "@shaperoute/shared-types";
import { type ReactNode, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { t, tLater, tPlural } from "../i18n";
import { appLanguage } from "../i18n/language";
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
import { BackButton } from "../ui/BackButton";
import { CloseButton } from "../ui/CloseButton";
import { SectionHeader } from "../ui/SectionHeader";
import { useUnits } from "../units/useUnits";
import {
  BODYWEIGHT_GOALS,
  EQUIPMENT_OPTIONS,
  type Equipment,
  equipmentOf,
  isBodyweightDay,
} from "./bodyweight";
import { exerciseName } from "./catalog";
import { MAX_NAME } from "./ExercisePicker";
import { WEEK_DAYS } from "./planLimits";
import {
  CYCLE_WEEKS,
  isoDate,
  programDays,
  programItemCount,
  programOfPlan,
} from "./program";
import {
  canStartOn,
  draftOf,
  endsTurns,
  numberInDraft,
  openedPlan,
  type OpenedPlan,
  type PlanDraft,
  settled,
  type SettledPlan,
  weeksByHand,
  weekToChange,
  withLaterDate,
  withNearerTarget,
  withoutWeek,
  withWeek,
} from "./planDraft";
import {
  inBothTurns,
  keptOnDays,
  type OUTING_DOORS,
  outingDaysOn,
  withEdits,
} from "./planWizardDays";
import {
  isGuidesTurn,
  cycleWeeks,
  dayLetter,
  emptyProgram,
  isRunDay,
  RUN_NAMES,
  GOALS,
  goalOf,
  type Naming,
  proposeProgram,
  withCycle,
  withDays,
} from "./proposal";
import {
  countsFor,
  DOOR_CHOSEN,
  DOOR_COUNTS,
  MIN_PLAN_SPORTS,
  PLAN_SPORTS,
  type PlanSport,
  proposalKey,
  type SportCounts,
  MARK_OF,
  planSportWord,
  SportsDoor,
  sportOfSession,
  sportsOf,
  spreadDays,
} from "./SportsDoor";
import { outingName, outingTitle } from "./outingDay";
import { OutingDayEditor } from "./OutingDayEditor";
import { planReminderOn, setPlanReminder } from "./planReminder";
import { planWeightStep } from "./planUnits";
import {
  exampleItems,
  hasGym,
  minutesOf,
  nextMonday,
  weekCaption,
  weekHeight,
  withAdaptOf,
  withoutRunnerIfNoRuns,
} from "./planWizardWeeks";
import {
  MAX_TARGET_DAYS,
  sportDays,
  targetPlan,
  type TargetPlan,
  type TargetPlanAnswers,
  type UnnamedDay,
} from "./targetPlan";
import {
  type Aim,
  aimText,
  firstAim,
  isEndurance,
  TargetGoalPage,
  TargetLadder,
  TargetLevelPage,
  targetSportOf,
  TargetWhenPage,
  TooShortWarning,
  useLastMonthBest,
  type When,
} from "./TargetSteps";
import { SHAPE_PLANS_ON } from "./shapePlansOn";
import { roundClimb, roundDistance } from "./targetWeeks";
import { runDistanceText, runTitle } from "./runDay";
import {
  DEFAULT_RUNNER,
  LEVELS,
  raceText,
  referenceText,
  runFor,
  withRunner,
} from "./runPace";
import { RunnerPaces, RunnerQuestions } from "./RunnerStep";
import { RunDayEditor } from "./RunDayEditor";
import { SessionEditor } from "./SessionEditor";

/** What the guide saves: a plan with its weeks. */
export type WizardDraft = {
  name: string;
  days: number[];
  items: [];
  program: GymProgram;
};

/** The sports of the door whose days are days out (TASK-461 B and C). */
type OutingDoor = (typeof OUTING_DOORS)[number];

/** What a plan with a target keeps of the program made for its other days. */
type TargetBase = TargetPlanAnswers["base"];

/** YYYY-MM-DD as a day on the phone's calendar. */
function dayOf(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** The guide's steps (the user's flow of 2026-11-10). */
export type WizardStep =
  | "door"
  | "target"
  | "level"
  | "goal"
  | "days"
  | "runner"
  | "when"
  | "plan"
  | "weeks"
  | "ready";
const STEPS: readonly WizardStep[] = ["goal", "days", "plan", "weeks", "ready"];
/** With run days, «How do you run today?» comes after the days (TASK-452). */
const STEPS_WITH_RUNS: readonly WizardStep[] = [
  "goal",
  "days",
  "runner",
  "plan",
  "weeks",
  "ready",
];

/** The modes of the weeks, in the guide's order. */
const MODES: readonly { mode: GymPlanMode; title: string; line: string }[] = [
  {
    mode: "load",
    title: tLater("More load each week"),
    line: tLater("{weight}, the last week lighter to recover"),
  },
  {
    mode: "reps",
    title: tLater("More reps each week"),
    line: tLater("10, 11, 12, then more weight and back to 10"),
  },
  {
    mode: "alternate",
    title: tLater("Weeks A / B in turn"),
    line: tLater("Other exercises every other week"),
  },
  {
    mode: "same",
    title: tLater("Always the same"),
    line: tLater("As before: one week that repeats"),
  },
];

/** The modes of a plan without the gym (TASK-461 A2): no kg to add, so
 * the reps and seconds grow («Di più ogni settimana»). */
const BODY_MODES: readonly { mode: GymPlanMode; title: string; line: string }[] = [
  {
    mode: "reps",
    title: tLater("More each week"),
    line: tLater("+1 rep, +5 s held; week {n} lighter"),
  },
  ...MODES.filter((one) => one.mode === "alternate" || one.mode === "same"),
];

/** «Get back in shape»: the beginner's pace and long run at first. */
const FIT_RUNNER: GymPlanRunner = {
  pace_10k_s: LEVELS[0].pace10kS,
  long_m: LEVELS[0].longM,
};

/** How the owner of a plan kept runs, when it was never asked: the long run
 * the plan has. Undefined without one. */
function ownRunner(program: GymProgram | null): GymPlanRunner | undefined {
  const long = program?.sessions.filter((one) => one.run?.kind === "long").at(-1)?.run;
  const { pace_10k_s } = DEFAULT_RUNNER;
  return long?.distance_m !== undefined
    ? { pace_10k_s, long_m: long.distance_m }
    : long?.duration_s !== undefined
      ? { pace_10k_s, long_s: long.duration_s }
      : undefined;
}

/** A target as it reads: «21.1 km», «1000 m». */
function targetText(target: GymPlanTarget): string {
  return aimText({
    kind: target.climb_m !== undefined ? "climb" : "distance",
    metres: target.climb_m ?? target.distance_m ?? 0,
  });
}

/** `after`, with the runs `before` had not as long as `runner` says. */
function withRunsFitted(
  before: GymProgram,
  after: GymProgram,
  runner: GymPlanRunner | undefined,
): GymProgram {
  const had = new Set(before.sessions.map((one) => one.run));
  return runner === undefined
    ? after
    : {
        ...after,
        sessions: after.sessions.map((one) =>
          one.run === undefined || had.has(one.run)
            ? one
            : { ...one, run: runFor(one.run, runner) },
        ),
      };
}

/** Week B once it is gone, among the numbers of the weeks by hand. */
const WEEK_B = 0;

/** «rest 90 s», «rest 3 min». */
function restLabel(seconds: number): string {
  return seconds >= 120 && seconds % 60 === 0
    ? t("rest {n} min", { n: String(seconds / 60) })
    : t("rest {n} s", { n: String(seconds) });
}

/**
 * «New plan», step by step (the user's choices of 2026-11-10, the mockup
 * «Schede palestra guidate»): the goal, the days of the week, the plan
 * ready with a workout a day to retouch, how the weeks change, the name and
 * the first day. Each step asks one thing and has its answer chosen
 * already: «Continue» all the way makes a good plan. A plan already made
 * opens on its workouts («Edit») or its weeks («Weeks»). A plan copied
 * from a post (TASK-485, «Use this plan») opens on the last step, the name
 * and the first day, after «How do you run today?» when it has runs.
 */
export function GymPlanWizard({
  plan,
  startAt = "goal",
  copied = false,
  onSave,
  onDelete,
  onClose,
}: {
  /** The plan changed; null for a new one. */
  plan: GymPlan | null;
  startAt?: WizardStep;
  /** `plan` is a copy, not one's own yet: only its last steps. */
  copied?: boolean;
  onSave: (draft: WizardDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const language = appLanguage();
  // The runs in km or mi, as «Settings» says (TASK-560 A).
  const units = useUnits();
  const naming: Naming = { t, language };
  const today = new Date();
  // The plan as it was opened: null for a new one (planDraft.ts).
  const [opened] = useState<OpenedPlan | null>(() =>
    plan === null ? null : openedPlan(programOfPlan(plan, today), copied),
  );
  const kept = opened?.program ?? null;
  // A new plan opens on «What do you want to train?» (TASK-461 A2).
  const withDoor = plan === null && startAt === "goal";
  // A copy's run days ask for its new owner's paces first (TASK-485).
  const copiedRuns = copied && kept !== null && kept.sessions.some(isRunDay);
  const [step, setStep] = useState<WizardStep>(
    withDoor ? "door" : copied ? (copiedRuns ? "runner" : "ready") : startAt,
  );
  const [goal, setGoal] = useState<GymPlanGoal>(kept?.goal ?? "muscle");
  // The sports of the plan: chosen at the door, one or more (TASK-506 B;
  // at least two before), in the order chosen: the first with a distance
  // leads to the target, the others keep fit (2026-11-12, «Più d'uno»); a
  // plan kept has those of its days.
  const keptSports: PlanSport[] = kept === null ? [] : sportsOf(kept.sessions);
  const [sports, setSports] = useState<PlanSport[]>(
    kept === null ? [...DOOR_CHOSEN] : keptSports,
  );
  const firstDays = kept === null ? spreadDays(DOOR_CHOSEN, DOOR_COUNTS) : null;
  const keptDaysOf = (sport: PlanSport): number[] =>
    kept?.sessions
      .filter((one) => sportOfSession(one) === sport)
      .map((one) => one.day) ?? [];
  const [days, setDays] = useState<number[]>(firstDays?.gym ?? keptDaysOf("gym"));
  // The bodyweight days (TASK-461 A2) and what one has for them.
  const [bodyDays, setBodyDays] = useState<number[]>(
    firstDays?.body ?? keptDaysOf("body"),
  );
  // Those of the program, until the days are given again (planDraft.ts).
  const [bodyDaysOf, setBodyDaysOf] = useState<readonly number[]>(bodyDays);
  const [equipment, setEquipment] = useState<Equipment>(
    kept === null ? "none" : equipmentOf(kept),
  );
  // The run days (TASK-433 C).
  const [runDays, setRunDays] = useState<number[]>(firstDays?.run ?? keptDaysOf("run"));
  // The days of the other sports with a distance (TASK-461 B and C).
  const [moreDays, setMoreDays] = useState<Record<OutingDoor, number[]>>({
    walk: firstDays?.walk ?? keptDaysOf("walk"),
    bike: firstDays?.bike ?? keptDaysOf("bike"),
    swim: firstDays?.swim ?? keptDaysOf("swim"),
    mountain: firstDays?.mountain ?? keptDaysOf("mountain"),
  });
  // The target (TASK-461 B and C): of the first sport chosen with a
  // distance; a run keeps fit at first, as before, the others lead to the
  // second distance offered (10 km, 15 km, 60 km, 2 km; 1000 m of climb).
  const targetDoor = withDoor ? (sports.find(isEndurance) ?? null) : null;
  const [paddle, setPaddle] = useState(false);
  const [pool, setPool] = useState(true);
  const [aims, setAims] = useState<Partial<Record<PlanSport, Aim>>>({
    run: { kind: "keepFit" },
  });
  // «A shape every run» (TASK-600, ADR-0466): off until chosen; kept only
  // toward a run of 5 km, 10 km or the half (targetPlan.ts).
  const [shapes, setShapes] = useState(false);
  const aim: Aim | null =
    targetDoor === null ? null : (aims[targetDoor] ?? firstAim(targetDoor, paddle));
  const targetSport = targetDoor === null ? null : targetSportOf(targetDoor, paddle);
  const keepFitRun = targetDoor === "run" && aim?.kind === "keepFit";
  const hasTarget = aim !== null && aim.kind !== "keepFit";
  const asksLevel = targetDoor !== null && !keepFitRun;
  const [level, setLevel] = useState<number | null>(null);
  const [levelTouched, setLevelTouched] = useState(false);
  const best = useLastMonthBest(
    targetSport ?? "run",
    aim?.kind === "climb",
    step === "level" || step === "target",
  );
  // Where one is today: written from the last month until changed by hand.
  const shownLevel =
    !levelTouched && best !== null
      ? aim?.kind === "climb"
        ? roundClimb(best.metres)
        : roundDistance(best.metres, targetSport ?? "run")
      : level;
  const [when, setWhen] = useState<When>({ ready: true });
  // The other days of a plan with a target: made at the days' step.
  const [others, setOthers] = useState<GymPlanSession[]>([]);
  const [baseShape, setBaseShape] = useState<TargetBase | null>(null);
  // The days as the guide last made them: what differs in the program was
  // changed by hand, and stays when a step is gone through again (TASK-704).
  const [made, setMade] = useState<GymPlanSession[]>([]);
  // The weeks really written by hand, as opened or on their page: never told
  // from the mode of the moment, whose week B is the guide's. And those of
  // them taken out by another goal, a target or fewer weeks: said on the last
  // page (TASK-704).
  const [byHand, setByHand] = useState<readonly number[]>(
    kept === null ? [] : weeksByHand(kept),
  );
  const [fallen, setFallen] = useState<readonly number[]>([]);
  // «Ricordamelo alle 8» (TASK-461 B): one for all the plans, on at first
  // for a new plan (the user's «Sì, alle 8» of 2026-11-11).
  const [remind, setRemind] = useState(withDoor || planReminderOn());
  // The run days of the plan that are not the target's.
  const keptRunDays = targetDoor === "run" && !keepFitRun ? [] : runDays;
  const [program, setProgram] = useState<GymProgram | null>(kept);
  const [writtenFor, setWrittenFor] = useState<PlanDraft["writtenFor"]>(
    kept === null ? {} : draftOf(kept, kept.starts_on).writtenFor,
  );
  // From nothing: the plan's workouts without exercises.
  const [scratch, setScratch] = useState(false);
  // What the program was proposed for: asked again when it changes.
  const [proposedFor, setProposedFor] = useState<string | null>(
    kept === null
      ? null
      : proposalKey(kept.goal ?? "muscle", equipmentOf(kept), keptSports),
  );
  const [tab, setTab] = useState(0);
  // The week written by hand, being changed; its workout shown.
  const [week, setWeek] = useState<number | null>(null);
  const [weekTab, setWeekTab] = useState(0);
  const [weeksChoice, setWeeksChoice] = useState<number>(
    kept === null || kept.weeks <= 2
      ? 4
      : // As many as a race has are too many without it.
        kept.target === undefined
        ? kept.weeks
        : 8,
  );
  const goalValues = goalOf(goal);
  const [name, setName] = useState(plan?.name ?? "");
  const monday = nextMonday(today);
  const todayIso = isoDate(today);
  const [startsOn, setStartsOn] = useState(
    (copied ? undefined : kept?.starts_on) ??
      (today.getDay() === 1 ? todayIso : isoDate(monday)),
  );
  // How the owner runs (TASK-452): asked only for a plan with run days.
  const [runner, setRunner] = useState<GymPlanRunner>(
    (copied ? kept?.runner : (kept?.runner ?? ownRunner(kept))) ??
      (goal === "fit" ? FIT_RUNNER : DEFAULT_RUNNER),
  );
  // The long run the runs were last fitted to: gone through again with the
  // same answer, each run stays as it is (TASK-704). Null: not fitted yet.
  const fitOf = (one: GymPlanRunner) => JSON.stringify([one.long_m, one.long_s]);
  const [fittedTo, setFittedTo] = useState<string | null>(
    kept === null || copied ? null : fitOf(runner),
  );
  // «Your paces», after «How do you run today?».
  const [paces, setPaces] = useState(false);
  const strength = sports.includes("gym") || sports.includes("body");
  const ownSteps: readonly WizardStep[] = withDoor
    ? [
        ...(targetDoor !== null ? (["target"] as const) : []),
        ...(asksLevel ? (["level"] as const) : []),
        ...(strength ? (["goal"] as const) : []),
        "days",
        ...(keptRunDays.length > 0 ? (["runner"] as const) : []),
        ...(hasTarget ? (["when"] as const) : []),
        "plan",
        ...(hasTarget ? [] : (["weeks"] as const)),
        "ready",
      ]
    : runDays.length > 0
      ? STEPS_WITH_RUNS
      : STEPS;
  // A copy: its paces when it has runs, then its name and first day.
  const copySteps: readonly WizardStep[] = copiedRuns ? ["runner", "ready"] : ["ready"];
  const guided = copied ? copySteps : ownSteps;
  const steps: readonly WizardStep[] = withDoor ? ["door", ...guided] : guided;
  const index = Math.max(0, steps.indexOf(step));
  // The door is before the steps: «Step 1 of 5» is the first after it.
  const counted = withDoor ? steps.slice(1) : steps;
  const stepNumber = counted.indexOf(step) + 1;

  /** The days of a sport of the plan. */
  function daysOf(sport: PlanSport): number[] {
    switch (sport) {
      case "gym":
        return days;
      case "body":
        return bodyDays;
      case "run":
        return runDays;
      default:
        return moreDays[sport];
    }
  }

  /** The days of each sport again, for the counts chosen. */
  function respread(chosen: readonly PlanSport[], counts: SportCounts) {
    const spread = spreadDays(chosen, counts);
    setDays(spread.gym);
    setBodyDays(spread.body);
    setRunDays(spread.run);
    setMoreDays({
      walk: spread.walk,
      bike: spread.bike,
      swim: spread.swim,
      mountain: spread.mountain,
    });
  }

  /** The days of every sport with `number` given to `sport` (or to none). */
  function moveDay(number: number, sport: PlanSport | undefined) {
    const without = (list: number[]) => list.filter((one) => one !== number);
    const withIt = (one: PlanSport, list: number[]) =>
      one === sport ? [...without(list), number] : without(list);
    setDays(withIt("gym", days));
    setBodyDays(withIt("body", bodyDays));
    setRunDays(withIt("run", runDays));
    setMoreDays({
      walk: withIt("walk", moreDays.walk),
      bike: withIt("bike", moreDays.bike),
      swim: withIt("swim", moreDays.swim),
      mountain: withIt("mountain", moreDays.mountain),
    });
  }

  function toggleSport(sport: PlanSport) {
    // In the order chosen: the first with a distance has the target.
    const chosen = sports.includes(sport)
      ? sports.filter((one) => one !== sport)
      : [...sports, sport];
    setSports(chosen);
    respread(chosen, countsFor(chosen));
  }

  /** `current` on the days chosen: each workout on its day while that is
   * its sport's; the runs added as long as the others' answers say. */
  function onDays(current: GymProgram, runs: number[]): GymProgram {
    if (kept !== null) {
      return withRunsFitted(
        current,
        keptOnDays(
          current,
          kept,
          (sport) => (sport === "run" ? runs : daysOf(sport)),
          naming,
          nameOfDay,
          bodyDaysOf,
        ),
        current.runner ?? runner,
      );
    }
    // In a new plan the guide makes the days out again after this; those of
    // the weeks by hand move with them.
    const { target, shapes: _shapes, ...plain } = current;
    const again: GymProgram =
      target === undefined
        ? plain
        : { ...plain, weeks: cycleWeeks(plain.mode, weeksChoice), custom: [] };
    const on = withDays(
      again,
      days,
      naming,
      runs,
      bodyDays,
      // A long hike of «Mountains» is a walk by its name.
      outingDaysOn(again, (sport) =>
        sport === "walk" ? [...moreDays.walk, ...moreDays.mountain] : daysOf(sport),
      ),
      bodyDaysOf,
    );
    return withRunsFitted(
      current,
      { ...on, sessions: on.sessions.filter((one) => one.outing === undefined) },
      current.runner,
    );
  }

  function proposed(): GymProgram {
    const forNow = proposalKey(goal, equipment, sports);
    if (program !== null && proposedFor === forNow) {
      return onDays(program, keptRunDays);
    }
    const proposal = proposeProgram({
      goal,
      days,
      runDays: keptRunDays,
      bodyDays,
      equipment,
      mode: program?.mode ?? (days.length > 0 ? "load" : "reps"),
      weeks: weeksChoice,
      startsOn,
      naming,
    });
    setProposedFor(forNow);
    const fresh = scratch ? emptyProgram(proposal, naming) : proposal;
    if (withDoor || program === null) {
      return fresh;
    }
    if (program.target?.sport !== "run") {
      // New runs, to be fitted to the answers.
      setFittedTo(null);
    }
    // A plan kept, with another goal: its days out and its target stay.
    const { target, shapes, weeks, runner: paced } = program;
    const stay = onDays(program, keptRunDays).sessions.filter(
      (one) =>
        one.outing !== undefined || (target?.sport === "run" && one.run !== undefined),
    );
    const again: GymProgram = {
      ...fresh,
      // On the day its weeks are counted from: `settled` moves them both.
      ...(target === undefined
        ? {}
        : { target, weeks, custom: [], starts_on: program.starts_on }),
      ...(shapes === undefined ? {} : { shapes }),
      ...(target?.sport === "run" && paced !== undefined ? { runner: paced } : {}),
      sessions: [
        ...fresh.sessions.filter((one) => !stay.some((other) => other.day === one.day)),
        ...stay,
      ].sort((a, b) => a.day - b.day),
    };
    return inBothTurns(again, stay);
  }

  /** The name of a day the guide makes: what it is and how much. */
  function nameOfDay(day: UnnamedDay): string {
    if (day.outing !== undefined) {
      return outingTitle(day.outing).slice(0, MAX_NAME);
    }
    return day.run !== undefined ? t(RUN_NAMES[day.run.kind]) : "";
  }

  /** The days of the sports with a distance that keep fit, in a new plan;
   * one kept has its own already. */
  function keepFitDays(): GymPlanSession[] {
    if (!withDoor) {
      return [];
    }
    return sports
      .filter((one) => isEndurance(one) && one !== "run" && one !== targetDoor)
      .flatMap((one) => {
        const sport = targetSportOf(one, false);
        return sportDays({
          aim: { sport, keepFit: true },
          level: null,
          pool,
          days: daysOf(one),
          nameOf: nameOfDay,
        });
      });
  }

  /** The plan with its target from the other days: or why not. */
  function targetResult(
    withOthers: GymPlanSession[],
    shape: TargetBase,
  ): TargetPlan | null {
    if (
      targetDoor === null ||
      targetSport === null ||
      aim === null ||
      aim.kind === "keepFit"
    ) {
      return null;
    }
    const on = when.ready ? {} : { on: when.on };
    try {
      return targetPlan({
        aim:
          aim.kind === "climb"
            ? { sport: "hike", climb_m: aim.metres, ...on }
            : { sport: targetSport, distance_m: aim.metres, ...on },
        level: shownLevel,
        pool,
        days: daysOf(targetDoor),
        others: withOthers,
        base: shape,
        startsOn: dayOf(startsOn),
        nameOf: nameOfDay,
        ...(SHAPE_PLANS_ON && shapes ? { shapes: "v1" as const } : {}),
      });
    } catch {
      return null;
    }
  }

  /** The program the guide made, with what was changed by hand before. */
  function putMade(fresh: GymProgram) {
    if (kept !== null) {
      // A plan kept has them already: its days are moved, not made again.
      putProgram(fresh);
      return;
    }
    const sessions = withEdits(fresh.sessions, made, program?.sessions ?? []);
    const outs = sessions.filter((one) => one.outing !== undefined);
    // «Weeks A / B» again, after a target that had no turns.
    const turns =
      fresh.mode === "alternate" && !fresh.custom.some((one) => one.week === 2)
        ? withCycle(fresh, fresh.mode, fresh.weeks, naming)
        : fresh;
    putProgram(inBothTurns({ ...turns, sessions }, outs));
    setMade(fresh.sessions);
  }

  /** The plan as it is now, and what it comes to: all that is shown of its
   * weeks and all that is saved is worked out there (planDraft.ts). */
  const draft: PlanDraft | null =
    program === null ? null : { program, startsOn, writtenFor, bodyDays: bodyDaysOf };
  const now = draft === null ? null : settled(draft, opened, todayIso);

  function change(next: PlanDraft) {
    setProgram(next.program);
    setStartsOn(next.startsOn);
    setWrittenFor(next.writtenFor);
  }

  /** `next` in the place of the program, whose weeks by hand it can leave. */
  function putProgram(next: GymProgram) {
    const there = new Set(next.custom.map((one) => one.week));
    const gone = byHand.filter((one) => !there.has(one));
    setFallen([...fallen, ...gone]);
    setByHand(byHand.filter((one) => there.has(one)));
    setProgram(next);
  }

  /** The target changed where its time is too short: nearer, or later. */
  function shortWarning() {
    const target = program?.target;
    if (draft === null || now === null || now.short === null || target === undefined) {
      return null;
    }
    const kind = target.climb_m !== undefined ? "climb" : "distance";
    const later =
      target.on !== undefined && target.on >= todayIso
        ? withLaterDate(draft, now)
        : null;
    return (
      <TooShortWarning
        aim={{ kind, metres: target.climb_m ?? target.distance_m ?? 0 }}
        short={now.short}
        onReach={(metres) => {
          change(withNearerTarget(draft, metres));
          if (targetDoor !== null) {
            setAims({ ...aims, [targetDoor]: { kind, metres } });
          }
        }}
        onMoveDate={
          later === null
            ? undefined
            : () => {
                change(later);
                setWhen({ ready: false, on: later.program.target?.on ?? "" });
              }
        }
      />
    );
  }

  /** The Sunday of the `weeks`-th week from the start. */
  function dateIn(weeks: number): string {
    const start = dayOf(startsOn);
    const mondayOf = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() - ((start.getDay() + 6) % 7),
    );
    return isoDate(
      new Date(
        mondayOf.getFullYear(),
        mondayOf.getMonth(),
        mondayOf.getDate() + (weeks - 1) * 7 + 6,
      ),
    );
  }

  function goOn() {
    setStep(steps[Math.min(steps.length - 1, index + 1)]);
  }

  function next() {
    switch (step) {
      case "door":
      case "goal":
      case "target":
        goOn();
        return;
      case "level":
        goOn();
        return;
      case "days": {
        const base = proposed();
        const withOthers = [...base.sessions, ...keepFitDays()].sort(
          (a, b) => a.day - b.day,
        );
        const shape: TargetBase = {
          mode: base.mode,
          step_kg: base.step_kg,
          ...(base.runner === undefined || keptRunDays.length === 0
            ? {}
            : { runner: base.runner }),
          ...(base.goal === undefined ? {} : { goal: base.goal }),
          ...(base.rest_s === undefined ? {} : { rest_s: base.rest_s }),
        };
        setOthers(withOthers);
        setBaseShape(shape);
        setBodyDaysOf(bodyDays);
        if (
          targetDoor !== null &&
          aim?.kind === "keepFit" &&
          !keepFitRun &&
          targetSport !== null
        ) {
          // To keep fit in a sport with a distance: its days as they are.
          const own = sportDays({
            aim: { sport: targetSport, keepFit: true },
            level: shownLevel,
            pool,
            days: daysOf(targetDoor),
            nameOf: nameOfDay,
          });
          putMade({
            ...base,
            sessions: [...withOthers, ...own].sort((a, b) => a.day - b.day),
          });
        } else {
          const result = hasTarget ? targetResult(withOthers, shape) : null;
          // Too short a time is said at «By when?»: until then the others.
          putMade(
            result?.kind === "plan"
              ? result.program
              : { ...base, sessions: withOthers },
          );
        }
        setTab(0);
        setPaces(false);
        goOn();
        return;
      }
      case "runner":
        if (!paces) {
          setPaces(true);
          return;
        }
        if (
          program !== null &&
          (fittedTo !== fitOf(runner) || (withDoor && program.runner === undefined))
        ) {
          const fitted = (sessions: GymPlanSession[]) =>
            withRunner({ ...program, sessions }, runner).sessions;
          setProgram(withRunner(program, runner));
          setMade(fitted(made));
          setOthers(fitted(others));
          setBaseShape(baseShape === null ? null : { ...baseShape, runner });
          setFittedTo(fitOf(runner));
        } else if (program !== null) {
          setProgram({ ...program, runner });
        }
        setPaces(false);
        goOn();
        return;
      case "when": {
        if (baseShape !== null) {
          const result = targetResult(others, baseShape);
          if (result?.kind === "plan") {
            putMade(result.program);
          }
        }
        setTab(0);
        goOn();
        return;
      }
      case "plan":
        if (hasTarget && name.trim() === "" && aim !== null) {
          setName(t("Toward {target}", { target: aimText(aim) }).slice(0, MAX_NAME));
        }
        goOn();
        return;
      case "weeks":
        if (name.trim() === "") {
          const count = program === null ? 0 : programDays(program).length;
          setName(
            tPlural(count, "{goal} · {count} day", "{goal} · {count} days", {
              goal: t(goalValues.title),
            }).slice(0, MAX_NAME),
          );
        }
        goOn();
        return;
      case "ready":
        if (now !== null) {
          const { program: started } = now;
          const named = name.trim().slice(0, MAX_NAME);
          setPlanReminder(remind);
          onSave({
            name: named,
            days: programDays(started),
            items: [],
            program: {
              ...withAdaptOf(withoutRunnerIfNoRuns(started), plan?.program),
            },
          });
        }
        return;
    }
  }

  function back() {
    if (week !== null) {
      setWeek(null);
      return;
    }
    if (step === "runner" && paces) {
      setPaces(false);
      return;
    }
    if (index === 0) {
      onClose();
      return;
    }
    setStep(steps[index - 1]);
  }

  const whenResult =
    step === "when" && baseShape !== null ? targetResult(others, baseShape) : null;
  // Too few weeks for the long day as it is now: the target or the date
  // first, as at «By when?» (TASK-704).
  const tooShort =
    (step === "plan" || step === "weeks" || step === "ready") &&
    now !== null &&
    now.short !== null;
  const canGoOn =
    step === "door"
      ? sports.length >= MIN_PLAN_SPORTS
      : step === "days"
        ? withDoor
          ? sports.every((sport) => daysOf(sport).length > 0) &&
            (targetDoor === null || daysOf(targetDoor).length <= MAX_TARGET_DAYS)
          : PLAN_SPORTS.some((sport) => daysOf(sport).length > 0)
        : tooShort && week === null
          ? false
          : step === "when"
            ? whenResult?.kind === "plan"
            : step === "plan"
              ? program !== null &&
                program.sessions.length > 0 &&
                program.sessions.every(
                  (one) =>
                    isRunDay(one) || one.outing !== undefined || one.items.length > 0,
                ) &&
                programItemCount(program) <= MAX_PROGRAM_ITEMS
              : step === "ready"
                ? name.trim() !== "" &&
                  program !== null &&
                  programItemCount(program) <= MAX_PROGRAM_ITEMS
                : true;
  const primaryLabel =
    step === "door"
      ? sports.length === 1
        ? t("Next · 1 chosen")
        : t("Next · {n} chosen", { n: String(sports.length) })
      : step === "runner"
        ? paces
          ? t("Looks good")
          : t("Make my paces")
        : step === "plan"
          ? t("Looks good")
          : step === "ready"
            ? t("Save plan")
            : week !== null
              ? t("Done")
              : t("Continue");

  let body: ReactNode = null;
  if (week !== null && draft !== null && now !== null) {
    body = weekPage(draft, now, week);
  } else if (step === "door") {
    body = <SportsDoor chosen={sports} onToggle={toggleSport} />;
  } else if (step === "target" && targetDoor !== null && aim !== null) {
    body = (
      <TargetGoalPage
        door={targetDoor}
        aim={aim}
        onAim={(one) => setAims({ ...aims, [targetDoor]: one })}
        paddle={paddle}
        onPaddle={setPaddle}
        pool={pool}
        onPool={setPool}
        shapes={shapes}
        onShapes={setShapes}
      />
    );
  } else if (step === "level" && targetSport !== null) {
    body = (
      <TargetLevelPage
        sport={targetSport}
        climb={aim?.kind === "climb"}
        level={shownLevel}
        onLevel={(one) => {
          setLevelTouched(true);
          setLevel(one);
        }}
        best={best}
      />
    );
  } else if (step === "when" && aim !== null) {
    body = (
      <TargetWhenPage
        aim={aim}
        when={when}
        onWhen={setWhen}
        result={whenResult}
        dateIn={dateIn}
        onReach={(metres) =>
          targetDoor !== null &&
          setAims({
            ...aims,
            [targetDoor]:
              aim.kind === "climb"
                ? { kind: "climb", metres }
                : { kind: "distance", metres },
          })
        }
      />
    );
  } else if (step === "goal") {
    body = goalPage();
  } else if (step === "days") {
    body = daysPage();
  } else if (step === "runner" && program !== null) {
    body = runnerPage(program);
  } else if (step === "plan" && program !== null) {
    body = planPage(program);
  } else if (step === "weeks" && program !== null && now !== null) {
    body = weeksPage(program, now);
  } else if (step === "ready" && program !== null && now !== null) {
    body = readyPage(program, now);
  }

  return (
    <View style={styles.wizard} testID="plan-wizard">
      <View style={styles.top}>
        {index === 0 && week === null ? (
          <CloseButton onPress={back} testID="wizard-back" />
        ) : (
          <BackButton onPress={back} testID="wizard-back" />
        )}
        <Text style={styles.stepLabel}>
          {(step === "door"
            ? t("New plan")
            : t("Step {n} of {total}", {
                n: String(stepNumber),
                total: String(counted.length),
              })
          ).toUpperCase()}
        </Text>
        <View style={styles.round} />
      </View>
      <View
        style={[styles.progress, step === "door" && styles.hidden]}
        accessibilityElementsHidden
      >
        {counted.map((one, i) => (
          <View
            key={one}
            style={[styles.segment, i < stepNumber && styles.segmentOn]}
          />
        ))}
      </View>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {body}
      </ScrollView>
      <Pressable
        style={({ pressed }) => [
          styles.primary,
          !canGoOn && styles.disabled,
          pressed && styles.pressed,
        ]}
        disabled={!canGoOn}
        onPress={week !== null ? () => setWeek(null) : next}
        accessibilityRole="button"
        testID="wizard-next"
      >
        <Text style={styles.primaryText}>{primaryLabel}</Text>
      </Pressable>
      {step === "goal" && week === null && (
        <Pressable
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          onPress={() => {
            setScratch(true);
            setProposedFor(null);
            setStep("days");
          }}
          accessibilityRole="button"
          testID="wizard-scratch"
        >
          <Text style={styles.linkText}>{t("I'll write the plan myself")}</Text>
        </Pressable>
      )}
      {/* In every step of a plan that is kept, not only the last one (the
          user's choice of 2026-11-23, «In ogni passo»). */}
      {onDelete !== undefined && plan !== null && (
        <Pressable
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          onPress={() =>
            Alert.alert(t("Delete “{name}”?", { name: plan.name }), undefined, [
              { text: t("Cancel"), style: "cancel" },
              { text: t("Delete"), style: "destructive", onPress: onDelete },
            ])
          }
          accessibilityRole="button"
          testID="plan-delete"
        >
          <Text style={[styles.linkText, styles.danger]}>{t("Delete plan")}</Text>
        </Pressable>
      )}
    </View>
  );

  function heading(title: string, line?: string) {
    return (
      <View style={styles.heading}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {line !== undefined && <Text style={styles.lead}>{line}</Text>}
      </View>
    );
  }

  function goalPage() {
    // Without the gym the goals are a bodyweight workout's (TASK-461 A2).
    const body = !sports.includes("gym") && sports.includes("body");
    return (
      <>
        {heading(
          t("What do you want to achieve?"),
          body
            ? t("Without weights you grow with reps and seconds.")
            : t("Sets, reps and rest come from here. You can change them later."),
        )}
        {GOALS.map((one) => {
          const on = one.goal === goal;
          const bodyValues = BODYWEIGHT_GOALS[one.goal];
          const values = body
            ? one.goal === "strength"
              ? `${bodyValues.sets} × ${bodyValues.reps} ${t("with the hardest exercises")} · ${restLabel(bodyValues.restS)}`
              : `${bodyValues.sets} × ${bodyValues.reps} · ${restLabel(bodyValues.restS)}`
            : `${one.main.sets} × ${one.main.reps} · ${restLabel(one.restS)}`;
          return (
            <Pressable
              key={one.goal}
              style={({ pressed }) => [
                styles.option,
                on && styles.optionOn,
                pressed && styles.pressed,
              ]}
              onPress={() => setGoal(one.goal)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              testID={`wizard-goal-${one.goal}`}
            >
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>{t(one.title)}</Text>
                <Text style={styles.optionLine}>
                  {one.goal === "fit" ? `${values} · ${t("to start with")}` : values}
                </Text>
              </View>
              <View style={[styles.tick, on && styles.tickOn]}>
                {on && <Text style={styles.tickText}>✓</Text>}
              </View>
            </Pressable>
          );
        })}
        {sports.includes("body") && (
          <>
            <SectionHeader title={t("What do you have?").toUpperCase()} />
            <View style={styles.counts}>
              {EQUIPMENT_OPTIONS.map((one) => {
                const on = one.equipment === equipment;
                return (
                  <Pressable
                    key={one.equipment}
                    style={({ pressed }) => [
                      styles.count,
                      styles.startChoice,
                      on && styles.optionOn,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setEquipment(one.equipment)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    testID={`wizard-equipment-${one.equipment}`}
                  >
                    <Text style={[styles.optionTitle, styles.centered]}>
                      {t(one.title)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.small}>
              {t("With the bar we add pull-ups, with the dip bars the dips.")}
            </Text>
          </>
        )}
      </>
    );
  }

  /** The sports a day of «Your week» goes round when touched: those of
   * the plan, a run always for a plan kept (as before TASK-461). */
  function roundOfDays(): PlanSport[] {
    return withDoor
      ? PLAN_SPORTS.filter((one) => sports.includes(one))
      : PLAN_SPORTS.filter((one) => one === "run" || sports.includes(one));
  }

  /** A day touched in «Your week»: to the next sport of the plan, then
   * rest. */
  function touchDay(number: number) {
    const round = roundOfDays();
    const now = round.findIndex((sport) => daysOf(sport).includes(number));
    moveDay(number, round[now + 1]);
  }

  /** «Gym», «Bodyweight», «Running» over a row of counts. */
  function sportLabel(sport: PlanSport): string {
    switch (sport) {
      case "gym":
        return t("Gym");
      case "body":
        return t("Bodyweight");
      case "run":
        return t("Running");
      case "walk":
        return t("Walking and hiking");
      case "bike":
        return t("Cycling");
      case "swim":
        return t("Swimming and paddling");
      case "mountain":
        return t("Mountains");
    }
  }

  function countRow(sport: PlanSport) {
    const run = isEndurance(sport);
    // A plan kept may have no run: «No» stays, as before TASK-461.
    const choices = run
      ? withDoor
        ? [1, 2, 3, 4]
        : [0, 1, 2, 3]
      : withDoor
        ? [1, 2, 3, 4]
        : [1, 2, 3, 4, 5];
    const current = daysOf(sport).length;
    return (
      <View key={sport}>
        <SectionHeader
          title={(withDoor || !run
            ? sportLabel(sport)
            : t("And running?")
          ).toUpperCase()}
        />
        <View style={styles.counts}>
          {choices.map((count) => {
            const on = current === count;
            return (
              <Pressable
                key={count}
                style={({ pressed }) => [
                  styles.count,
                  styles.countSmall,
                  on &&
                    (run
                      ? count === 0
                        ? styles.noRunsOn
                        : styles.runOn
                      : styles.optionOn),
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  const counts: SportCounts = {
                    gym: days.length,
                    body: bodyDays.length,
                    run: runDays.length,
                    walk: moreDays.walk.length,
                    bike: moreDays.bike.length,
                    swim: moreDays.swim.length,
                    mountain: moreDays.mountain.length,
                    [sport]: count,
                  };
                  respread(roundOfDays(), counts);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                testID={
                  sport === "run"
                    ? `wizard-runs-${count}`
                    : `wizard-count-${sport}-${count}`
                }
              >
                <Text
                  style={[styles.countTextSmall, count === 0 && !on && styles.muted]}
                >
                  {count === 0 ? t("No") : String(count)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  function daysPage() {
    const shown = [...days].sort((a, b) => a - b);
    const body = [...bodyDays].sort((a, b) => a - b);
    const runs = [...runDays].sort((a, b) => a - b);
    const split = proposeProgram({
      goal,
      days: shown,
      bodyDays: body,
      runDays: runs,
      equipment,
      mode: "same",
      weeks: 1,
      startsOn,
      naming,
    }).sessions;
    const sessions =
      program !== null &&
      proposedFor === proposalKey(goal, equipment, sports) &&
      !scratch
        ? onDays(program, runs).sessions
        : split;
    const strength = PLAN_SPORTS.filter(
      (one) =>
        (one === "gym" || one === "body") &&
        (sports.includes(one) || (one === "gym" && !withDoor && days.length > 0)),
    );
    return (
      <>
        {heading(
          withDoor ? t("How many days for each sport?") : t("How many days a week?"),
        )}
        {(strength.length > 0 || !withDoor ? strength : []).map(countRow)}
        {!withDoor && strength.length === 0 && countRow("gym")}
        {withDoor
          ? sports.filter(isEndurance).map(countRow)
          : roundOfDays().includes("run") && countRow("run")}
        <SectionHeader title={t("Your week").toUpperCase()} />
        <View style={styles.weekDays}>
          {WEEK_DAYS.map((day, i) => {
            const number = i + 1;
            const gym = days.includes(number) || bodyDays.includes(number);
            // A day of a sport with a distance (TASK-461 B, C) in the run's blue.
            const outdoor = sports.find(
              (one) => isEndurance(one) && daysOf(one).includes(number),
            );
            const run = runDays.includes(number) || outdoor !== undefined;
            const session = sessions.find((one) => one.day === number);
            const what = days.includes(number)
              ? t("Gym")
              : bodyDays.includes(number)
                ? t("Bodyweight")
                : outdoor !== undefined
                  ? sportLabel(outdoor)
                  : run
                    ? t("Run")
                    : t("Rest");
            return (
              <Pressable
                key={day}
                style={[
                  styles.weekDay,
                  gym && styles.weekDayOn,
                  run && styles.weekDayRun,
                ]}
                onPress={() => touchDay(number)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: gym ? true : run ? "mixed" : false }}
                accessibilityLabel={`${t(day)}: ${what}`}
                testID={`wizard-day-${number}`}
              >
                {run && !(gym && session !== undefined && !scratch) ? (
                  // The sport's line sign, in the run day's blue (TASK-510).
                  <SportIcon
                    activity={MARK_OF[outdoor ?? "run"]}
                    size={fontSize.body}
                    tint={color.runDay}
                  />
                ) : (
                  <Text
                    style={[
                      styles.weekDayText,
                      gym && styles.weekDayTextOn,
                      run && styles.weekDayTextRun,
                    ]}
                  >
                    {gym && session !== undefined && !scratch
                      ? dayLetter(sessions, number)
                      : t(day).slice(0, 2)}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.small}>
          {withDoor
            ? t("Already spread out, with rest in between. Touch a day to change it.")
            : t("Touch a day to change it: gym, run or rest.")}
        </Text>
        {sessions.length > 0 && !scratch && (
          <View style={styles.card}>
            <SectionHeader title={t("How the work is split").toUpperCase()} />
            {sessions.map((session) => (
              <View key={session.day} style={styles.splitRow}>
                {mark(sessions, session)}
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>
                    {session.run !== undefined
                      ? runTitle(session.run, units)
                      : session.name}
                  </Text>
                  <Text style={styles.optionLine}>{t(WEEK_DAYS[session.day - 1])}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </>
    );
  }

  /** The yellow letter of a day of the gym, «RUN» in its blue on a run
   * day. */
  function mark(sessions: GymPlanSession[], session: GymPlanSession) {
    return session.run !== undefined || session.outing !== undefined ? (
      <View style={styles.letterBox}>
        <SportIcon
          activity={MARK_OF[sportOfSession(session)]}
          size={fontSize.body}
          tint={color.runDay}
        />
      </View>
    ) : (
      <Text style={styles.letter}>{dayLetter(sessions, session.day)}</Text>
    );
  }

  function runnerPage(current: GymProgram) {
    if (paces) {
      const long =
        runner.long_m !== undefined
          ? runDistanceText(runner.long_m, units)
          : `${Math.round((runner.long_s ?? 0) / 60)} min`;
      return (
        <>
          {heading(
            t("Your paces"),
            t("From your {pace} over {race} and your long run of {long}.", {
              pace: referenceText(runner.pace_10k_s, units),
              race: raceText(units),
              long,
            }),
          )}
          <RunnerPaces runner={runner} sessions={current.sessions} />
        </>
      );
    }
    return (
      <>
        {heading(
          t("How do you run today?"),
          t("Two answers and the plan's paces are yours."),
        )}
        <RunnerQuestions runner={runner} onChange={setRunner} />
      </>
    );
  }

  function tabs(sessions: GymPlanSession[], shown: number, pick: (i: number) => void) {
    // More than four days: the tabs scroll sideways, each wide enough.
    const many = sessions.length > 4;
    const row = sessions.map((session, i) => {
      const on = i === shown;
      return (
        <Pressable
          key={session.day}
          style={[styles.tab, many && styles.tabWide, on && styles.tabOn]}
          onPress={() => pick(i)}
          accessibilityRole="tab"
          accessibilityState={{ selected: on }}
          testID={`wizard-tab-${i}`}
        >
          <Text style={[styles.tabText, on && styles.tabTextOn]}>
            {`${
              session.run !== undefined
                ? t("Run")
                : session.outing !== undefined
                  ? planSportWord(sportOfSession(session))
                  : dayLetter(sessions, session.day)
            } · ${t(WEEK_DAYS[session.day - 1])}`}
          </Text>
        </Pressable>
      );
    });
    return many ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist"
      >
        {row}
      </ScrollView>
    ) : (
      <View style={styles.tabs} accessibilityRole="tablist">
        {row}
      </View>
    );
  }

  function planPage(current: GymProgram) {
    const shown = Math.min(tab, current.sessions.length - 1);
    const session: GymPlanSession | undefined = current.sessions[shown];
    // What is changed is `current`; how it grows is as it would be saved.
    const shownAs = now?.program ?? current;
    return (
      <>
        {heading(
          scratch ? t("Your plan") : t("Here is your plan"),
          scratch
            ? t("Add the exercises of each day.")
            : !hasGym(current) && bodyDays.length > 0
              ? t("The whole body, {n} times a week. Touch an exercise to change it.", {
                  n: String(bodyDays.length),
                })
              : t("Ready to use. Touch an exercise to change it."),
        )}
        {aim !== null && hasTarget && <TargetLadder program={shownAs} aim={aim} />}
        {shortWarning()}
        {tabs(current.sessions, shown, setTab)}
        {session === undefined ? null : session.outing !== undefined ? (
          <OutingDayEditor
            day={session.day}
            outing={session.outing}
            program={shownAs}
            onChange={(outing) =>
              setProgram({
                ...current,
                sessions: current.sessions.map((one, i) =>
                  i === shown
                    ? { ...one, outing, name: nameOfDay({ ...one, outing }) }
                    : one,
                ),
              })
            }
          />
        ) : session.run !== undefined ? (
          <RunDayEditor
            run={session.run}
            mode={current.mode}
            weeks={shownAs.weeks}
            runner={current.runner}
            onChange={(run) =>
              setProgram({
                ...current,
                sessions: current.sessions.map((one, i) =>
                  i === shown ? { ...one, run, name: t(RUN_NAMES[run.kind]) } : one,
                ),
              })
            }
          />
        ) : (
          gymDay(current, shown, session)
        )}
      </>
    );
  }

  function gymDay(current: GymProgram, shown: number, session: GymPlanSession) {
    return (
      <>
        <TextInput
          style={styles.sessionName}
          value={session.name}
          onChangeText={(text) =>
            setProgram({
              ...current,
              sessions: current.sessions.map((one, i) =>
                i === shown ? { ...one, name: text.slice(0, MAX_NAME) } : one,
              ),
            })
          }
          accessibilityLabel={t("Workout name")}
          testID="wizard-session-name"
        />
        <SessionEditor
          key={`${shown}-${session.day}`}
          items={session.items}
          onChange={(items) =>
            setProgram({
              ...current,
              sessions: current.sessions.map((one, i) =>
                i === shown ? { ...one, items } : one,
              ),
            })
          }
        />
        {session.items.length > 0 && (
          <View style={styles.note}>
            <Text style={styles.noteText}>
              {`${t("About {n} minutes", {
                n: String(minutesOf(session, current.rest_s ?? goalValues.restS)),
              })} · ${restLabel(current.rest_s ?? goalValues.restS)}`}
            </Text>
            <Text style={styles.noteStrong}>
              {isBodyweightDay(session)
                ? equipment === "none"
                  ? t("No equipment")
                  : t(
                      EQUIPMENT_OPTIONS.find((one) => one.equipment === equipment)
                        ?.title ?? "",
                    )
                : t("Write the weight at the first workout")}
            </Text>
          </View>
        )}
      </>
    );
  }

  /** The heading of the weeks of a plan toward a target: where they lead. */
  function targetHeading(target: GymPlanTarget, weeks: number) {
    const climb = target.climb_m !== undefined;
    const n = String(weeks);
    return heading(
      t("Toward {target}", {
        target: targetText(target),
      }),
      climb
        ? t(
            "{n} weeks. The climb grows by a tenth, every 4th lighter, the last day is the trip.",
            { n },
          )
        : t(
            "{n} weeks. The long one grows by a tenth, every 4th lighter, the last day is the race.",
            { n },
          ),
    );
  }

  function weeksPage(made: GymProgram, { program: whole, byHand }: SettledPlan) {
    // The week of the race is the guide's own, not one by hand (TASK-704).
    const current: GymProgram =
      whole.mode === "alternate"
        ? whole
        : { ...whole, custom: whole.custom.filter((one) => byHand.includes(one.week)) };
    const length = current.weeks;
    // Toward a target the weeks climb to it: neither how they change nor how
    // many is a choice (the user's «sì, nascondili» of 2026-12-25, TASK-704).
    const target = current.target;
    // With the target still in the draft, its days taken off, it can come
    // back with them: until then no choice here would hold.
    const chosen = made.target === undefined;
    const counted = chosen && (current.mode === "load" || current.mode === "reps");
    // Without the gym: no kg, the reps and seconds grow (TASK-461 A2).
    const gym = hasGym(current);
    const lighterLast =
      (current.mode === "load" || (!gym && current.mode === "reps")) && length >= 3;
    const example = exampleItems(current);
    const lead =
      current.mode === "same"
        ? t("The same week, again and again.")
        : current.mode === "alternate"
          ? t("Two weeks in turn, again and again.")
          : gym
            ? t("A cycle of {n} weeks, then again with the new weights.", {
                n: String(length),
              })
            : t("A cycle of {n} weeks, then it starts again from where you got to.", {
                n: String(length),
              });
    return (
      <>
        {target === undefined
          ? heading(t("How do the weeks change?"), lead)
          : targetHeading(target, length)}
        {shortWarning()}
        <View style={styles.card}>
          <View style={styles.bars}>
            {Array.from({ length }, (_, i) => i + 1).map((number) => (
              <Pressable
                key={number}
                style={({ pressed }) => [styles.barColumn, pressed && styles.pressed]}
                onPress={() => {
                  setWeek(number);
                  setWeekTab(0);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${t("Week {n}", { n: String(number) })}, ${weekCaption(current, number)}`}
                testID={`wizard-week-${number}`}
              >
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.bar,
                      { height: `${Math.round(weekHeight(current, number) * 100)}%` },
                      lighterLast && number === length && styles.barLight,
                    ]}
                  />
                </View>
                <Text style={styles.barTitle}>
                  {t("Wk {n}", { n: String(number) })}
                </Text>
                <Text style={styles.barCaption} numberOfLines={1}>
                  {weekCaption(current, number)}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.small, styles.center]}>
            {!gym &&
            current.mode === "reps" &&
            example.reps !== undefined &&
            example.held !== undefined
              ? `${t("{a} and {b}, for example.", {
                  a: exerciseName(example.reps, language),
                  b: exerciseName(example.held, language),
                })} ${t("Touch a week to change it.")}`
              : t("Touch a week to change it.")}
          </Text>
        </View>
        {(!chosen ? [] : gym ? MODES : BODY_MODES).map((one) => {
          const on = one.mode === current.mode;
          return (
            <Pressable
              key={one.mode}
              style={({ pressed }) => [
                styles.option,
                on && styles.optionOn,
                pressed && styles.pressed,
              ]}
              onPress={() => putProgram(withCycle(made, one.mode, weeksChoice, naming))}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              testID={`wizard-mode-${one.mode}`}
            >
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>{t(one.title)}</Text>
                <Text style={styles.optionLine}>
                  {t(one.line, {
                    weight: planWeightStep(current.step_kg || 2.5),
                    n: String(length),
                  })}
                </Text>
              </View>
            </Pressable>
          );
        })}
        {counted && (
          <View style={styles.cycle}>
            <SectionHeader title={t("Weeks").toUpperCase()} />
            <View style={styles.counts}>
              {CYCLE_WEEKS.map((count) => {
                const on = count === length;
                return (
                  <Pressable
                    key={count}
                    style={[styles.count, styles.countSmall, on && styles.optionOn]}
                    onPress={() => {
                      setWeeksChoice(count);
                      putProgram(withCycle(made, made.mode, count, naming));
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    testID={`wizard-weeks-${count}`}
                  >
                    <Text style={styles.countTextSmall}>{count}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </>
    );
  }

  function weekPage(made: PlanDraft, comesTo: SettledPlan, number: number) {
    const current = comesTo.program;
    const written =
      comesTo.byHand.includes(number) || (current.mode === "alternate" && number === 2);
    // The week of the race too is as it will be saved; changed here, it is
    // by hand.
    const sessions = weekToChange(comesTo, number);
    const shown = Math.min(weekTab, Math.max(0, sessions.length - 1));
    const session = sessions[shown];
    function write(patch: Partial<GymPlanSession>) {
      const next = sessions.map((one, i) => (i === shown ? { ...one, ...patch } : one));
      change(withWeek(made, comesTo, number, next));
      if (number > 1) {
        const own = numberInDraft(made, comesTo, number);
        const ends = endsTurns(made, comesTo);
        setByHand(ends ? [own] : [...byHand.filter((one) => one !== own), own]);
        setFallen([
          ...fallen.filter((one) => one !== own),
          // One's own week B went with the turns: no week has its number now.
          ...(ends && !isGuidesTurn(made.program) ? [WEEK_B] : []),
        ]);
      }
    }
    return (
      <>
        {heading(
          t("Week {n}", { n: String(number) }),
          written ? t("Written by hand.") : weekCaption(current, number),
        )}
        {sessions.length > 0 && tabs(sessions, shown, setWeekTab)}
        {session !== undefined &&
          (session.run !== undefined ? (
            <RunDayEditor
              run={session.run}
              mode="same"
              weeks={1}
              oneWeek
              runner={current.runner}
              onChange={(run) => write({ run, name: t(RUN_NAMES[run.kind]) })}
            />
          ) : session.outing !== undefined ? (
            // A day out has no exercises (the API refuses them, TASK-704).
            <OutingDayEditor
              day={session.day}
              outing={session.outing}
              program={current}
              oneWeek
              onChange={(outing) =>
                write({ outing, name: nameOfDay({ ...session, outing }) })
              }
            />
          ) : (
            <SessionEditor
              key={`${number}-${shown}`}
              items={session.items}
              onChange={(items) => write({ items })}
            />
          ))}
        {comesTo.byHand.includes(number) && (
          <Pressable
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
            onPress={() => {
              change(withoutWeek(made, comesTo, number));
              setByHand(byHand.filter((one) => one !== number - comesTo.shift));
            }}
            accessibilityRole="button"
            testID="wizard-week-reset"
          >
            <Text style={styles.linkText}>{t("Back to the automatic week")}</Text>
          </Pressable>
        )}
      </>
    );
  }

  /** `current` as it starts on the day chosen; `made`, on its own: the
   * days it can start on are worked out from there. */
  function readyPage(made: GymProgram, comesTo: SettledPlan) {
    const { program: current, skipped } = comesTo;
    const mondayLabel = t("Monday {day}", { day: String(monday.getDate()) });
    const startToday = today.getDay() === 1;
    const lost = new Set(fallen).size + comesTo.lost;
    const choices = (
      startToday
        ? [{ iso: todayIso, label: t("Today") }]
        : [
            {
              iso: todayIso,
              label: t("Today, {day}", { day: t(WEEK_DAYS[(today.getDay() + 6) % 7]) }),
            },
            { iso: isoDate(monday), label: mondayLabel },
          ]
    ).filter(
      // Never a first day the plan cannot get to its date from (TASK-704).
      (one) => canStartOn(made, one.iso, opened, todayIso),
    );
    const starts = current.starts_on;
    if (!choices.some((one) => one.iso === starts)) {
      choices.unshift({ iso: starts, label: starts });
    }
    const modeLine =
      current.mode === "load"
        ? t("{weight} a week · the last one lighter", {
            weight: planWeightStep(current.step_kg),
          })
        : current.mode === "reps"
          ? t("A rep more each week")
          : current.mode === "alternate"
            ? t("Weeks A / B in turn")
            : t("Always the same");
    return (
      <>
        {heading(t("All set"))}
        {shortWarning()}
        {skipped.length > 0 && (
          <Text style={styles.small} testID="plan-race-skips">
            {t(
              "In the week of the race you skip: {workouts}. The day before the race is a rest day.",
              {
                workouts: skipped
                  .map((one) => {
                    // Without the distance of the first week in it.
                    const what =
                      one.outing === undefined ? one.name : t(outingName(one.outing));
                    return `${what} · ${t(WEEK_DAYS[one.day - 1])}`;
                  })
                  .join(", "),
              },
            )}
          </Text>
        )}
        {lost > 0 && (
          <Text style={styles.small} testID="plan-weeks-lost">
            {tPlural(
              lost,
              "{count} week you wrote by hand no longer fits in the plan and will not be saved.",
              "{count} weeks you wrote by hand no longer fit in the plan and will not be saved.",
            )}
          </Text>
        )}
        <SectionHeader title={t("Name").toUpperCase()} />
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          maxLength={MAX_NAME}
          placeholder={t("Plan name")}
          placeholderTextColor={color.textFaint}
          accessibilityLabel={t("Plan name")}
          testID="plan-name"
        />
        <SectionHeader title={t("It starts").toUpperCase()} />
        <View style={styles.counts}>
          {choices.map((one) => {
            const on = one.iso === starts;
            return (
              <Pressable
                key={one.iso}
                style={[styles.count, styles.startChoice, on && styles.optionOn]}
                onPress={() => setStartsOn(one.iso)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                testID={`wizard-start-${one.iso}`}
              >
                <Text style={styles.optionTitle}>{one.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.card}>
          <View style={styles.numbers}>
            {[
              { n: current.sessions.length, label: t("days a week") },
              { n: current.weeks, label: current.weeks === 1 ? t("week") : t("weeks") },
              {
                // Without the week of the race: nobody wrote it.
                n: programItemCount({
                  ...current,
                  custom: current.custom.filter(
                    (one) =>
                      current.target === undefined || comesTo.byHand.includes(one.week),
                  ),
                }),
                label: t("exercises"),
              },
            ].map((one, i) => (
              <View
                key={one.label}
                style={[styles.number, i === 1 && styles.numberMiddle]}
              >
                <Text style={styles.numberValue}>{one.n}</Text>
                <Text style={styles.small}>{one.label}</Text>
              </View>
            ))}
          </View>
          <View style={styles.summary}>
            {current.sessions.map((session) => (
              <View key={session.day} style={styles.summaryRow}>
                <Text style={styles.summaryKey}>{t(WEEK_DAYS[session.day - 1])}</Text>
                <Text style={styles.summaryValue} numberOfLines={1}>
                  {session.run !== undefined
                    ? runTitle(session.run, units)
                    : session.outing !== undefined
                      ? outingTitle(session.outing)
                      : `${dayLetter(current.sessions, session.day)} · ${session.name}`}
                </Text>
              </View>
            ))}
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>{t("Weeks")}</Text>
              <Text style={styles.summaryValue}>
                {current.target !== undefined
                  ? t("Toward {target}", { target: targetText(current.target) })
                  : modeLine}
              </Text>
            </View>
          </View>
        </View>
        {/* «Ricordamelo alle 8» (TASK-461 B): only on the plan's days. */}
        <Pressable
          style={({ pressed }) => [
            styles.option,
            remind && styles.optionOn,
            pressed && styles.pressed,
          ]}
          onPress={() => setRemind(!remind)}
          accessibilityRole="switch"
          accessibilityState={{ checked: remind }}
          testID="wizard-remind"
        >
          <View style={styles.optionText}>
            <Text style={styles.optionTitle}>{t("Remind me at 8")}</Text>
            <Text style={styles.optionLine}>{t("Only on the plan's days")}</Text>
          </View>
          <View style={[styles.tick, remind && styles.tickOn]}>
            {remind && <Text style={styles.tickText}>✓</Text>}
          </View>
        </Pressable>
      </>
    );
  }
}

const styles = StyleSheet.create({
  wizard: {
    flex: 1,
    gap: space.md,
  },
  centered: {
    textAlign: "center",
  },
  // The door comes before the steps: no bar of the steps over it.
  hidden: {
    opacity: 0,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  round: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: MIN_TAP_SIZE / 2,
  },
  stepLabel: {
    ...font.label,
    color: color.textMuted,
  },
  progress: {
    flexDirection: "row",
    gap: 6,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: color.surfaceRaised,
  },
  segmentOn: {
    backgroundColor: color.accent,
  },
  body: {
    gap: space.md,
    paddingTop: space.sm,
    paddingBottom: space.xl,
  },
  heading: {
    gap: space.xs,
    marginBottom: space.xs,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  lead: {
    ...font.body,
    color: color.textMuted,
  },
  option: {
    minHeight: MIN_TAP_SIZE + space.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  optionOn: {
    borderWidth: 2,
    borderColor: color.accent,
    backgroundColor: color.surfaceRaised,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    color: color.text,
    fontSize: 17,
    fontWeight: fontWeight.semibold,
  },
  optionLine: {
    ...font.small,
    color: color.textMuted,
  },
  tick: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: color.border,
    alignItems: "center",
    justifyContent: "center",
  },
  tickOn: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  tickText: {
    color: color.onAccent,
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
  counts: {
    flexDirection: "row",
    gap: space.sm,
  },
  count: {
    flex: 1,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  countSmall: {
    height: MIN_TAP_SIZE + space.xs,
  },
  startChoice: {
    height: MIN_TAP_SIZE + space.sm,
  },
  countText: {
    color: color.text,
    fontSize: 24,
    fontWeight: fontWeight.semibold,
  },
  countTextSmall: {
    color: color.text,
    fontSize: 17,
    fontWeight: fontWeight.semibold,
  },
  weekDays: {
    flexDirection: "row",
    gap: 6,
  },
  weekDay: {
    flex: 1,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: MIN_TAP_SIZE / 2,
    borderWidth: 1,
    borderColor: color.border,
  },
  weekDayOn: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  weekDayText: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  weekDayRun: {
    borderWidth: 2,
    borderColor: color.runDay,
  },
  weekDayTextRun: {
    color: color.runDay,
    fontSize: fontSize.label,
    fontWeight: fontWeight.bold,
  },
  runOn: {
    borderWidth: 2,
    borderColor: color.runDay,
    backgroundColor: color.surfaceRaised,
  },
  noRunsOn: {
    borderWidth: 2,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  muted: {
    color: color.textMuted,
  },
  weekDayTextOn: {
    color: color.onAccent,
    fontWeight: fontWeight.bold,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  center: {
    textAlign: "center",
  },
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  splitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingTop: space.sm,
  },
  /** The square of a run or outing day, its sign inside (TASK-510). */
  letterBox: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: color.surfaceRaised,
  },
  letter: {
    width: 36,
    height: 36,
    lineHeight: 36,
    textAlign: "center",
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: color.surfaceRaised,
    color: color.accent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  tabs: {
    flexDirection: "row",
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  tab: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  tabWide: {
    flex: 0,
    minWidth: 96,
    paddingHorizontal: space.md,
  },
  tabsScroll: {
    flexGrow: 0,
  },
  tabOn: {
    backgroundColor: color.surfaceRaised,
  },
  tabText: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  tabTextOn: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  sessionName: {
    ...font.cardTitle,
    color: color.text,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.xs,
  },
  note: {
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  noteText: {
    ...font.small,
    color: color.textMuted,
  },
  noteStrong: {
    ...font.small,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  bars: {
    flexDirection: "row",
    gap: space.sm,
  },
  barColumn: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
  },
  barTrack: {
    alignSelf: "stretch",
    height: 96,
    justifyContent: "flex-end",
  },
  bar: {
    borderRadius: radius.sm,
    backgroundColor: color.accent,
  },
  barLight: {
    backgroundColor: color.borderStrong,
  },
  barTitle: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  barCaption: {
    ...font.detail,
    color: color.textMuted,
  },
  cycle: {
    gap: space.sm,
  },
  input: {
    minHeight: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: 17,
  },
  numbers: {
    flexDirection: "row",
  },
  number: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
  },
  numberMiddle: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: color.surfaceRaised,
  },
  numberValue: {
    color: color.text,
    fontSize: 26,
    fontWeight: fontWeight.bold,
  },
  summary: {
    gap: space.sm,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderColor: color.surfaceRaised,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.md,
  },
  summaryKey: {
    ...font.small,
    color: color.textMuted,
  },
  summaryValue: {
    ...font.small,
    flexShrink: 1,
    color: color.text,
    textAlign: "right",
  },
  primary: {
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  primaryText: {
    color: color.onAccent,
    fontSize: 17,
    fontWeight: fontWeight.bold,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  linkText: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  danger: {
    color: color.error,
  },
});
