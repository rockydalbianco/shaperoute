import {
  type GymPlanSession,
  type GymPlanWeek,
  type GymProgram,
  MAX_GYM_PROGRAM_ITEMS,
} from "@shaperoute/shared-types";

import { t } from "../i18n";
import { bodyDaysIn, mended, withoutLostTarget } from "./planWizardDays";
import { DEFAULT_STEP_KG, programItemCount, sessionsOfWeek } from "./program";
import { dayLetter, isGuidesTurn, isGymDay } from "./proposal";
import {
  placedByHand,
  raceWeeksOf,
  sameValues,
  withLostRace,
  withoutRaceWeek,
  withRaceWeek,
} from "./raceWeek";
import { DEFAULT_RUNNER } from "./runPace";
import {
  dateOf,
  laterDate,
  reachIn,
  type TooShort,
  towardMetres,
  weeksUntil,
} from "./targetPlan";
import {
  distanceStep,
  isLightWeek,
  isTargetDay,
  leadingDay,
  type Ladder,
  ladderOf,
  longDayOf,
  MAX_TARGET_WEEKS,
  measureOf,
  raceOf,
  weeksNeeded,
} from "./targetWeeks";

/**
 * A plan being changed in the guide, and the one place where the plan to
 * save is made of it (TASK-704).
 *
 * The draft keeps the program in the weeks it had when it was opened or
 * made, with what was chosen since; nothing worked out from it is ever put
 * back in it. So the plan to save depends on the choices, never on the order
 * they were made in, and one taken back leaves no trace: `settled` counts
 * the weeks, moves those by hand, and puts the race on its day, each time
 * from the start. The page only calls these functions;
 * planDraft.sequences.test.ts tries them in thousands of orders.
 */
export type PlanDraft = {
  program: GymProgram;
  /** The first day chosen. */
  startsOn: string;
  /** What each week by hand was written toward, by its number in `program`:
   * for another long day, target or length it may not fit any more. */
  writtenFor: Readonly<Record<number, Ladder | null>>;
  /** Which days of `program` were made for bodyweight, the others without a
   * run or a day out for the gym. Not read from their exercises, which can
   * all be changed for others: it is what was chosen, and changes only with
   * the days. */
  bodyDays: readonly number[];
};

/** A plan as it was opened; null in its place for a new one. */
export type OpenedPlan = {
  /** What a draft of it begins with: the week the guide wrote for its race
   * is out, to be written again. */
  program: GymProgram;
  /** As it is kept, and as it is saved when nothing was changed. */
  asKept: GymProgram;
  /** Kept by an app of before, with the race on another day: it stays there
   * until its days, its weeks or its race change. */
  raceAside: boolean;
  /** Someone else's («Use this plan»), not kept yet. */
  copied: boolean;
};

/** What a draft comes to. */
export type SettledPlan = {
  program: GymProgram;
  /** Too few weeks for the long day: nothing to save yet. */
  short: TooShort | null;
  /** How many weeks by hand have no place in it any more. */
  lost: number;
  /** The workouts the week of the race has no room for. */
  skipped: GymPlanSession[];
  /** The weeks of it written by hand: that of the race is the guide's. */
  byHand: readonly number[];
  /** What to add to a week of the draft for its number here. */
  shift: number;
};

export function openedPlan(program: GymProgram, copied: boolean): OpenedPlan {
  const asKept = withLostRace(mended(program));
  const base = withoutRaceWeek(asKept);
  return {
    program: base,
    asKept,
    raceAside:
      base === asKept &&
      (raceWeeksOf(base).weeks.length > 0 || placedByHand(base).program !== base),
    copied,
  };
}

/** The draft a plan just opened, or just made, begins with. */
export function draftOf(program: GymProgram, startsOn: string): PlanDraft {
  const ladder = ladderOf(program);
  return {
    program,
    startsOn,
    writtenFor: Object.fromEntries(program.custom.map((one) => [one.week, ladder])),
    bodyDays: bodyDaysIn(program),
  };
}

