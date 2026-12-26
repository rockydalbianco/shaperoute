import assert from "node:assert/strict";
import { test } from "node:test";

import weeks from "../fixtures/gym-week-changes.json" with { type: "json" };
import { type GymPlanWeekChange, MAX_GYM_PLAN_WEEK_CHANGES } from "../src/index.ts";

// The changes of single weeks of a plan (TASK-690 part C2): the cases the
// API's test_gym_week_changes.py works out, and the app will too.

const weekday = (iso: string): number => new Date(`${iso}T00:00:00Z`).getUTCDay() || 7;

test("the changes of the cases are of the contract", () => {
  for (const one of weeks.cases) {
    const changes: GymPlanWeekChange[] = one.week_changes;
    assert.ok(changes.length <= MAX_GYM_PLAN_WEEK_CHANGES);
    for (const change of changes) {
      assert.match(change.week, /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(weekday(change.week), 1, one.name);
      assert.notEqual(change.to, change.day);
    }
    const once = new Set(changes.map((change) => `${change.week} ${change.day}`));
    assert.equal(once.size, changes.length, one.name);
  }
});

test("each case says every workout of its week once, and only those missed", () => {
  assert.equal(new Set(weeks.cases.map((one) => one.name)).size, weeks.cases.length);
  for (const one of weeks.cases) {
    const found = one.days.flatMap((day) => day.workouts.map((workout) => workout.day));
    assert.deepEqual(
      found.sort((a, b) => a - b),
      one.planned.map((workout) => workout.day),
      one.name,
    );
    for (const day of one.days) {
      const there = day.workouts.map((workout) => workout.day);
      assert.ok(
        day.missed.every((missed) => there.includes(missed)),
        one.name,
      );
    }
  }
});
