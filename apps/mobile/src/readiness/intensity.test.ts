import { intensityOf, kindOfApple, kindOfMuw } from "./intensity";

const PACE_10K = 300; // 5:00 a km

describe("kinds", () => {
  it("tells Apple Health's sports apart", () => {
    expect(kindOfApple(37)).toBe("run");
    expect(kindOfApple(13)).toBe("ride");
    expect(kindOfApple(50)).toBe("gym");
    expect(kindOfApple(57)).toBe("calm");
    expect(kindOfApple(999)).toBe("other");
  });

  it("does not take surfing (45) for a calm sport", () => {
    expect(kindOfApple(45)).toBe("other");
  });

  it("tells MuW's sports apart; an activity without a name is a run", () => {
    expect(kindOfMuw(undefined)).toBe("run");
    expect(kindOfMuw("cycling")).toBe("ride");
    expect(kindOfMuw("yoga")).toBe("calm");
    expect(kindOfMuw("pilates")).toBe("calm");
    expect(kindOfMuw("paddling")).toBe("other");
  });
});

describe("intensityOf", () => {
  it("makes calm sports easy whatever the numbers", () => {
    expect(
      intensityOf({ kind: "calm", durationS: 3600, metres: null, kcal: 900 }),
    ).toBe("easy");
  });

  it("reads a run against the 10 km pace", () => {
    const run = (secondsPerKm: number) =>
      intensityOf(
        { kind: "run", durationS: secondsPerKm * 10, metres: 10_000, kcal: null },
        PACE_10K,
      );
    expect(run(305)).toBe("hard");
    expect(run(330)).toBe("moderate");
    expect(run(380)).toBe("easy");
  });

  it("reads the energy a minute without a pace", () => {
    const ride = (kcal: number) =>
      intensityOf({ kind: "ride", durationS: 3600, metres: 30_000, kcal });
    expect(ride(720)).toBe("hard");
    expect(ride(480)).toBe("moderate");
    expect(ride(300)).toBe("easy");
  });

  it("falls back to the energy for a run when the pace is unknown", () => {
    expect(
      intensityOf({ kind: "run", durationS: 1800, metres: 5000, kcal: 400 }, null),
    ).toBe("hard");
  });

  it("makes the gym and anything without numbers moderate", () => {
    expect(
      intensityOf({ kind: "gym", durationS: 3600, metres: null, kcal: null }),
    ).toBe("moderate");
    expect(intensityOf({ kind: "other", durationS: 30, metres: null, kcal: 50 })).toBe(
      "moderate",
    );
  });
});
