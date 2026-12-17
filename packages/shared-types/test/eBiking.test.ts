import assert from "node:assert/strict";
import { test } from "node:test";

import contract from "../fixtures/contract.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import runActivities from "../fixtures/run-activities.json" with { type: "json" };
import eBikeRequest from "../fixtures/route-request-e_biking.json" with { type: "json" };
import request from "../fixtures/route-request.json" with { type: "json" };
import {
  ACTIVITIES,
  API_ACTIVITIES,
  DISTANCE_LIMITS_M,
  RUN_ACTIVITIES,
  SHAPES,
  type PersonalBest,
} from "../src/index.ts";
import { E_BIKING } from "../src/sports/index.ts";

// An e-bike ride (TASK-605 part A1, ADR-0471): 10–30 km, drawn as a ride on
// the bike network, after the gravel ride (route_engine/walking.py). The API
// reads the same request (services/api/tests/test_e_biking_api.py).

test("an e-bike ride is an activity of the API, 10 to 30 km, a ride's", () => {
  assert.equal(E_BIKING.activity, "e_biking");
  assert.deepEqual([...DISTANCE_LIMITS_M.e_biking], [10_000, 30_000]);
  assert.deepEqual(contract.distance_limits_m.e_biking, [10_000, 30_000]);
  assert.deepEqual(DISTANCE_LIMITS_M.e_biking, DISTANCE_LIMITS_M.cycling);
  assert.ok((API_ACTIVITIES as readonly string[]).includes("e_biking"));
  assert.ok((RUN_ACTIVITIES as readonly string[]).includes("e_biking"));
});

test("it comes after the gravel ride, the last of the planned ones", () => {
  assert.equal(ACTIVITIES.indexOf("e_biking"), ACTIVITIES.indexOf("gravel_biking") + 1);
  assert.equal(ACTIVITIES.at(-1), "e_biking");
  assert.deepEqual(contract.activities, [...ACTIVITIES]);
  assert.deepEqual(runActivities.run_activities, [...RUN_ACTIVITIES]);
});

test("the request of an e-bike ride has the fields of a run's", () => {
  assert.deepEqual(Object.keys(eBikeRequest).sort(), Object.keys(request).sort());
  assert.equal(eBikeRequest.activity, "e_biking");
  const [lowest, highest] = E_BIKING.distanceM;
  assert.ok(lowest <= eBikeRequest.distance_m && eBikeRequest.distance_m <= highest);
  assert.ok((SHAPES as readonly string[]).includes(eBikeRequest.shape));
});

test("its bests are its own", () => {
  const best: PersonalBest["sport"] = "e_biking";
  assert.equal(best, "e_biking");
});

// The apps of before (OTA 39–43, build 1.2.2) never say `e_biking` in
// X-MuW-Reads: the API leaves e-bike rides out of every list it gives them
// (ADR-0328). This app says it, as it shows one (its sport, its sign).
test("the API knows the kind, this app says it, those of before do not", () => {
  assert.ok(reads.kinds.includes("e_biking"));
  assert.equal(
    reads.kinds.indexOf("e_biking"),
    reads.kinds.indexOf("gravel_biking") + 1,
  );
  assert.ok(!reads.old_app_activities.includes("e_biking"));
  const said = reads.this_app.split(",");
  assert.equal(said.indexOf("e_biking"), said.indexOf("gravel_biking") + 1);
});