/** The date `program` leads to, unless it is gone by on `today`: then it is
 * no date any more. */
function dateAhead(program: GymProgram, today: string): string | null {
  const on = program.target?.on;
  // YYYY-MM-DD: in the order of the days.
  return on === undefined || on < today ? null : on;
}

function sameLadder(a: Ladder | null | undefined, b: Ladder | null): boolean {
  return a?.start === b?.start && a?.goal === b?.goal;
}

/** Whether `program` leads where the plan opened did, from where it did. */
function leadsAsOpened(program: GymProgram, opened: OpenedPlan | null): boolean {
  return (
    opened !== null &&
    program.target?.on === opened.program.target?.on &&
    sameLadder(ladderOf(program), ladderOf(opened.program))
  );
}

/** The weeks of `program` from the first day `startsOn`. Toward a date,
 * those up to it; otherwise those its long day needs. A plan that leads
 * where it did keeps those it has: never changed by itself. */
function weeksFrom(
  program: GymProgram,
  startsOn: string,
  opened: OpenedPlan | null,
  today: string,
): number {
  if (program.target === undefined) {
    return program.weeks;
  }
  const ladder = ladderOf(program);
  const needed = ladder === null ? null : weeksNeeded(ladder.start, ladder.goal);
  const on = dateAhead(program, today);
  // Out of «Weeks A / B» its weeks are others.
  const asOpened =
    leadsAsOpened(program, opened) && program.mode === opened?.program.mode;
  if (on !== null) {
    return asOpened && startsOn === program.starts_on
      ? program.weeks
      : weeksUntil(dateOf(startsOn), on);
  }
  const enough = needed !== null && needed <= program.weeks;
  const own = opened !== null && !opened.copied;
  // One's own that has enough goes on as it is: counted again it would start
  // again, weeks already done with it.
  return ladder === null || (own && (enough || asOpened)) || (enough && asOpened)
    ? program.weeks
    : (needed ?? MAX_TARGET_WEEKS);
}

/**
 * Whether the draft can start on `startsOn`: not after its date, not more
 * than 24 weeks before it, nor with too few weeks to get there step by step
 * when it has enough from its own first day. Always without a date.
 */
export function canStartOn(
  made: GymProgram,
  startsOn: string,
  opened: OpenedPlan | null,
  today: string,
): boolean {
  const program = inMetres(made);
  const on = dateAhead(program, today);
  if (on === null || startsOn === program.starts_on) {
    return true;
  }
  const weeks = weeksUntil(dateOf(startsOn), on);
  if (startsOn > on || weeks > MAX_TARGET_WEEKS) {
    return false;
  }
  const ladder = ladderOf(program);
  const needed = ladder === null ? 0 : weeksNeeded(ladder.start, ladder.goal);
  return (
    weeks >= weeksFrom(program, program.starts_on, opened, today) ||
    (needed !== null && weeks >= needed)
  );
}

