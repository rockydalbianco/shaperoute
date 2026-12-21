import assert from "node:assert/strict";
import { test } from "node:test";

import asking from "../fixtures/group-run-attended-asking.json" with { type: "json" };
import attended from "../fixtures/group-run-attended.json" with { type: "json" };
import counts from "../fixtures/group-runs-attended-counts.json" with { type: "json" };
import type {
  GroupRunAttended,
  GroupRunAttendedPerson,
  GroupRunsAttendedCounts,
} from "../src/index.ts";

// «Who was there» (TASK-612, ADR-0476): the bodies of
// services/api/shaperoute_api/group_run_attended.py.

const NEVER_SHOWN = ["started_at", "duration_s", "pace", "heart_rate", "photos"];

test("who was there carries no time, pace or heart rate", () => {
  const body = attended as unknown as GroupRunAttended;
  assert.equal(body.people.length, body.count);
  for (const one of body.people) {
    for (const key of NEVER_SHOWN) {
      assert.equal(key in one, false, key);
    }
    const person: GroupRunAttendedPerson = one;
    assert.ok(person.line.length >= 2);
    for (const [lat, lon] of person.line) {
      assert.ok(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180);
    }
  }
});

test("only who may add is offered its fitting activities", () => {
  const over = attended as unknown as GroupRunAttended;
  assert.equal(over.may_add, false);
  assert.deepEqual(over.fitting, []);
  const open = asking as unknown as GroupRunAttended;
  assert.equal(open.may_add, true);
  for (const one of open.fitting) {
    assert.match(one.key, /^[a-z0-9]{8,40}$/);
    assert.ok(!Number.isNaN(Date.parse(one.started_at)));
  }
});

test("the counts are one number per outing", () => {
  const body = counts as unknown as GroupRunsAttendedCounts;
  const ids = body.outings.map((one) => one.group_run_id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(body.outings.every((one) => Number.isInteger(one.count) && one.count >= 0));
});
