import {
  type GymPlanItem,
  type GymSet,
  MAX_GYM_PLAN_ITEMS,
} from "@shaperoute/shared-types";

import { MONTHS } from "../activities/activityText";
import { t } from "../i18n";
import { MAX_SETS } from "./planLimits";
import { entryKey, entryOf, fieldsOf } from "./setKinds";

/**
 * «Save as plan» (TASK-638, the user's D1 of 2026-12-22): the exercises of
 * a free workout as the items of a plan. An exercise once, in the order of
 * its first set; its sets counted, at most MAX_SETS; the values aimed at
 * are those of its last set, only the fields of its kind. Warm-up sets
 * (TASK-623 B) are left out, of the count and of the values; an exercise
 * with only those is not in the plan. A named exercise keeps its name.
 * No group: a free workout has no supersets (TASK-613). At most
 * MAX_GYM_PLAN_ITEMS items, the first ones.
 */
export function workoutToPlan(sets: readonly GymSet[]): GymPlanItem[] {
  // A Map keeps the order its keys came in: that of the first sets.
  const counted = new Map<string, { count: number; last: GymSet }>();
  for (const set of sets) {
    if (set.warmup === true) {
      continue;
    }
    const key = `${entryKey(entryOf(set))}|${set.kind}`;
    const before = counted.get(key);
    counted.set(key, { count: (before?.count ?? 0) + 1, last: set });
  }
  return [...counted.values()].slice(0, MAX_GYM_PLAN_ITEMS).map(({ count, last }) => {
    const entry = entryOf(last);
    const item: GymPlanItem =
      "exercise" in entry
        ? {
            exercise: entry.exercise,
            kind: entry.kind,
            sets: Math.min(count, MAX_SETS),
          }
        : {
            name: entry.name.trim(),
            kind: entry.kind,
            sets: Math.min(count, MAX_SETS),
          };
    for (const field of fieldsOf(entry)) {
      const value = last[field];
      if (value !== undefined) {
        item[field] = value;
      }
    }
    return item;
  });
}

/** The name written in at first (the user's D3): «Workout 22 Dec», in the
 * phone's calendar day the workout began on. */
export function planNameOf(startedMs: number): string {
  const day = new Date(startedMs);
  return t("Workout {date}", {
    date: t("{day} {month}", {
      day: String(day.getDate()),
      month: t(MONTHS[day.getMonth()]),
    }),
  });
}
