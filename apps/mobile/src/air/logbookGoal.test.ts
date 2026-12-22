import session from "@shaperoute/shared-types/fixtures/session.json";

import { setCurrentOwner } from "../account/currentOwner";
import { type LogbookFlight, type YearOf, NO_SUMS, byYear } from "./logbook";
import {
  type Goals,
  LOGBOOK_GOAL_FILE,
  MAX_GOAL,
  goalFields,
  goalFromFields,
  goalOf,
  goalProgress,
  goalYear,
  goalsOf,
  isYearGoal,
  phoneGoalShelf,
  withGoal,
  yearProgress,
} from "./logbookGoal";
import { LOGBOOK_GOAL_ON } from "./logbookGoalSwitch";

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const HOUR = 3600;

/** The tests' clock: the year in UTC, so no phone's time zone moves it. */
const utcYear: YearOf = (ms) => new Date(ms).getUTCFullYear();

function flight(key: string, startIso: string, durationS: number): LogbookFlight {
  return {
    key,
    startMs: Date.parse(startIso),
    durationS,
    distanceM: 1000,
    start: null,
    place: null,
  };
}

describe("the switch", () => {
  it("is off until the user's yes", () => {
    expect(LOGBOOK_GOAL_ON).toBe(false);
  });
});

describe("isYearGoal", () => {
  it("takes hours, flights or both, whole from 1 to 9999", () => {
    expect(isYearGoal({ hours: 50 })).toBe(true);
    expect(isYearGoal({ flights: 60 })).toBe(true);
    expect(isYearGoal({ hours: 50, flights: 60 })).toBe(true);
    expect(isYearGoal({ hours: 1, flights: MAX_GOAL })).toBe(true);
  });

  it("refuses nothing at all, broken or out-of-bound values", () => {
    expect(isYearGoal({})).toBe(false);
    expect(isYearGoal({ hours: 0 })).toBe(false);
    expect(isYearGoal({ hours: -5 })).toBe(false);
    expect(isYearGoal({ hours: 2.5 })).toBe(false);
    expect(isYearGoal({ flights: MAX_GOAL + 1 })).toBe(false);
    expect(isYearGoal({ hours: "50" })).toBe(false);
    expect(isYearGoal({ hours: 50, minutes: 3 })).toBe(false);
    expect(isYearGoal({ hours: Number.NaN })).toBe(false);
    expect(isYearGoal(null)).toBe(false);
    expect(isYearGoal([50])).toBe(false);
    expect(isYearGoal(50)).toBe(false);
  });
});

describe("goalsOf", () => {
  it("keeps every year that reads as one", () => {
    expect(
      goalsOf({ "2025": { hours: 40 }, "2026": { hours: 50, flights: 60 } }),
    ).toEqual({
      "2025": { hours: 40 },
      "2026": { hours: 50, flights: 60 },
    });
  });

  it("leaves out a broken year and keeps the others", () => {
    expect(
      goalsOf({
        "2025": { hours: -1 },
        "2026": { flights: 60 },
        "26": { hours: 10 },
        next: { hours: 10 },
      }),
    ).toEqual({ "2026": { flights: 60 } });
  });

  it("is no goal for a file that is not one, never an error", () => {
    for (const broken of [null, undefined, 7, "2026", [], [{ hours: 5 }], true]) {
      expect(goalsOf(broken)).toEqual({});
    }
  });
});

describe("withGoal and goalOf", () => {
  it("writes a year's goal and leaves the others", () => {
    const goals = withGoal({ "2025": { hours: 40 } }, 2026, { hours: 50 });
    expect(goals).toEqual({ "2025": { hours: 40 }, "2026": { hours: 50 } });
    expect(goalOf(goals, 2026)).toEqual({ hours: 50 });
    expect(goalOf(goals, 2027)).toBeNull();
  });

  it("changes a year's goal, and removes it on null", () => {
    const goals: Goals = { "2025": { hours: 40 }, "2026": { hours: 50 } };
    expect(withGoal(goals, 2026, { flights: 60 })).toEqual({
      "2025": { hours: 40 },
      "2026": { flights: 60 },
    });
    expect(withGoal(goals, 2026, null)).toEqual({ "2025": { hours: 40 } });
    expect(withGoal(goals, 2030, null)).toEqual(goals);
  });
});

