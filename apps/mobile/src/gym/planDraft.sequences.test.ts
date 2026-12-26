/**
 * The guide's plan in thousands of orders (TASK-704): the defects of a race
 * plan all came from steps taken one after the other, each fine alone. From
 * plans of several sports, with a date and without, whatever is chosen and in
 * whatever order, what is saved has the race once and on its day, the day
 * before free, no jump, no workout lost, and is taken by the API.
 *
 * 3,000 sequences here; more by hand with PLAN_SEQUENCES=100000, and others
 * with PLAN_SEED. A failure prints the seed and the steps that made it.
 */
import type {
  GymPlanItem,
  GymPlanSession,
  GymPlanTarget,
  GymProgram,
} from "@shaperoute/shared-types";

import {
  canStartOn,
  draftOf,
  type OpenedPlan,
  openedPlan,
  type PlanDraft,
  settled,
  type SettledPlan,
  withLaterDate,
  withNearerTarget,
  withoutWeek,
  weekToChange,
  withWeek,
} from "./planDraft";
import { planFromPosted, postedPlan } from "./planCopy";
import { keptOnDays } from "./planWizardDays";
import { isoDate, programDays, sessionsOfWeek } from "./program";
import type { Naming } from "./proposal";
import { type PlanSport, sportOfSession } from "./SportsDoor";
import { dateOf, weekdayOf, weeksUntil } from "./targetPlan";
import {
  distanceStep,
  goingToTarget,
  isLongDay,
  isTargetDay,
  longDayOf,
  measureOf,
  raceOf,
  weeksNeeded,
} from "./targetWeeks";

const COUNT = Number(process.env.PLAN_SEQUENCES ?? 3000);
const SEED = Number(process.env.PLAN_SEED ?? 704);
const STEPS = 7;

const naming: Naming = { t: (text) => text, language: "en" };
const nameOf = () => "Day";

/** Numbers that are the same at each run (mulberry32). */
function dice(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let one = Math.imul(state ^ (state >>> 15), 1 | state);
    one = (one + Math.imul(one ^ (one >>> 7), 61 | one)) ^ one;
    return ((one ^ (one >>> 14)) >>> 0) / 4294967296;
  };
  const below = (count: number) => Math.floor(next() * count);
  return { below, of: <T>(list: readonly T[]): T => list[below(list.length)] };
}
type Dice = ReturnType<typeof dice>;

const daysLater = (iso: string, days: number) => {
  const date = dateOf(iso);
  return isoDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
};
const mondayAfter = (iso: string) => daysLater(iso, 8 - weekdayOf(iso));

/** The targets tried, with where one starts from: the least and the most. */
const TARGETS: readonly (GymPlanTarget & { from: number; to: number })[] = [
  { sport: "run", distance_m: 10_000, from: 3000, to: 9000 },
  { sport: "run", distance_m: 21_097, from: 5500, to: 18_000 },
  { sport: "run", distance_m: 42_195, from: 9000, to: 30_000 },
  { sport: "bike", distance_m: 60_000, from: 12_000, to: 50_000 },
  { sport: "swim", distance_m: 2000, from: 500, to: 1500 },
  { sport: "walk", distance_m: 15_000, from: 4000, to: 12_000 },
  { sport: "hike", climb_m: 1000, from: 250, to: 800 },
];

const stepOf = (target: GymPlanTarget) =>
  target.climb_m !== undefined ? 50 : distanceStep(target.sport);
const doorOf = (target: GymPlanTarget): PlanSport =>
  target.climb_m !== undefined ? "mountain" : (target.sport as PlanSport);

