import reads from "@shaperoute/shared-types/fixtures/reads.json";
import { RUN_ACTIVITIES } from "@shaperoute/shared-types";

import { READS, reads as said, readsHeaders } from "./reads";

// Ice hockey is in the contract and in no page yet (TASK-692 part A,
// ADR-0505): the app does not say it reads it, so the API never sends this
// phone a match of somebody else's. Part B, with its pages, says it.

test("the API knows ice hockey, and this app does not say it", () => {
  expect(RUN_ACTIVITIES).toContain("ice_hockey");
  expect(reads.kinds).toContain("ice_hockey");
  expect(READS).not.toContain("ice_hockey");
  expect(said()).not.toContain("ice_hockey");
  expect(readsHeaders()["X-MuW-Reads"]).not.toContain("ice_hockey");
  expect(reads.this_app.split(",")).not.toContain("ice_hockey");
});
