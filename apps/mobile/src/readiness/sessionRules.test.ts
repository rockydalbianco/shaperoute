/**
 * The session of the day (TASK-603 parts C1 and C2): one rule a test, the
 * paces of `runPace.ts`, the watts of the FTP, at most two sports, the easy
 * days with stretching or yoga.
 */
import {
  EASY_RIDE_MIN,
  EASY_RIDE_TRAIN_MIN,
  EASY_RUN_MIN,
  EASY_RUN_TRAIN_MIN,
  REST_YOGA,
  type SessionInput,
  sessionOfDay,
  sessionWord,
  sportsOf,
  wattsOf,
  WHOLE_BODY,
} from "./sessionRules";

const PACE = 300; // 5:00 a km over 10 km
const FTP = 250; // watts

function input(extra: Partial<SessionInput> = {}): SessionInput {
  return {
    readiness: { word: "train", easyOnly: null },
    sports: ["run", "gym"],
    lastSport: "run",
    pace10kS: PACE,
    ftpW: FTP,
    ...extra,
  };
}

describe("the word of the session", () => {
  it("makes «Train» easy when the score asks for an easy session", () => {
    expect(sessionWord({ word: "train", easyOnly: null })).toBe("train");
    expect(sessionWord({ word: "train", easyOnly: "intensity" })).toBe("easy");
    expect(sessionWord({ word: "rest", easyOnly: "learning" })).toBe("rest");
  });
});

describe("run", () => {
  it("Train: 6 × 400 m at the repeats' pace (10 km pace − 25 s/km)", () => {
    expect(sessionOfDay(input())[0]).toEqual({
      kind: "run",
      plan: "repeats",
      reps: 6,
      repM: 400,
      paceS: PACE - 25,
    });
  });

  it("Go easy: an easy run of 30 min at the easy pace (+1:05/km)", () => {
    const rows = sessionOfDay(input({ readiness: { word: "easy", easyOnly: null } }));
    expect(rows[0]).toEqual({
      kind: "run",
      plan: "easy",
      minutes: EASY_RUN_MIN,
      paceS: PACE + 65,
    });
  });

  it("a «Train» day made easy: 40 min easy", () => {
    const rows = sessionOfDay(
      input({ readiness: { word: "train", easyOnly: "intensity" } }),
    );
    expect(rows[0]).toMatchObject({ plan: "easy", minutes: EASY_RUN_TRAIN_MIN });
  });

  it("Rest: no run", () => {
    const rows = sessionOfDay(input({ readiness: { word: "rest", easyOnly: null } }));
    expect(rows.some((row) => row.kind === "run")).toBe(false);
  });

  it("without a pace, the same session by feel", () => {
    for (const pace10kS of [null, Number.NaN, 0]) {
      expect(sessionOfDay(input({ pace10kS }))[0]).toMatchObject({
        plan: "repeats",
        paceS: null,
      });
    }
  });
});

describe("bike", () => {
  const ride = (extra: Partial<SessionInput> = {}) =>
    sessionOfDay(input({ sports: ["ride"], ...extra }))[0];

  it("Train: 2 × 20 min at sweet spot (88–94% of the FTP), 5 min easy between", () => {
    expect(ride()).toEqual({
      kind: "ride",
      plan: "sweetSpot",
      reps: 2,
      minutes: 20,
      restMin: 5,
      watts: { low: 220, high: 235 },
    });
  });

  it("Go easy: 45 min in zone 2 (56–75% of the FTP)", () => {
    expect(ride({ readiness: { word: "easy", easyOnly: null } })).toEqual({
      kind: "ride",
      plan: "easy",
      minutes: EASY_RIDE_MIN,
      watts: { low: 140, high: 188 },
    });
  });

  it("a «Train» day made easy: 60 min in zone 2", () => {
    expect(ride({ readiness: { word: "train", easyOnly: "intensity" } })).toMatchObject(
      {
        plan: "easy",
        minutes: EASY_RIDE_TRAIN_MIN,
      },
    );
  });

  it("Rest: no ride", () => {
    const rows = sessionOfDay(
      input({ sports: ["ride"], readiness: { word: "rest", easyOnly: null } }),
    );
    expect(rows.map((row) => row.kind)).toEqual(["yoga"]);
  });

  it("without an FTP, the same session by feel", () => {
    for (const ftpW of [null, Number.NaN, 0, -5]) {
      expect(ride({ ftpW })).toMatchObject({ plan: "sweetSpot", watts: null });
    }
  });

  it("rounds the watts to whole numbers", () => {
    expect(wattsOf({ low: 0.56, high: 0.75 }, 233)).toEqual({ low: 130, high: 175 });
    expect(wattsOf({ low: 0.56, high: 0.75 }, null)).toBeNull();
  });
});