function trainingDay(
  target: GymPlanTarget,
  day: number,
  long: boolean,
  metres: number,
): GymPlanSession {
  const { sport } = target;
  if (sport === "run") {
    const kind = long ? "long" : "easy";
    return { day, name: kind, items: [], run: { kind, distance_m: metres } };
  }
  if (target.climb_m !== undefined) {
    return {
      day,
      name: long ? "climb" : "walk",
      items: [],
      outing: long
        ? { sport, kind: "climb", climb_m: metres }
        : { sport, kind: "brisk", duration_s: 2700, climb_m: metres },
    };
  }
  const kind = long ? "long" : "easy";
  const water = sport === "swim" ? { pool: true } : {};
  return {
    day,
    name: kind,
    items: [],
    outing: { sport, kind, distance_m: metres, ...water },
  };
}

const BENCH: GymPlanItem = {
  exercise: "bench_press",
  kind: "load",
  sets: 4,
  reps: 10,
  load_kg: 40,
};
const PUSH: GymPlanItem = {
  exercise: "push_up",
  kind: "bodyweight",
  sets: 3,
  reps: 12,
};

const bodyDay = (day: number): GymPlanSession => ({
  day,
  name: `Body ${day}`,
  items: [PUSH],
});

const gymDay = (day: number): GymPlanSession => ({
  day,
  name: `Gym ${day}`,
  items: [BENCH],
});

/** Someone's plan, sound: its weeks lead to its target step by step. */
function anyPlan(roll: Dice, today: string): GymProgram {
  const { from, to, ...toward } = roll.of(TARGETS);
  const step = stepOf(toward);
  const start = Math.round((from + roll.below(to - from)) / step) * step;
  const goal = toward.climb_m ?? toward.distance_m ?? 0;
  const needed = weeksNeeded(start, goal) ?? 24;
  const begun = roll.below(3) === 0;
  const starts_on = begun
    ? daysLater(mondayAfter(today), -7 * (1 + roll.below(needed)))
    : roll.of([today, mondayAfter(today)]);
  const dated = roll.below(3) > 0;
  const weeks = dated ? Math.min(24, needed + roll.below(4)) : needed;
  const monday = daysLater(starts_on, 1 - weekdayOf(starts_on));
  const days = [1, 2, 3, 4, 5, 6, 7]
    .map((day) => ({ day, at: roll.below(1000) }))
    .sort((a, b) => a.at - b.at)
    .map((one) => one.day)
    .slice(0, 2 + roll.below(5));
  const own = days.slice(0, 1 + roll.below(Math.min(3, days.length))).sort();
  const long = own.at(-1);
  return {
    goal: "muscle",
    starts_on,
    weeks,
    mode: "load",
    step_kg: 2.5,
    sessions: days
      .map((day) =>
        own.includes(day)
          ? trainingDay(
              toward,
              day,
              day === long,
              day === long
                ? start
                : Math.max(step, Math.round(start / 2 / step) * step),
            )
          : roll.below(3) === 0
            ? bodyDay(day)
            : gymDay(day),
      )
      .sort((a, b) => a.day - b.day),
    custom: [],
    ...(roll.below(3) === 0
      ? {
          adapt: {
            off: false,
            days: days.map((day) => ({
              day,
              steps: roll.below(7) - 2,
              hard: 0,
              last: "easy" as const,
            })),
          },
        }
      : {}),
    target: {
      ...toward,
      // The dates of the guide are Sundays; a race can be on any day.
      ...(dated
        ? {
            on: daysLater(
              monday,
              (weeks - 1) * 7 + (roll.below(4) > 0 ? 6 : roll.below(7)),
            ),
          }
        : {}),
    },
  };
}

type Now = {
  today: string;
  opened: OpenedPlan;
  draft: PlanDraft;
  steps: string[];
  /** A workout the last step lost while its sport had a day for it. */
  gone?: string | null;
  /** Made by an app of before in «Weeks A / B»: until its weeks are counted
   * again they do not lead to its race, and may be too few after that. */
  turns?: boolean;
  /** Its race was changed by hand: a little shorter, or in minutes. */
  retouched?: boolean;
  /** Another run of some week was made a long one by hand. */
  second?: boolean;
};

const come = (now: Now): SettledPlan => settled(now.draft, now.opened, now.today);

