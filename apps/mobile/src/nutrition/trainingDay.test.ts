import type { EnergyActivity, EnergyWorkout } from "./activityEnergy";
import {
  dayKindOf,
  dayKindsFrom,
  dayTargetOf,
  kindByRule,
  NO_DAY_KINDS,
  trainsBy,
  withDayKind,
} from "./trainingDay";

// Only the sport of an activity, and the type of a workout, are read here.
function mine(sport: string | undefined): EnergyActivity {
  return { activity: { activity: sport } } as unknown as EnergyActivity;
}

function other(activityType: number): EnergyWorkout {
  return { workout: { activityType } } as unknown as EnergyWorkout;
}

describe("trainsBy", () => {
  test("a day with nothing is no training day", () => {
    expect(trainsBy([], [])).toBe(false);
  });

  test("an activity of MuW's makes one, the gym too", () => {
    expect(trainsBy([mine("running")], [])).toBe(true);
    expect(trainsBy([mine("gym")], [])).toBe(true);
    expect(trainsBy([mine("paragliding")], [])).toBe(true);
  });

  test("an activity with no sport is a run (an API before TASK-251)", () => {
    expect(trainsBy([mine(undefined)], [])).toBe(true);
  });

  test("a walk does not, of MuW's or of another app", () => {
    expect(trainsBy([mine("walking")], [])).toBe(false);
    expect(trainsBy([], [other(52)])).toBe(false);
    expect(trainsBy([mine("walking")], [other(52)])).toBe(false);
  });

  test("a walk and something else make one", () => {
    expect(trainsBy([mine("walking"), mine("cycling")], [])).toBe(true);
    expect(trainsBy([mine("walking")], [other(50)])).toBe(true);
  });

  test("a workout of another app makes one", () => {
    expect(trainsBy([], [other(37)])).toBe(true);
  });
});

describe("dayKindOf", () => {
  test("without a tap the rule says", () => {
    expect(kindByRule(true)).toBe("training");
    expect(kindByRule(false)).toBe("rest");
    expect(dayKindOf("2026-12-22", true, NO_DAY_KINDS)).toBe("training");
    expect(dayKindOf("2026-12-22", false, NO_DAY_KINDS)).toBe("rest");
  });

  test("the tap wins over the rule, on its own day only", () => {
    const kinds = { "2026-12-22": "training" as const, "2026-12-21": "rest" as const };
    expect(dayKindOf("2026-12-22", false, kinds)).toBe("training");
    expect(dayKindOf("2026-12-21", true, kinds)).toBe("rest");
    expect(dayKindOf("2026-12-20", true, kinds)).toBe("training");
  });
});

describe("dayTargetOf", () => {
  test("no target is no target", () => {
    expect(dayTargetOf(null, null, "training")).toBeNull();
    expect(dayTargetOf(null, 2400, "training")).toBeNull();
  });

  test("without a number for training days the usual one, every day", () => {
    expect(dayTargetOf(2000, null, "training")).toBe(2000);
    expect(dayTargetOf(2000, null, "rest")).toBe(2000);
  });

  test("with one, it on a training day and the usual one on a rest day", () => {
    expect(dayTargetOf(2000, 2400, "training")).toBe(2400);
    expect(dayTargetOf(2000, 2400, "rest")).toBe(2000);
  });
});

describe("dayKindsFrom", () => {
  test("what does not read is none", () => {
    expect(dayKindsFrom(undefined)).toEqual({});
    expect(dayKindsFrom(null)).toEqual({});
    expect(dayKindsFrom("training")).toEqual({});
    expect(dayKindsFrom(["2026-12-22"])).toEqual({});
  });

  test("an entry that does not read is left out", () => {
    expect(
      dayKindsFrom({
        "2026-12-22": "training",
        "2026-12-21": "rest",
        "2026-02-30": "training",
        yesterday: "rest",
        "2026-12-20": "sometimes",
        "2026-12-19": 1,
      }),
    ).toEqual({ "2026-12-22": "training", "2026-12-21": "rest" });
  });
});

describe("withDayKind", () => {
  const today = "2026-12-22";

  test("a tap marks the day", () => {
    expect(withDayKind({}, today, "training", "rest", today)).toEqual({
      [today]: "training",
    });
    expect(withDayKind({}, "2026-12-20", "rest", "training", today)).toEqual({
      "2026-12-20": "rest",
    });
  });

  test("a tap back to what the rule says takes the mark away", () => {
    const kinds = { [today]: "training" as const, "2026-12-21": "rest" as const };
    expect(withDayKind(kinds, today, "rest", "rest", today)).toEqual({
      "2026-12-21": "rest",
    });
  });

  test("a day to come is never marked, and what is there stays", () => {
    expect(withDayKind({}, "2026-12-23", "training", "rest", today)).toEqual({});
    const kinds = { "2026-12-23": "rest" as const };
    expect(withDayKind(kinds, "2026-12-23", "training", "rest", today)).toEqual(kinds);
  });

  test("what is not a day is not marked", () => {
    expect(withDayKind({}, "2026-02-30", "training", "rest", today)).toEqual({});
  });

  test("days older than 400 are let go when one is written", () => {
    const kinds = {
      "2025-11-17": "training" as const, // 400 days before: kept
      "2025-11-16": "training" as const, // 401: let go
    };
    expect(withDayKind(kinds, today, "training", "rest", today)).toEqual({
      "2025-11-17": "training",
      [today]: "training",
    });
    expect(withDayKind({}, "2025-11-16", "training", "rest", today)).toEqual({});
  });

  test("the marks are not changed in place", () => {
    const kinds = { "2026-12-21": "rest" as const };
    withDayKind(kinds, today, "training", "rest", today);
    expect(kinds).toEqual({ "2026-12-21": "rest" });
  });
});
