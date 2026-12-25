import assert from "node:assert/strict";
import { test } from "node:test";

import request from "../fixtures/group-run-ride-request.json" with { type: "json" };
import rides from "../fixtures/group-run-rides.json" with { type: "json" };
import type { GroupRunRide, GroupRunRideRequest, GroupRunRides } from "../src/index.ts";

// Car rides for an outing (TASK-626, ADR-0478): the bodies of
// services/api/shaperoute_api/group_run_rides.py.

const PERSON = ["public_id", "username", "photo", "photo_url"];
const RIDE = ["person", "kind", "seats", "mine"];

test("a ride says who, which of the two and the seats: never a place", () => {
  const body = rides as unknown as GroupRunRides;
  const all: GroupRunRide[] = [...body.drivers, ...body.looking];
  assert.ok(all.length > 0);
  for (const one of all) {
    assert.deepEqual(Object.keys(one).sort(), [...RIDE].sort());
    assert.deepEqual(Object.keys(one.person).sort(), [...PERSON].sort());
  }
});

test("who drives has 0 to 8 seats, who needs a ride none", () => {
  const body = rides as unknown as GroupRunRides;
  for (const one of body.drivers) {
    assert.equal(one.kind, "drive");
    assert.ok(Number.isInteger(one.seats) && (one.seats as number) >= 0);
    assert.ok((one.seats as number) <= 8);
  }
  for (const one of body.looking) {
    assert.equal(one.kind, "need");
    assert.equal(one.seats, null);
  }
});

test("one's own ride is the one marked mine", () => {
  const body = rides as unknown as GroupRunRides;
  assert.ok(body.may_ride);
  const mine = [...body.drivers, ...body.looking].filter((one) => one.mine);
  assert.deepEqual(mine, body.mine === null ? [] : [body.mine]);
});

test("a first offer asks for 1 to 8 seats", () => {
  const body = request as GroupRunRideRequest;
  assert.equal(body.kind, "drive");
  assert.ok(body.seats !== undefined && body.seats >= 1 && body.seats <= 8);
});
