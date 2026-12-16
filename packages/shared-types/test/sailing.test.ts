import assert from "node:assert/strict";
import { test } from "node:test";

import seaError from "../fixtures/api-error-sea-distance.json" with { type: "json" };
import contract from "../fixtures/contract.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import request from "../fixtures/route-request.json" with { type: "json" };
import sailRequest from "../fixtures/route-request-sailing.json" with { type: "json" };
import {
  type ApiError,
  READS_SAIL_ROUTES,
  RECORD_ACTIVITIES,
  ROUTE_REASONS,
  SHAPES,
} from "../src/index.ts";

// Sailing draws shapes on the API since TASK-533 part G2b (ADR-0448): a
// shape of the catalogue in a sailor's band, 2-10 nautical miles, up to 5 at
// sea. The API reads the same request and answers the same error
// (services/api/tests/test_sailing_routes_api.py); this app plans it with
// part G3, and until then shows only the outings recorded without a shape.

const NM_M = 1_852;

test("a sailing request is a route request the API reads before this app plans one", () => {
  // The API draws sailing since part G2b; the app plans it only with part
  // G3, so the contract of this app keeps it recorded without a shape.
  assert.deepEqual(Object.keys(sailRequest).sort(), Object.keys(request).sort());
  assert.equal(sailRequest.activity, "sailing");
  assert.ok((SHAPES as readonly string[]).includes(sailRequest.shape));
  assert.ok(2 * NM_M <= sailRequest.distance_m && sailRequest.distance_m <= 10 * NM_M);
  assert.ok((RECORD_ACTIVITIES as readonly string[]).includes("sailing"));
  assert.ok(!contract.activities.includes("sailing"));
});

test("at sea past 5 NM the API says why, with the 5 NM to ask for", () => {
  const typed: ApiError = seaError as ApiError;
  assert.equal(typed.error.code, "shape_not_drawable");
  assert.equal(typed.error.reason, "sea_distance");
  assert.equal(typed.error.suggested_distance_m, 5 * NM_M);
  assert.deepEqual([...ROUTE_REASONS], ["sea_distance"]);
});

test("only an app that says sail_routes reads the routes under sail", () => {
  // The last kind of the API; this app does not say it yet (part G3 does,
  // with «Draw a route»), so it reads only the outings recorded without one.
  assert.equal(READS_SAIL_ROUTES, "sail_routes");
  assert.equal(reads.kinds.at(-1), READS_SAIL_ROUTES);
  const app = reads.this_app.split(",");
  assert.ok(app.includes("sailing"));
  assert.ok(!app.includes(READS_SAIL_ROUTES));
});
