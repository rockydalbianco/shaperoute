import type { GymSession, GymSet } from "@shaperoute/shared-types";

import { weightLabel } from "../body/bodyUnits";
import { t } from "../i18n";
import type { Units } from "../units/units";
import { changeLabel, historyKey, type WaitingWorkout } from "./exerciseHistory";
import { liftedKg } from "./GymEndSummary";
import { entryOf } from "./setKinds";
import { WEIGHT_HELPS } from "./weightHelps";
import { activeMs, type Workout } from "./workout";

/**
 * How a workout went against the last one of the same plan (TASK-664): «vs
 * last Push: +320 kg · 4 min faster», under its totals. Said, not judged:
 * less weight or more time reads the same way.
 */

/** Two workouts are of the same day of a plan when more than this share of
 * their exercises is in both: the days of a program have one key, and the two
 * of the guided one without equipment have just half of theirs in both. */
const SAME_DAY = 0.5;

/** A workout before this one, as far as it counts here. */
export type PastWorkout = Pick<
  GymSession,
  "id" | "plan" | "started_at" | "duration_s" | "sets"
>;

/** A workout still on the phone (gymOutbox.ts), as the API will give it. */
export function pastOf({ key, request }: WaitingWorkout): PastWorkout {
  const ms = Date.parse(request.ended_at) - Date.parse(request.started_at);
  const paused = (request.pauses ?? []).reduce(
    (total, pause) => total + pause.to_s - pause.from_s,
    0,
  );
  return {
    id: key,
    started_at: request.started_at,
    duration_s: ms / 1000 - paused,
    sets: request.sets ?? [],
    ...(request.plan === undefined ? {} : { plan: request.plan }),
  };
}

/** Warm-up sets are neither exercises done nor weight lifted. */
function counted(sets: readonly GymSet[]): GymSet[] {
  return sets.filter((set) => set.warmup !== true);
}

/** The kilograms lifted: the help of a machine is not among them. */
function lifted(sets: readonly GymSet[]): number {
  return liftedKg(
    sets.filter((set) => set.exercise === undefined || !WEIGHT_HELPS.has(set.exercise)),
  );
}

function sameDay(a: readonly GymSet[], b: readonly GymSet[]): boolean {
  const first = new Set(a.map((set) => historyKey(entryOf(set))));
  const second = new Set(b.map((set) => historyKey(entryOf(set))));
  const both = [...first].filter((key) => second.has(key)).length;
  const all = first.size + second.size - both;
  return all > 0 && both / all > SAME_DAY;
}

/**
 * The line of `workout` against the latest of `past` with the same plan and
 * about the same exercises; null for a free workout, without one, and when
 * nothing changed. `past` has no holes: with the latest one missing, the line
 * would name another. The time is without the pauses and with the rests on
 * both sides, their difference in whole minutes.
 */
export function versusLast(
  workout: Workout,
  past: readonly PastWorkout[],
  units: Units,
): string | null {
  const plan = workout.plan;
  if (plan == null) {
    return null;
  }
  const now = counted(workout.sets);
  const last = past
    .filter(
      (one) =>
        one.plan === plan.key &&
        one.id !== workout.key &&
        Date.parse(one.started_at) < workout.startedMs &&
        sameDay(now, counted(one.sets)),
    )
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))[0];
  if (last === undefined) {
    return null;
  }
  const kg = lifted(now) - lifted(counted(last.sets));
  const ms = activeMs(workout, workout.endedMs ?? workout.startedMs);
  const minutes = Math.round((last.duration_s * 1000 - ms) / 60_000);
  const changes = [
    ...(weightLabel(Math.abs(kg), units) === weightLabel(0, units)
      ? []
      : [changeLabel("estimated_1rm_kg", kg, units)]),
    ...(minutes === 0
      ? []
      : [
          t(minutes > 0 ? "{count} min faster" : "{count} min slower", {
            count: String(Math.abs(minutes)),
          }),
        ]),
  ];
  return changes.length === 0
    ? null
    : t("vs last {plan}: {changes}", {
        plan: plan.name,
        changes: changes.join(" · "),
      });
}