const withLong = (program: GymProgram, by: number): GymProgram => {
  const long = longDayOf(program);
  const target = program.target;
  if (long === null || target === undefined) {
    return program;
  }
  const key = target.climb_m !== undefined ? "climb_m" : "distance_m";
  const least = stepOf(target);
  // Never under another long one, which would grow past the race: so it does
  // in the app of before too, and it is not of the steps' order.
  const other = Math.max(
    0,
    ...program.sessions
      .filter((one) => one !== long && isLongDay(one, target))
      .map((one) => measureOf((one.run ?? one.outing)!, target) ?? 0),
  );
  const grown = <T extends object>(one: T | undefined) =>
    one === undefined
      ? {}
      : {
          ...one,
          duration_s: undefined,
          [key]: Math.max(
            least * 4,
            other,
            ((one as Record<string, number>)[key] ?? 0) + by * least,
          ),
        };
  return {
    ...program,
    sessions: program.sessions.map((one) =>
      one !== long
        ? one
        : ({
            ...one,
            ...(one.run === undefined ? {} : { run: grown(one.run) }),
            ...(one.outing === undefined ? {} : { outing: grown(one.outing) }),
          } as GymPlanSession),
    ),
  };
};

/** What a day of the draft was made for. */
function doorOfDay(draft: PlanDraft, one: GymPlanSession): PlanSport {
  return one.run !== undefined || one.outing !== undefined
    ? sportOfSession(one)
    : draft.bodyDays.includes(one.day)
      ? "body"
      : "gym";
}

/** A workout of the gym, or bodyweight, that `next` has not while its kind
 * has the days for all it had; or that did not come back with its days. */
function goneFrom(draft: PlanDraft, next: PlanDraft, opened: OpenedPlan) {
  const of = (one: PlanDraft, door: PlanSport) =>
    one.program.sessions
      .filter((session) => doorOfDay(one, session) === door)
      .map((session) => JSON.stringify([session.name, session.items]));
  for (const door of ["gym", "body"] as const) {
    const had = of(draft, door);
    const now = of(next, door);
    const from =
      had.length > 0
        ? had
        : of(draftOf(opened.program, opened.program.starts_on), door);
    const lost = from.find((one) => !now.includes(one));
    if (now.length >= from.length && lost !== undefined) {
      return `gone from the ${door}: ${lost}`;
    }
  }
  return null;
}

/** Another workout whose kg changed with the one of `day`: the steps of the
 * answers were added twice. */
function heavierIn(before: SettledPlan, after: SettledPlan, day: number) {
  if (
    before.program.adapt === undefined ||
    before.program.weeks !== after.program.weeks
  ) {
    return null;
  }
  for (let week = 1; week <= after.program.weeks; week += 1) {
    const were = sessionsOfWeek(before.program, week);
    for (const one of sessionsOfWeek(after.program, week)) {
      const was = were.find((other) => other.day === one.day);
      if (
        one.day !== day &&
        was?.items.length === one.items.length &&
        was.items[0]?.load_kg !== one.items[0]?.load_kg
      ) {
        return "other kg than before, in a workout not touched";
      }
    }
  }
  return null;
}