/** The plan to save: see the head of this file. */
export function settled(
  draft: PlanDraft,
  opened: OpenedPlan | null,
  today: string,
): SettledPlan {
  const { program: made, startsOn } = draft;
  if (
    opened !== null &&
    !opened.copied &&
    startsOn === made.starts_on &&
    sameValues(made, opened.program)
  ) {
    return {
      program: withNames(opened.asKept),
      short: null,
      lost: 0,
      skipped:
        opened.asKept === opened.program ? [] : raceWeeksOf(opened.program).leftOut,
      byHand: weeksByHand(opened.program),
      shift: 0,
    };
  }
  const plain = withoutLostTarget(inMetres(withNames(made)), opened?.program ?? null);
  const own = plain.starts_on;
  const first = canStartOn(plain, startsOn, opened, today) ? startsOn : own;
  const weeks = weeksFrom(plain, first, opened, today);
  const on = dateAhead(plain, today);
  // A and B in turn are over once the weeks lead to the race.
  const base =
    weeks === plain.weeks && (on === null || weeks !== weeksUntil(dateOf(first), on))
      ? plain
      : withoutTurns(plain);
  const dated = on !== null;
  // Counted again under way, it starts again: from its first day this week
  // could be that of the race already.
  const again =
    opened !== null &&
    !opened.copied &&
    base.target !== undefined &&
    !dated &&
    weeks !== base.weeks &&
    first === own &&
    own < today;
  const starts_on = again ? today : first;
  const shift = weeks - base.weeks;
  const { custom, lost } = fittingWeeks({ ...base, starts_on, weeks }, draft, shift);
  const program: GymProgram = { ...base, starts_on, weeks, custom };

  const ladder = ladderOf(program);
  const needed = ladder === null ? 0 : weeksNeeded(ladder.start, ladder.goal);
  const enough = needed !== null && needed <= weeks;
  const short: TooShort | null =
    program.target === undefined ||
    ladder === null ||
    enough ||
    (leadsAsOpened(base, opened) && opened?.copied === false)
      ? null
      : {
          needed,
          have: weeks,
          reachable: reachIn(ladder.start, weeks, program.target),
        };

  const raced = racedAs(program, base, opened);
  return {
    ...raced,
    short,
    lost:
      lost +
      made.custom.length -
      plain.custom.length +
      // Week B goes with the turns: said when it was changed by hand.
      (base !== plain && !isGuidesTurn(plain)
        ? plain.custom.length - base.custom.length
        : 0),
    byHand: weeksByHand(program),
    shift,
  };
}

/** `program` toward a target without «Weeks A / B in turn», which an app of
 * before offered it: its two weeks are counted again, and B is no week of a
 * plan that grows. */
function withoutTurns(program: GymProgram): GymProgram {
  return program.target === undefined || program.mode !== "alternate"
    ? program
    : {
        ...program,
        mode: program.sessions.some(isGymDay) ? "load" : "reps",
        step_kg: program.step_kg || DEFAULT_STEP_KG,
        custom: program.custom.filter((one) => one.week !== 2),
      };
}

/** `program` with its race on its day, unless the plan opened had it aside
 * and nothing of it changed; and the workouts that week has no room for. */
function racedAs(
  program: GymProgram,
  base: GymProgram,
  opened: OpenedPlan | null,
): { program: GymProgram; skipped: GymPlanSession[] } {
  const lastOf = (one: GymProgram) =>
    one.custom.find((week) => week.week === one.weeks);
  const daysOf = (one: GymProgram) => [
    longDayOf(one)?.day,
    ...one.sessions.map((session) => session.day),
  ];
  const aside =
    opened?.raceAside === true &&
    program.starts_on === opened.program.starts_on &&
    program.weeks === opened.program.weeks &&
    leadsAsOpened(base, opened) &&
    sameValues(daysOf(program), daysOf(opened.program)) &&
    sameValues(lastOf(program) ?? null, lastOf(opened.program) ?? null);
  if (aside) {
    return { program, skipped: [] };
  }
  const placed = placedByHand(program);
  const written = withRaceWeek(placed.program);
  // Its exercises count too: never more than the API takes.
  return programItemCount(written) > MAX_GYM_PROGRAM_ITEMS
    ? { program: placed.program, skipped: placed.leftOut }
    : {
        program: written,
        skipped: [...raceWeeksOf(placed.program).leftOut, ...placed.leftOut],
      };
}

/**
 * The weeks by hand in the plan of now, each as far from the last as it was.
 * One without a place goes; so does one written toward another target, or
 * from another long day, whose long day is now a jump or makes one. The last one, with
 * the target in it, leads to the target of now.
 */
