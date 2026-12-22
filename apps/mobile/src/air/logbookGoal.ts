import { ownedKept } from "../storage/ownedKept";
import { type Sums, type YearOf, type YearSums, phoneYear, yearSums } from "./logbook";

/**
 * The pilot's goal for the year (TASK-655, ADR-0388 precisazione TASK-655,
 * the user's answers of 2026-12-23): hours, flights or both, written by the
 * pilot and only by the pilot (answer 1). MuW never proposes one, never
 * reminds, never says «behind»: a bar, nothing more.
 *
 * A goal is its calendar year's own (answer 3): the year counts as the
 * logbook's «This year» and «By year» count it (`yearSums` over `byYear`,
 * with the same `YearOf`), so a flight across midnight on 31 December
 * counts in the year it began, as «By year» shows it. The flights before
 * MuW never count (answer 2): they have no year. Kept in the account's own
 * file on this phone, never sent to the server, never in the post or the
 * CSV (answer 5).
 */

/** What the pilot wrote for one year: at least one of the two, each a
 * whole number from 1 to MAX_GOAL. */
export type YearGoal = { hours?: number; flights?: number };

/** The goals by year, the year written out («2026»). */
export type Goals = Readonly<Record<string, YearGoal>>;

/** The file of the account signed in (`ownedKept`, ADR-0446). */
export const LOGBOOK_GOAL_FILE = "logbook-goal.json";

/** The most hours, and the most flights, a goal takes: four digits. */
export const MAX_GOAL = 9999;
export const MAX_GOAL_DIGITS = 4;

const YEAR_KEY = /^\d{4}$/;

function goalNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_GOAL
  );
}

/** A year's goal read from the file: hours and flights each absent or a
 * whole number within bounds, not both absent, nothing else. */
export function isYearGoal(value: unknown): value is YearGoal {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const { hours, flights, ...rest } = value as Record<string, unknown>;
  return (
    Object.keys(rest).length === 0 &&
    (hours === undefined || goalNumber(hours)) &&
    (flights === undefined || goalNumber(flights)) &&
    (hours !== undefined || flights !== undefined)
  );
}

/** The goals in what the file holds: a year that does not read as one is
 * left out, a file that is not one at all is no goal; never an error. */
export function goalsOf(value: unknown): Goals {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const goals: Record<string, YearGoal> = {};
  for (const [year, goal] of Object.entries(value)) {
    if (YEAR_KEY.test(year) && isYearGoal(goal)) {
      goals[year] = {
        ...(goal.hours === undefined ? {} : { hours: goal.hours }),
        ...(goal.flights === undefined ? {} : { flights: goal.flights }),
      };
    }
  }
  return goals;
}

/** The goal of `year`, or null. */
export function goalOf(goals: Goals, year: number): YearGoal | null {
  return goals[String(year)] ?? null;
}

/** The goals with `year`'s goal written, or removed on null. The others
 * stay as they were: a past year keeps its goal (answer 3). */
export function withGoal(goals: Goals, year: number, goal: YearGoal | null): Goals {
  const key = String(year);
  const others = Object.fromEntries(
    Object.entries(goals).filter(([one]) => one !== key),
  );
  return goal === null ? others : { ...others, [key]: goal };
}

/** What the sheet's two fields give. */
export type GoalForm =
  /** Both empty, or only zeros: no goal («Save» off). */
  | { kind: "none" }
  | { kind: "some"; goal: YearGoal }
  /** A field that is not a whole number of at most four digits. The
   * sheet's number pad never gives one; never saved. */
  | { kind: "invalid" };

/** A field: empty is none; only the digits 0–9, spaces around allowed. */
function fieldGoal(text: string): number | null | "invalid" {
  const trimmed = text.trim();
  if (trimmed === "") {
    return null;
  }
  if (!/^\d+$/.test(trimmed) || trimmed.length > MAX_GOAL_DIGITS) {
    return "invalid";
  }
  const value = Number(trimmed);
  return value === 0 ? null : value;
}

/** The sheet's hours and flights (answer 4). */
export function goalFromFields(hours: string, flights: string): GoalForm {
  const h = fieldGoal(hours);
  const f = fieldGoal(flights);
  if (h === "invalid" || f === "invalid") {
    return { kind: "invalid" };
  }
  if (h === null && f === null) {
    return { kind: "none" };
  }
  return {
    kind: "some",
    goal: {
      ...(h === null ? {} : { hours: h }),
      ...(f === null ? {} : { flights: f }),
    },
  };
}

/** The sheet filled with what was written: empty fields when nothing was. */
export function goalFields(goal: YearGoal | null): { hours: string; flights: string } {
  return {
    hours: goal?.hours === undefined ? "" : String(goal.hours),
    flights: goal?.flights === undefined ? "" : String(goal.flights),
  };
}

/** One bar: what was done, the goal, and how full the bar is. */
export type Progress = {
  /** Done so far, in the goal's unit: whole hours (rounded down) or
   * flights. It keeps growing past the goal: the true number is read. */
  done: number;
  goal: number;
  /** From 0 to 1; full once the goal is reached, never more. */
  fraction: number;
};

/** One bar for each number written (answer 1). */
export type GoalProgress = { hours: Progress | null; flights: Progress | null };

function progress(done: number, goal: number, part: number): Progress {
  return { done, goal, fraction: Math.min(1, Math.max(0, part)) };
}

/** A year's goal against that year's sums. */
export function goalProgress(goal: YearGoal, sums: Sums): GoalProgress {
  return {
    hours:
      goal.hours === undefined
        ? null
        : progress(
            Math.floor(sums.durationS / 3600),
            goal.hours,
            sums.durationS / (goal.hours * 3600),
          ),
    flights:
      goal.flights === undefined
        ? null
        : progress(sums.flights, goal.flights, sums.flights / goal.flights),
  };
}

/** `year`'s bars from the logbook's years (`LogbookView.years`), or null
 * without a goal for it. A year with no flights counts nothing. */
export function yearProgress(
  goals: Goals,
  years: readonly YearSums[],
  year: number,
): GoalProgress | null {
  const goal = goalOf(goals, year);
  return goal === null ? null : goalProgress(goal, yearSums(years, year));
}

/** The year a goal is written for and shown in: «This year» of the
 * logbook, by the same clock. */
export function goalYear(nowMs: number, yearOf: YearOf = phoneYear): number {
  return yearOf(nowMs);
}

/** The phone's file, or a test's. */
export type GoalShelf = {
  /** The goals written; none when the file is missing or broken. */
  load(): Goals;
  /** Writes them; no goal at all removes the file. False when the phone
   * refuses. */
  save(goals: Goals): boolean;
};

const owned = ownedKept(LOGBOOK_GOAL_FILE);

/** The file of the account signed in: another account never reads it. */
export const phoneGoalShelf: GoalShelf = {
  load: () => goalsOf(owned.load()),
  save: (goals) => owned.save(Object.keys(goals).length === 0 ? null : goals),
};