/** One more step of the guide, any of them. */
function step(now: Now, roll: Dice): Now {
  const { draft, opened, today } = now;
  const did = (what: string, next: PlanDraft): Now => ({
    ...now,
    gone: null,
    draft: next,
    steps: [...now.steps, what],
  });
  const comes = come(now);
  switch (roll.below(11)) {
    case 0: {
      // Those of the page: the one it has now is always there.
      const day = roll.of([today, mondayAfter(today), comes.program.starts_on]);
      return canStartOn(draft.program, day, opened, today)
        ? did(`start ${day}`, { ...draft, startsOn: day })
        : now;
    }
    case 1:
    case 2: {
      const by = roll.below(13) - 6;
      return did(`long ${by}`, { ...draft, program: withLong(draft.program, by) });
    }
    case 3: {
      const later = withLaterDate(draft, comes);
      return later === null || comes.short === null ? now : did("move the date", later);
    }
    case 4: {
      const { short } = comes;
      const target = draft.program.target;
      const least = target?.climb_m !== undefined ? 100 : 500;
      return short === null || short.have < 4 || short.reachable < least
        ? now
        : did(`get to ${short.reachable}`, withNearerTarget(draft, short.reachable));
    }
    case 5: {
      // Every day of the week given again: some to where they were.
      const { program } = draft;
      const doors: PlanSport[] = ["gym", "body"];
      if (opened.program.target !== undefined) {
        doors.push(doorOf(opened.program.target));
      }
      const given = new Map<number, PlanSport | undefined>(
        [1, 2, 3, 4, 5, 6, 7].map((day) => {
          const had = program.sessions.find((one) => one.day === day);
          return [
            day,
            roll.below(3) > 0
              ? had && doorOfDay(draft, had)
              : roll.of([...doors, undefined, undefined]),
          ];
        }),
      );
      if ([...given.values()].every((one) => one === undefined)) {
        return now;
      }
      const daysOf = (sport: PlanSport) =>
        [...given].flatMap(([day, one]) => (one === sport ? [day] : []));
      const next: PlanDraft = {
        ...draft,
        program: keptOnDays(
          program,
          opened.program,
          daysOf,
          naming,
          nameOf,
          draft.bodyDays,
        ),
        bodyDays: daysOf("body"),
      };
      return {
        ...did(`days ${[...given].map(([day, one]) => `${day}:${one ?? "-"}`)}`, next),
        gone: goneFrom(draft, next, opened),
      };
    }
    case 6: {
      // The race's own week often: it is the one that can go wrong.
      const week =
        roll.below(3) === 0 ? comes.program.weeks : 1 + roll.below(comes.program.weeks);
      const sessions = weekToChange(comes, week);
      const target = comes.program.target;
      if (sessions.length === 0) {
        return now;
      }
      const which = roll.below(sessions.length);
      // Never one that goes further than the long one: that is a jump of its
      // owner's.
      const lead = Math.max(
        0,
        ...sessions
          .filter((one) => target !== undefined && isLongDay(one, target))
          .map((one) => one.run?.distance_m ?? 0),
      );
      // In the plan itself a second long one after the first would lead to the
      // race in its place, with the first growing past it: so does the app of
      // before, and a plan kept is not changed by itself.
      const leads = longDayOf(comes.program)?.day ?? 0;
      const asLong =
        roll.below(3) === 0 &&
        (sessions[which].run?.distance_m ?? 0) <= lead &&
        (week > 1 || sessions[which].day < leads);
      const race =
        week === comes.program.weeks && comes.program.mode !== "alternate"
          ? raceOf(sessions, comes.program)
          : undefined;
      const retouched =
        race?.run?.distance_m !== undefined &&
        sessions[which] === race &&
        roll.below(2) === 0;
      const inMinutes = roll.below(2) === 0;
      const changed = sessions.map((one, i): GymPlanSession => {
        if (i !== which) {
          return one;
        }
        if (retouched && one.run?.distance_m !== undefined) {
          return {
            ...one,
            run: inMinutes
              ? { kind: "long", duration_s: 7200 }
              : { ...one.run, distance_m: one.run.distance_m - 500 },
          };
        }
        if (one.items.length > 0) {
          return { ...one, items: [{ ...one.items[0], reps: 5 }] };
        }
        // An easy one shorter, or a second long one: the one that leads to
        // the race, changed by hand, is its owner's to jump.
        const long = target !== undefined && isLongDay(one, target);
        return long || one.run?.distance_m === undefined
          ? { ...one, name: `${one.name} mine` }
          : asLong
            ? { ...one, run: { ...one.run, kind: "long" } }
            : { ...one, run: { ...one.run, distance_m: 1000 } };
      });
      const next = withWeek(draft, comes, week, changed);
      return {
        ...did(`week ${week} by hand${asLong ? ", as long" : ""}`, next),
        retouched: now.retouched === true || retouched,
        second: now.second === true || asLong,
        gone: heavierIn(comes, settled(next, opened, today), sessions[which].day),
      };
    }
    case 9: {
      // The exercises of a workout changed for those of the other kind.
      const { program } = draft;
      const which = roll.below(program.sessions.length);
      const sessions = program.sessions.map((one, i) =>
        i === which && one.items.length > 0
          ? { ...one, items: [one.items[0].exercise === "push_up" ? BENCH : PUSH] }
          : one,
      );
      return did(`day ${program.sessions[which]?.day} remade`, {
        ...draft,
        program: { ...program, sessions },
      });
    }
    case 8: {
      // The long run said in minutes, or a workout's name typed badly.
      const { program } = draft;
      const long = longDayOf(program);
      const minutes =
        roll.below(2) === 0 &&
        long?.run !== undefined &&
        !program.sessions.some((one) => one !== long && one.run?.kind === "long");
      const name = roll.of(["", " ", "Push "]);
      const which = roll.below(program.sessions.length);
      const sessions = program.sessions.map((one, i): GymPlanSession =>
        minutes
          ? one === long
            ? {
                ...one,
                run: { kind: "long", duration_s: 60 * (30 + roll.below(90)) },
              }
            : one
          : i === which && one.items.length > 0
            ? { ...one, name }
            : one,
      );
      return did(minutes ? "long in minutes" : `name «${name}»`, {
        ...draft,
        program: { ...program, sessions },
      });
    }
    case 7: {
      const week = comes.byHand.length === 0 ? null : roll.of(comes.byHand);
      return week === null
        ? now
        : did(`week ${week} automatic`, withoutWeek(draft, comes, week));
    }
    default: {
      if (comes.short !== null) {
        return now;
      }
      if (roll.below(5) === 0) {
        // Posted, and used by someone else.
        const program = planFromPosted(
          postedPlan({
            name: "Plan",
            days: programDays(comes.program),
            items: [],
            program: comes.program,
          }),
          dateOf(today),
        ).program as GymProgram;
        const copy = openedPlan(program, true);
        return {
          ...now,
          gone: null,
          opened: copy,
          draft: draftOf(copy.program, program.starts_on),
          steps: [...now.steps, "copied"],
        };
      }
      // Saved, and opened again some days later.
      const then = roll.below(2) === 0 ? today : daysLater(today, roll.below(20));
      const again = openedPlan(JSON.parse(JSON.stringify(comes.program)), false);
      return {
        ...now,
        gone: null,
        today: then,
        opened: again,
        draft: draftOf(again.program, again.program.starts_on),
        steps: [...now.steps, `saved, opened on ${then}`],
      };
    }
  }
}