function fittingWeeks(
  program: GymProgram,
  draft: PlanDraft,
  shift: number,
): { custom: GymPlanWeek[]; lost: number } {
  const target = program.target;
  const ladder = ladderOf(program);
  const plain = { ...program, custom: [] };
  const longDay = longDayOf(program)?.day;
  const measure = (sessions: readonly GymPlanSession[]): number => {
    const long =
      target === undefined ? undefined : leadingDay(sessions, target, longDay);
    const day = long?.run ?? long?.outing;
    return day === undefined || target === undefined
      ? 0
      : (measureOf(day, target) ?? 0);
  };
  // The target as the last week says it: in whole steps.
  const race = sessionsOfWeek(plain, program.weeks).find((one) => one.day === longDay);
  const goal = race === undefined ? 0 : measure([race]);
  /** Whether another workout of the race's week goes further than the race:
   * it was written for a longer one. */
  const furtherThan = (
    sessions: readonly GymPlanSession[],
    metres: number,
    before: number | undefined,
  ) =>
    target !== undefined &&
    sessions.some((one) => {
      const day = one.run ?? one.outing;
      return (
        day !== undefined &&
        one !== raceOf(sessions, program, before) &&
        isTargetDay(one, target) &&
        (measureOf(day, target) ?? 0) > metres
      );
    });
  const custom: GymPlanWeek[] = [];
  let longest = 0;
  for (let week = 1; week <= program.weeks; week += 1) {
    const auto = sessionsOfWeek(plain, week);
    const hand = program.custom.find((one) => one.week + shift === week);
    let now = auto;
    if (hand !== undefined && week >= 2) {
      const toward = draft.writtenFor[hand.week];
      const asWritten =
        ladder === null ||
        // Week B is the other week, not the race's.
        program.mode === "alternate" ||
        (sameLadder(toward, ladder) && toward?.weeks === ladder.weeks);
      const slack =
        target === undefined
          ? 0
          : target.climb_m !== undefined
            ? 50
            : distanceStep(target.sport);
      const last = week === program.weeks;
      const reach = (metres: number) => Math.max(longest, metres) * 1.12 + slack;
      const own = measure(hand.sessions);
      // The next one that is not a lighter week.
      const after = isLightWeek(week + 1, program.weeks) ? week + 2 : week + 1;
      const next = last ? 0 : measure(sessionsOfWeek(plain, after));
      if (
        asWritten ||
        (last &&
          (toward?.goal === ladder.goal ||
            !furtherThan(hand.sessions, ladder.goal, toward?.goal))) ||
        (!last && own === 0) ||
        (!last &&
          own < goal &&
          own <= Math.max(measure(auto), reach(0)) &&
          (next <= reach(own) || next > reach(measure(auto))))
      ) {
        now =
          last &&
          program.mode !== "alternate" &&
          ladder !== null &&
          toward?.goal !== ladder.goal &&
          target !== undefined
            ? hand.sessions.map((one) =>
                one === raceOf(hand.sessions, program, toward?.goal) &&
                race !== undefined
                  ? { ...race, day: one.day }
                  : one,
              )
            : hand.sessions;
        custom.push({ ...hand, week, sessions: now });
      }
    }
    longest = Math.max(longest, measure(now));
  }
  return { custom, lost: program.custom.length - custom.length };
}

/** `program` with its long run in metres when it leads to a distance: one
 * said in minutes never grows to it. */
function inMetres(program: GymProgram): GymProgram {
  const long = longDayOf(program);
  if (long?.run?.duration_s === undefined || program.target?.distance_m === undefined) {
    return program;
  }
  const { duration_s, ...run } = long.run;
  const paceS = (program.runner ?? DEFAULT_RUNNER).pace_10k_s + 75;
  const distance_m = Math.max(1000, Math.round(duration_s / paceS / 0.5) * 500);
  return {
    ...program,
    sessions: program.sessions.map((one) =>
      one === long ? { ...one, run: { ...run, distance_m } } : one,
    ),
  };
}

/** `program`, each workout with a name, as the API wants: its own, or
 * «Workout A». */
