import type { EnergyActivity, EnergyWorkout } from "./activityEnergy";
import { addDays, isLocalDay, type LocalDay } from "./localDay";

/**
 * Training days and rest days (TASK-647, ADR-0397 clarification 14, the
 * user's choices of 2026-12-22). Beside «My daily target» the user may
 * write a second number of their own, «On training days»: MuW never works
 * one out nor suggests one. On a training day the diary counts that one,
 * on any other day the usual one.
 *
 * A day is a training day when it has an activity the balance counts
 * (MuW's own, the gym too, or a workout another app saved in Apple Health),
 * walks aside. The user's tap on the day («Mark as rest day», «Mark as
 * training day») wins over that rule, for that day only.
 */

export type DayKind = "training" | "rest";

/** The days the user marked by hand: «2026-12-22» → "training". */
export type DayKinds = Readonly<Record<LocalDay, DayKind>>;

export const NO_DAY_KINDS: DayKinds = {};

/** How far back a day marked by hand is kept: older ones are let go when
 * one is written. */
export const DAY_KINDS_KEPT_DAYS = 400;

/** MuW's own sport of a walk (sports/walking.ts). */
const WALKING = "walking";

/** HKWorkoutActivityType.walking (health/workoutRoutes.ts). */
const HEALTH_WALKING = 52;

/**
 * Whether the day's activities make it a training day: one of MuW's that
 * is no walk, or a workout of another app that is no walk. `others` holds
 * only the workouts the balance counts (activityEnergy.ts, `dayEnergy`):
 * those MuW wrote itself, or that are an outing MuW has, are not in it.
 * The active energy of Health alone, without a workout, makes no training
 * day.
 */
export function trainsBy(
  activities: readonly EnergyActivity[],
  others: readonly EnergyWorkout[],
): boolean {
  return (
    // An API before TASK-251 says no sport: every run was a run.
    activities.some(({ activity }) => (activity.activity ?? "running") !== WALKING) ||
    others.some(({ workout }) => workout.activityType !== HEALTH_WALKING)
  );
}

/** What `trains` makes of a day without a tap. */
export function kindByRule(trains: boolean): DayKind {
  return trains ? "training" : "rest";
}

/** The kind of `day`: the user's tap when there is one, else the rule. */
export function dayKindOf(day: LocalDay, trains: boolean, kinds: DayKinds): DayKind {
  return Object.prototype.hasOwnProperty.call(kinds, day)
    ? kinds[day]
    : kindByRule(trains);
}

/**
 * The target of a day: the usual one, or the one «On training days» on a
 * training day when the user wrote one. Null with no target.
 */
export function dayTargetOf(
  target: number | null,
  trainingTarget: number | null,
  kind: DayKind,
): number | null {
  if (target === null) {
    return null;
  }
  return kind === "training" && trainingTarget !== null ? trainingTarget : target;
}

function isDayKind(value: unknown): value is DayKind {
  return value === "training" || value === "rest";
}

/** What of `data` are days marked by hand: an entry that does not read is
 * left out. */
export function dayKindsFrom(data: unknown): DayKinds {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return NO_DAY_KINDS;
  }
  const kept: Record<LocalDay, DayKind> = {};
  for (const [day, kind] of Object.entries(data as Record<string, unknown>)) {
    if (isLocalDay(day) && isDayKind(kind)) {
      kept[day] = kind;
    }
  }
  return kept;
}

/**
 * `kinds` with `day` marked `kind` by the user's tap. A tap that brings the
 * day back to what the rule says (`byRule`) takes the mark away; a day
 * after `today` is never marked. Days more than DAY_KINDS_KEPT_DAYS before
 * `today` are let go.
 */
export function withDayKind(
  kinds: DayKinds,
  day: LocalDay,
  kind: DayKind,
  byRule: DayKind,
  today: LocalDay,
): DayKinds {
  const oldest = addDays(today, -DAY_KINDS_KEPT_DAYS);
  const markable = isLocalDay(day) && day <= today && day >= oldest;
  const kept: Record<LocalDay, DayKind> = {};
  for (const [marked, value] of Object.entries(kinds)) {
    if (marked >= oldest && !(markable && marked === day)) {
      kept[marked] = value;
    }
  }
  if (markable && kind !== byRule) {
    kept[day] = kind;
  }
  return kept;
}