/** What the API refuses (gym_plans.py), and why; null when it takes it. */
function refusedBy(program: GymProgram): string | null {
  const days = (sessions: readonly GymPlanSession[]) =>
    new Set(sessions.map((one) => one.day)).size === sessions.length &&
    sessions.every((one) => one.day >= 1 && one.day <= 7);
  const { target, weeks, custom, sessions } = program;
  const all = [...sessions, ...custom.flatMap((one) => one.sessions)];
  if (weeks < 1 || weeks > 24 || (target === undefined && weeks > 12)) {
    return `${weeks} weeks`;
  }
  if (!days(sessions) || !custom.every((one) => days(one.sessions))) {
    return "a day twice";
  }
  if (
    custom.some((one) => one.week < 2 || one.week > weeks) ||
    new Set(custom.map((one) => one.week)).size !== custom.length
  ) {
    return "a week by hand that is not one of its weeks";
  }
  if (all.some((one) => one.name.trim() === "")) {
    return "a workout without a name";
  }
  if (
    all.some(
      (one) =>
        (one.run !== undefined || one.outing !== undefined) && one.items.length > 0,
    )
  ) {
    return "exercises in a day out";
  }
  return target !== undefined &&
    ((target.distance_m ?? 500) < 500 || (target.climb_m ?? 100) < 100)
    ? "a target too near"
    : null;
}

