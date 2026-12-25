import { READS_COURT_BADGES, READS_COURT_HEAT } from "@shaperoute/shared-types";

import { readsHeaders, says } from "./reads";

// What the app says it reads back about the court of a match of basketball
// or tennis (TASK-552 part J3): `court_heat` only while the court matches
// are on, so that until then the header is the one of before and the API
// sends no court nor heat map to this phone (reads.py, docs/API.md).

const mockSwitch = { on: false };

jest.mock("../match/courtOn", () => ({
  get COURT_MATCHES_ON() {
    return mockSwitch.on;
  },
}));

afterEach(() => {
  mockSwitch.on = false;
});

test("off: no `court_heat`, the header as before", () => {
  expect(says()).not.toContain(READS_COURT_HEAT);
  expect(says(false)).not.toContain(READS_COURT_HEAT);
  expect(readsHeaders()["X-MuW-Reads"].split(",")).not.toContain("court_heat");
});

test("on: `court_heat` said last, after everything of before", () => {
  mockSwitch.on = true;
  const said = says();
  expect(READS_COURT_HEAT).toBe("court_heat");
  expect(said).toContain(READS_COURT_BADGES);
  expect(said[said.length - 1]).toBe(READS_COURT_HEAT);
  expect(says(true, false, false)).not.toContain(READS_COURT_HEAT);
  expect(readsHeaders()["X-MuW-Reads"].split(",")).toContain("court_heat");
});