describe("gym", () => {
  it("as planned, a set less, or none, as the word says", () => {
    const gym = (word: "train" | "easy" | "rest") =>
      sessionOfDay(input({ sports: ["gym"], readiness: { word, easyOnly: null } }))[0];
    expect(gym("train")).toEqual({ kind: "gym", plan: "asPlanned" });
    expect(gym("easy")).toEqual({ kind: "gym", plan: "lighter" });
    expect(gym("rest")).toEqual({ kind: "gym", plan: "rest" });
  });
});

describe("the easy days", () => {
  it("Go easy: stretching after the last sport, or the whole body", () => {
    const easy = { word: "easy" as const, easyOnly: null };
    expect(sessionOfDay(input({ readiness: easy })).at(-1)).toEqual({
      kind: "stretch",
      category: "running_after",
    });
    expect(sessionOfDay(input({ readiness: easy, lastSport: "gym" })).at(-1)).toEqual({
      kind: "stretch",
      category: "gym_after",
    });
    for (const lastSport of [null, "calm", "other"] as const) {
      expect(sessionOfDay(input({ readiness: easy, lastSport })).at(-1)).toEqual({
        kind: "stretch",
        category: WHOLE_BODY,
      });
    }
  });

  it("Rest: a gentle yoga practice", () => {
    const rows = sessionOfDay(input({ readiness: { word: "rest", easyOnly: null } }));
    expect(rows.at(-1)).toEqual({ kind: "yoga", practice: REST_YOGA });
  });

  it("Train: no stretching or yoga row", () => {
    expect(sessionOfDay(input()).map((row) => row.kind)).toEqual(["run", "gym"]);
  });
});

describe("the sports", () => {
  it("keeps run, bike and gym, at most two, in their order, once each", () => {
    const rows = sessionOfDay(input({ sports: ["calm", "gym", "gym", "ride", "run"] }));
    expect(rows.map((row) => row.kind)).toEqual(["gym", "ride"]);
  });

  it("suggests nothing on a «Train» day without run, bike or gym", () => {
    expect(sessionOfDay(input({ sports: ["calm", "other"] }))).toEqual([]);
    expect(sessionOfDay(input({ sports: [] }))).toEqual([]);
  });

  it("counts the sports of the last 28 days, the most done first", () => {
    const today = new Date(2026, 11, 12, 7, 30);
    const on = (daysBack: number, hour = 18) => new Date(2026, 11, 12 - daysBack, hour);
    const { sports, lastSport } = sportsOf(
      [
        { kind: "gym", startedAt: on(1) },
        { kind: "run", startedAt: on(5) },
        { kind: "run", startedAt: on(9) },
        { kind: "ride", startedAt: on(30) },
        { kind: "calm", startedAt: on(0, 6) },
        { kind: "gym", startedAt: new Date(Number.NaN) },
      ],
      today,
    );
    expect(sports).toEqual(["run", "gym"]);
    expect(lastSport).toBe("gym");
  });

  it("puts the latest first among equals, and no last sport after 3 days", () => {
    const today = new Date(2026, 11, 12, 7, 30);
    const { sports, lastSport } = sportsOf(
      [
        { kind: "run", startedAt: new Date(2026, 11, 2, 18) },
        { kind: "gym", startedAt: new Date(2026, 11, 7, 18) },
      ],
      today,
    );
    expect(sports).toEqual(["gym", "run"]);
    expect(lastSport).toBeNull();
  });
});