/** The long day of the first week in metres, or the target's. */
function metresOf(program: GymProgram, target = false): number {
  const toward = program.target;
  const long = longDayOf(program);
  if (toward === undefined || long === null) {
    return 0;
  }
  return target
    ? (toward.climb_m ?? toward.distance_m ?? 0)
    : (measureOf((long.run ?? long.outing)!, toward) ?? 0);
}

/** What is wrong with what is saved; null when nothing is. */
function wrongWith(now: Now): string | null {
  const { program, short, skipped } = come(now);
  if (short !== null) {
    return null; // Nothing to save yet: the guide says so.
  }
  const refused = refusedBy(program);
  if (refused !== null) {
    return `refused: ${refused}`;
  }
  const { target, weeks } = program;
  const had = now.draft.program;
  if (target === undefined) {
    return longDayOf(had) === null ? null : "the target is gone, its day is not";
  }
  if (program.mode === "alternate") {
    // As it was made: nothing counted its weeks again. Nor has it a race of
    // every other week.
    const goes = target.climb_m ?? target.distance_m ?? 0;
    const start = longDayOf(program);
    const from = start && measureOf((start.run ?? start.outing)!, target);
    return (from ?? goes) < goes - stepOf(target) &&
      program.custom.some((one) => goingToTarget(one.sessions, target).length > 0)
      ? "a race in week B"
      : null;
  }
  const week = Array.from({ length: weeks }, (_, i) => sessionsOfWeek(program, i + 1));
  if (now.retouched) {
    // Its owner's race, whatever it measures: one, never the guide's too.
    const inLast = week[weeks - 1].filter((one) => {
      const day = one.run ?? one.outing;
      const metres = day === undefined ? null : measureOf(day, target);
      return (
        isLongDay(one, target) &&
        (metres === null || metres > 0.9 * (target.climb_m ?? target.distance_m ?? 0))
      );
    });
    return now.second !== true &&
      inLast.length > 1 &&
      metresOf(program) < metresOf(program, true) * 0.8
      ? "the race twice, one of them by hand"
      : null;
  }
  const longs = week.map((sessions) =>
    sessions.filter((one) => isLongDay(one, target)),
  );
  const metres = longs.map((list) =>
    Math.max(0, ...list.map((one) => measureOf((one.run ?? one.outing)!, target) ?? 0)),
  );
  // The goal as the last week of a plan says it.
  const goal =
    Math.round((target.climb_m ?? target.distance_m ?? 0) / stepOf(target)) *
    stepOf(target);
  // One who goes further than the target already starts from there.
  // Neither has a target of a few steps, whose week before rounds to it, one.
  const further = metres[0] >= goal || goal < 10 * stepOf(target);
  if (
    metres[weeks - 1] !== goal ||
    (!further && metres.filter((one) => one >= goal).length !== 1)
  ) {
    return `the target is not once, on the last week: ${metres}`;
  }
  if (!further && goingToTarget(week[weeks - 1], target).length !== 1) {
    return "the race twice in its week";
  }
  const { on } = target;
  if (on !== undefined && on >= now.today) {
    if (weeksUntil(dateOf(program.starts_on), on) !== weeks) {
      return "the weeks do not end on the date";
    }
    if (weeks >= 2) {
      const day = weekdayOf(on);
      const before = day === 1 ? week[weeks - 2] : week[weeks - 1];
      // Another long one can be there, by hand.
      const race = longs[weeks - 1].find(
        (one) => measureOf((one.run ?? one.outing)!, target) === goal,
      );
      if (now.opened.raceAside) {
        // Kept with its race on another day: there it is, while nothing of it
        // changes; and on its day after that.
        if (race === undefined) {
          return "the race kept aside is gone";
        }
      } else if (race?.day !== day) {
        return `the race is not on its day: ${JSON.stringify(week[weeks - 1])}`;
      }
      if (
        !now.opened.raceAside &&
        (day > 1 || weeks > 2) &&
        before.some((one) => one.day === (day === 1 ? 7 : day - 1))
      ) {
        return "the day before the race is not free";
      }
    }
  }
  if (
    (on === undefined || on < now.today) &&
    !now.opened.copied &&
    weeks !== now.opened.program.weeks &&
    program.starts_on < now.today
  ) {
    return "counted again under way, from its old first day";
  }
  const start = longDayOf(program);
  const needed = weeksNeeded(
    measureOf((start?.run ?? start?.outing)!, target) ?? 0,
    target.climb_m ?? target.distance_m ?? 0,
  );
  if (
    (on === undefined || on < now.today) &&
    !now.opened.copied &&
    needed !== null &&
    needed <= now.opened.program.weeks &&
    weeks !== now.opened.program.weeks
  ) {
    return "counted again, though it had weeks enough";
  }
  let longest = metres[0];
  for (const [i, one] of metres.entries()) {
    // The last long day before a race of Monday is the day before it.
    if (metres[i - 1] === 0) {
      continue;
    }
    if (one > longest * 1.12 + stepOf(target) && now.turns !== true) {
      return `a jump: ${metres}`;
    }
    longest = Math.max(longest, one);
  }
  const ofSport = (sessions: readonly GymPlanSession[]) =>
    sessions.filter((one) => isTargetDay(one, target)).length;
  if (ofSport(program.sessions) !== ofSport(had.sessions)) {
    return "a day of the sport is gone";
  }
  const lost = week.findIndex(
    (sessions, i) =>
      sessions.length < program.sessions.length &&
      !program.custom.some((one) => one.week === i + 1),
  );
  if (lost >= 0) {
    return `week ${lost + 1} lost a workout`;
  }
  return week[weeks - 1].length + skipped.length < 1 ? "an empty week" : null;
}

