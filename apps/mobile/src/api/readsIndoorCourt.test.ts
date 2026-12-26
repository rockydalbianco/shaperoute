import reads from "@shaperoute/shared-types/fixtures/reads.json";

import { READS, reads as said, readsHeaders } from "./reads";

// What the app says it reads about a match of basketball, tennis or padel
// indoors (TASK-552 part D1b-A): `indoor_court` only while the court
// matches are on, so that until then the header is the one of before and
// the API never sends this phone one (docs/API.md, reads.py).

const mockSwitch = { on: false };

jest.mock("../match/courtOn", () => ({
  get COURT_MATCHES_ON() {
    return mockSwitch.on;
  },
}));

afterEach(() => {
  mockSwitch.on = false;
});

/** The kinds of this app (reads.json) without `indoor_court`: the court
 * matches off. */
const WITHOUT_COURT = reads.this_app.replace(/,indoor_court$/, "");

test("off: the header is the one of before, without `indoor_court`", () => {
  expect(said()).not.toContain("indoor_court");
  // Golf has its own switch, on since part C8.
  expect(readsHeaders()).toEqual({
    "X-MuW-Reads": `${WITHOUT_COURT},photo_urls,golf_badges`,
  });
});

test("on: `indoor_court` is said after everything of before, a kind the API knows", () => {
  const before = said();
  mockSwitch.on = true;
  expect(said()).toEqual([...before, "indoor_court"]);
  expect(reads.kinds).toContain("indoor_court");
  expect(said()).toContain("indoor");
  expect(READS).not.toContain("indoor_court");
  // As the app of reads.json says it, since part K.
  expect(readsHeaders()).toEqual({
    "X-MuW-Reads": `${reads.this_app},photo_urls,court_badges,golf_badges,court_heat`,
  });
});
