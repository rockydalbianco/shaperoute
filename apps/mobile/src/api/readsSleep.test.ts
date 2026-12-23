import reads from "@shaperoute/shared-types/fixtures/reads.json";

import { sleepPostsOn } from "../health/sleepModules";
import { READS, reads as said, readsHeaders, readsHeadersWith } from "./reads";

// What the app says it reads about the post of a night of sleep (TASK-467
// part E): `sleep` only while the sleep is on, as it is everywhere since
// part C (`this_app` of the JSON ends with it). Off, the header is the one
// of before and the API never sends one.

// The court matches are on since TASK-552 part K; this file tells the
// switch of the sleep alone, with them off.
jest.mock("../match/courtOn", () => ({ COURT_MATCHES_ON: false }));
// Golf too, on since part C8.
jest.mock("../golf/golfOn", () => ({ GOLF_ON: false }));

jest.mock("../health/sleepModules", () => ({
  ...jest.requireActual("../health/sleepModules"),
  sleepPostsOn: jest.fn(() => false),
}));

const on = jest.mocked(sleepPostsOn);
/** What the app said before the sleep. */
const BEFORE = reads.this_app.replace(/,sleep,indoor_court$/, "");
/** This app's kinds with the court matches off (they are mocked off here). */
const WITHOUT_COURT = reads.this_app.replace(/,indoor_court$/, "");

test("off: the header is the one of before, without `sleep`", () => {
  on.mockReturnValue(false);
  expect(said()).toEqual(READS);
  expect(BEFORE).not.toBe(WITHOUT_COURT);
  expect(readsHeaders()).toEqual({ "X-MuW-Reads": `${BEFORE},photo_urls` });
  expect(readsHeaders()["X-MuW-Reads"].split(",")).not.toContain("sleep");
  expect(readsHeadersWith("post")["X-MuW-Reads"]).toBe(`${BEFORE},photo_urls,post`);
});

test("on: `sleep` is said after everything of before, a kind the API knows", () => {
  on.mockReturnValue(true);
  expect(said()).toEqual([...READS, "sleep"]);
  expect(reads.kinds).toContain("sleep");
  expect(readsHeaders()).toEqual({ "X-MuW-Reads": `${WITHOUT_COURT},photo_urls` });
  expect(readsHeadersWith("post")["X-MuW-Reads"]).toBe(
    `${WITHOUT_COURT},photo_urls,post`,
  );
});

test("the list of before is never changed by the switch", () => {
  on.mockReturnValue(true);
  said();
  expect(READS).not.toContain("sleep");
});