describe("goalFromFields", () => {
  it("reads hours, flights or both", () => {
    expect(goalFromFields("50", "")).toEqual({ kind: "some", goal: { hours: 50 } });
    expect(goalFromFields("", "60")).toEqual({ kind: "some", goal: { flights: 60 } });
    expect(goalFromFields(" 50 ", "60")).toEqual({
      kind: "some",
      goal: { hours: 50, flights: 60 },
    });
    expect(goalFromFields("0", "60")).toEqual({ kind: "some", goal: { flights: 60 } });
  });

  it("gives none for empty fields or only zeros", () => {
    expect(goalFromFields("", "")).toEqual({ kind: "none" });
    expect(goalFromFields("0", "  ")).toEqual({ kind: "none" });
    expect(goalFromFields("0000", "0")).toEqual({ kind: "none" });
  });

  it("refuses what is not a whole number of at most four digits", () => {
    for (const [hours, flights] of [
      ["10000", ""],
      ["", "12345"],
      ["2.5", ""],
      ["-3", ""],
      ["", "abc"],
      ["5 0", ""],
    ] as const) {
      expect(goalFromFields(hours, flights)).toEqual({ kind: "invalid" });
    }
  });

  it("takes the bound itself, and what it gives reads back from the file", () => {
    const form = goalFromFields(String(MAX_GOAL), String(MAX_GOAL));
    expect(form).toEqual({
      kind: "some",
      goal: { hours: MAX_GOAL, flights: MAX_GOAL },
    });
    if (form.kind === "some") {
      expect(isYearGoal(form.goal)).toBe(true);
    }
  });
});

describe("goalFields", () => {
  it("fills the sheet back with what was written", () => {
    expect(goalFields(null)).toEqual({ hours: "", flights: "" });
    expect(goalFields({ hours: 50 })).toEqual({ hours: "50", flights: "" });
    expect(goalFields({ hours: 50, flights: 60 })).toEqual({
      hours: "50",
      flights: "60",
    });
  });

  it("goes round through the sheet unchanged", () => {
    const goal = { hours: 50, flights: 60 };
    const { hours, flights } = goalFields(goal);
    expect(goalFromFields(hours, flights)).toEqual({ kind: "some", goal });
  });
});

describe("goalProgress", () => {
  it("gives one bar for each number written", () => {
    const sums = { flights: 41, durationS: 32 * HOUR + 40 * 60, distanceM: 0 };
    expect(goalProgress({ hours: 50 }, sums)).toEqual({
      hours: { done: 32, goal: 50, fraction: (32 * HOUR + 40 * 60) / (50 * HOUR) },
      flights: null,
    });
    expect(goalProgress({ flights: 60 }, sums)).toEqual({
      hours: null,
      flights: { done: 41, goal: 60, fraction: 41 / 60 },
    });
    const both = goalProgress({ hours: 50, flights: 60 }, sums);
    expect(both.hours?.done).toBe(32);
    expect(both.flights?.done).toBe(41);
  });

  it("writes the hours done whole, rounded down", () => {
    const sums = { flights: 1, durationS: 2 * HOUR - 1, distanceM: 0 };
    expect(goalProgress({ hours: 10 }, sums).hours?.done).toBe(1);
  });

  it("stays full past the goal, and the true number is read", () => {
    const sums = { flights: 75, durationS: 54 * HOUR, distanceM: 0 };
    const bars = goalProgress({ hours: 50, flights: 60 }, sums);
    expect(bars.hours).toEqual({ done: 54, goal: 50, fraction: 1 });
    expect(bars.flights).toEqual({ done: 75, goal: 60, fraction: 1 });
  });

  it("is empty with nothing flown", () => {
    expect(goalProgress({ hours: 50, flights: 60 }, NO_SUMS)).toEqual({
      hours: { done: 0, goal: 50, fraction: 0 },
      flights: { done: 0, goal: 60, fraction: 0 },
    });
  });
});