function withNames(program: GymProgram): GymProgram {
  const named = (sessions: GymPlanSession[]) =>
    sessions.map((session) => ({
      ...session,
      name:
        session.name.trim() ||
        t("Workout {letter}", { letter: dayLetter(sessions, session.day) }),
    }));
  return {
    ...program,
    sessions: named(program.sessions),
    custom: program.custom.map((week) => ({ ...week, sessions: named(week.sessions) })),
  };
}

/** The workouts of `week` of `now` to be changed, as they are written: the
 * steps of the answers («How did it go?») are added when a week is read, and
 * would be added again. */
export function weekToChange(now: SettledPlan, week: number): GymPlanSession[] {
  const { adapt: _adapt, ...plain } = now.program;
  return (
    plain.custom.find((one) => one.week === week)?.sessions ??
    sessionsOfWeek(plain, week)
  );
}

/** Whether a week written by hand in `now` ends the «Weeks A / B» its draft
 * still has. */
export function endsTurns(draft: PlanDraft, now: SettledPlan): boolean {
  return draft.program.mode === "alternate" && now.program.mode !== "alternate";
}

/** The number in the draft of `week` of `now`, once it is written by hand. */
export function numberInDraft(
  draft: PlanDraft,
  now: SettledPlan,
  week: number,
): number {
  return endsTurns(draft, now) ? week : week - now.shift;
}

/** The draft with `week` of `now`, what it came to, written by hand. The
 * first week is the plan itself: the others are worked out from it. */
export function withWeek(
  draft: PlanDraft,
  now: SettledPlan,
  week: number,
  sessions: GymPlanSession[],
): PlanDraft {
  if (week === 1) {
    return { ...draft, program: { ...draft.program, sessions } };
  }
  // Written in a plan whose A and B are over, they are over for good, and the
  // draft has the weeks and the first day on screen: B would have the number
  // of the race's week.
  const ends = endsTurns(draft, now);
  const own = numberInDraft(draft, now, week);
  const program = ends
    ? {
        ...withoutTurns(draft.program),
        weeks: now.program.weeks,
        starts_on: now.program.starts_on,
      }
    : draft.program;
  return {
    ...draft,
    startsOn: ends ? now.program.starts_on : draft.startsOn,
    program: {
      ...program,
      custom: [
        ...program.custom.filter((one) => one.week !== own),
        { week: own, sessions },
      ].sort((a, b) => a.week - b.week),
    },
    writtenFor: { ...draft.writtenFor, [own]: ladderOf(now.program) },
  };
}

/** The draft with `week` of `now` worked out again: not by hand any more. */
export function withoutWeek(
  draft: PlanDraft,
  now: SettledPlan,
  week: number,
): PlanDraft {
  return {
    ...draft,
    program: {
      ...draft.program,
      custom: draft.program.custom.filter((one) => one.week !== week - now.shift),
    },
    // The others stood beside it: whether they still fit is to be seen.
    writtenFor: Object.fromEntries(
      Object.entries(draft.writtenFor).map(([one, toward]) => [
        one,
        toward && { ...toward, weeks: 0 },
      ]),
    ),
  };
}

/** «Move the date»: as many weeks later as are missing. Null when no date
 * is near enough. */
export function withLaterDate(draft: PlanDraft, now: SettledPlan): PlanDraft | null {
  const target = draft.program.target;
  const needed = now.short?.needed ?? null;
  if (target?.on === undefined || now.short === null || needed === null) {
    return null;
  }
  const on = laterDate(target.on, needed - now.short.have);
  return { ...draft, program: { ...draft.program, target: { ...target, on } } };
}

/** «Get to 8 km»: a nearer target. */
export function withNearerTarget(draft: PlanDraft, metres: number): PlanDraft {
  return { ...draft, program: towardMetres(draft.program, metres) };
}

/** How many weeks of `program` were written by hand: «B» of A and B is the
 * guide's. */
export function weeksByHand(program: GymProgram): number[] {
  return program.custom
    .map((one) => one.week)
    .filter((week) => program.mode !== "alternate" || week !== 2);
}