function play(seed: number): { steps: string[]; wrong: string | null } {
  const roll = dice(seed);
  const today = daysLater("2026-12-21", roll.below(28));
  const sound = settled(
    (() => {
      const program = anyPlan(roll, today);
      return draftOf(program, program.starts_on);
    })(),
    null,
    today,
  ).program;
  const turns = roll.below(6) === 0;
  const { adapt: _adapt, ...plain } = sound;
  const kept: GymProgram = turns
    ? {
        ...plain,
        mode: "alternate",
        weeks: 2,
        custom: [{ week: 2, sessions: sound.sessions }],
      }
    : roll.below(4) === 0
      ? // As an app of before kept it: the race where the long run is.
        { ...sound, custom: [] }
      : sound;
  const opened = openedPlan(kept, false);
  let now: Now = {
    today,
    opened,
    draft: draftOf(opened.program, opened.program.starts_on),
    turns,
    steps: [JSON.stringify(kept)],
  };
  // Opened and saved without a change: the same.
  if (JSON.stringify(come(now).program) !== JSON.stringify(kept)) {
    return { steps: now.steps, wrong: "not touched, it changed" };
  }
  for (let i = 0; i < STEPS; i += 1) {
    now = step(now, roll);
    const wrong = now.gone ?? wrongWith(now);
    if (wrong !== null) {
      return { steps: now.steps, wrong };
    }
  }
  return { steps: now.steps, wrong: null };
}

test(`${COUNT} plans, ${STEPS} steps each, in any order`, () => {
  const wrong: string[] = [];
  const kinds = new Map<string, number>();
  for (let i = 0; i < COUNT; i += 1) {
    const { steps, wrong: why } = play(SEED * 1_000_003 + i);
    if (why !== null) {
      const kind = why.replace(/[\d,]+/g, "#");
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      if (kinds.get(kind) === 1) {
        wrong.push([`${why} (seed ${SEED}, plan ${i})`, ...steps].join("\n  "));
      }
    }
  }
  expect([...kinds, ...wrong].join("\n")).toBe("");
  // Seconds, not milliseconds: more than jest gives a test by itself.
}, 600_000);