describe("yearProgress", () => {
  const flights = [
    flight("a", "2026-03-01T10:00:00Z", 2 * HOUR),
    flight("b", "2026-07-15T12:00:00Z", 3 * HOUR),
    flight("c", "2025-08-01T12:00:00Z", 5 * HOUR),
  ];

  it("counts the year's flights as «By year» counts them", () => {
    const years = byYear(flights, utcYear);
    expect(yearProgress({ "2026": { hours: 10, flights: 4 } }, years, 2026)).toEqual({
      hours: { done: 5, goal: 10, fraction: 0.5 },
      flights: { done: 2, goal: 4, fraction: 0.5 },
    });
    // A past year keeps its own goal and its own flights.
    expect(yearProgress({ "2025": { hours: 10 } }, years, 2025)?.hours?.done).toBe(5);
  });

  it("is null without a goal for the year", () => {
    const years = byYear(flights, utcYear);
    expect(yearProgress({ "2025": { hours: 10 } }, years, 2026)).toBeNull();
    expect(yearProgress({}, years, 2026)).toBeNull();
  });

  it("counts a flight across midnight on 31 December in the year it began", () => {
    const late = flight("nye", "2026-12-31T23:30:00Z", 2 * HOUR);
    const years = byYear([...flights, late], utcYear);
    const goals: Goals = { "2026": { hours: 10 }, "2027": { hours: 10 } };
    expect(yearProgress(goals, years, 2026)?.hours?.done).toBe(7);
    expect(yearProgress(goals, years, 2027)).toEqual({
      hours: { done: 0, goal: 10, fraction: 0 },
      flights: null,
    });
  });

  it("follows a flight imported or deleted", () => {
    const goals: Goals = { "2026": { flights: 4 } };
    const imported = flight("igc", "2026-09-01T09:00:00Z", HOUR);
    expect(
      yearProgress(goals, byYear([...flights, imported], utcYear), 2026)?.flights?.done,
    ).toBe(3);
    expect(
      yearProgress(goals, byYear(flights.slice(1), utcYear), 2026)?.flights?.done,
    ).toBe(1);
  });

  it("starts a new year with no goal (answer 3)", () => {
    const goals: Goals = { "2026": { hours: 50 } };
    const newYear = goalYear(Date.parse("2027-01-01T08:00:00Z"), utcYear);
    expect(newYear).toBe(2027);
    expect(yearProgress(goals, byYear(flights, utcYear), newYear)).toBeNull();
  });
});

describe("the phone's file", () => {
  const ME = session.user.id;
  const OTHER = ME + 1;

  beforeEach(() => {
    files.clear();
    setCurrentOwner(null);
  });

  afterAll(() => {
    setCurrentOwner(null);
  });

  it("is the account's own: another account never reads it", () => {
    expect(LOGBOOK_GOAL_FILE).toBe("logbook-goal.json");
    setCurrentOwner(ME);
    expect(phoneGoalShelf.save({ "2026": { hours: 50 } })).toBe(true);
    expect(phoneGoalShelf.load()).toEqual({ "2026": { hours: 50 } });
    setCurrentOwner(OTHER);
    expect(phoneGoalShelf.load()).toEqual({});
    setCurrentOwner(ME);
    expect(phoneGoalShelf.load()).toEqual({ "2026": { hours: 50 } });
  });

  it("removes the file when no goal is left", () => {
    setCurrentOwner(ME);
    phoneGoalShelf.save({ "2026": { hours: 50 } });
    expect(phoneGoalShelf.save(withGoal(phoneGoalShelf.load(), 2026, null))).toBe(true);
    expect(phoneGoalShelf.load()).toEqual({});
    expect([...files.keys()].some((name) => name.includes(LOGBOOK_GOAL_FILE))).toBe(
      false,
    );
  });

  it("reads a broken file as no goal, never an error", () => {
    setCurrentOwner(ME);
    phoneGoalShelf.save({ "2026": { hours: 50 } });
    for (const name of [...files.keys()]) {
      files.set(name, "{ not json");
    }
    expect(phoneGoalShelf.load()).toEqual({});
    for (const name of [...files.keys()]) {
      files.set(name, JSON.stringify({ "2026": { hours: -4 } }));
    }
    expect(phoneGoalShelf.load()).toEqual({});
  });
});
