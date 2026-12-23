import reads from "@shaperoute/shared-types/fixtures/reads.json";

import { READS, reads as said, readsHeaders, readsHeadersWith } from "./reads";

// What the app says it reads about a member's recipe posted (TASK-564 part
// C1): `recipes` only while the users' recipes are on, so that until part E
// the header is the one of before and the API never sends this phone a
// recipe post. `this_app` of the JSON gets `recipes` with part E.

// The court matches are on since TASK-552 part K; this file tells the
// switch of the sleep alone, with them off.
jest.mock("../match/courtOn", () => ({ COURT_MATCHES_ON: false }));
// Golf too, on since part C8.
jest.mock("../golf/golfOn", () => ({ GOLF_ON: false }));

/** This app's kinds with the court matches off (they are mocked off here). */
const WITHOUT_COURT = reads.this_app.replace(/,indoor_court$/, "");

const mockSwitch = { on: false };

jest.mock("../nutrition/userRecipes/userRecipesOn", () => ({
  get USER_RECIPES_ON() {
    return mockSwitch.on;
  },
}));

afterEach(() => {
  mockSwitch.on = false;
});

test("off: the header is the one of before, without `recipes`", () => {
  expect(said()).not.toContain("recipes");
  expect(readsHeaders()).toEqual({ "X-MuW-Reads": `${WITHOUT_COURT},photo_urls` });
  expect(readsHeadersWith("post")["X-MuW-Reads"]).toBe(
    `${WITHOUT_COURT},photo_urls,post`,
  );
});

test("on: `recipes` is said after everything of before, a kind the API knows", () => {
  const before = said();
  mockSwitch.on = true;
  expect(said()).toEqual([...before, "recipes"]);
  expect(reads.kinds).toContain("recipes");
  expect(readsHeaders()).toEqual({
    "X-MuW-Reads": `${WITHOUT_COURT},recipes,photo_urls`,
  });
  expect(readsHeadersWith("post")["X-MuW-Reads"]).toBe(
    `${WITHOUT_COURT},recipes,photo_urls,post`,
  );
});

test("the list of before is never changed by the switch", () => {
  mockSwitch.on = true;
  said();
  expect(READS).not.toContain("recipes");
});
