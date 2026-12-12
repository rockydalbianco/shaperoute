import {
  acwr,
  daysBefore,
  easyOnly,
  easyShare,
  energyLoss,
  feelingLoss,
  hardDaysInARow,
  hardDaysLoss,
  hrvLoss,
  type Intensity,
  loadLoss,
  readiness,
  type ReadinessActivity,
  type ReadinessInput,
  restingHrLoss,
  sleepLoss,
  sleepWeekLoss,
  wordOf,
} from "./readinessScore";

const TODAY = new Date(2026, 11, 9, 7, 30, 0);
const DAY = 86_400_000;

function ago(days: number, hour = 18): Date {
  const moment = new Date(TODAY.getTime() - days * DAY);
  moment.setHours(hour, 0, 0, 0);
  return moment;
}

function act(
  days: number,
  minutes: number,
  intensity: Intensity = "easy",
): ReadinessActivity {
  return { startedAt: ago(days), durationS: minutes * 60, intensity };
}

/** Five weeks of steady training: 45 min every other day, easy, with a
 * moderate session every 8 days. */
function steady(): ReadinessActivity[] {
  const list: ReadinessActivity[] = [];
  for (let day = 2; day <= 34; day += 2) {
    list.push(act(day, 45, day % 8 === 0 ? "moderate" : "easy"));
  }
  return list;
}

function input(extra: Partial<ReadinessInput> = {}): ReadinessInput {
  return { today: TODAY, activities: steady(), ...extra };
}

describe("daysBefore", () => {
  it("counts calendar days, not hours", () => {
    expect(daysBefore(TODAY, new Date(2026, 11, 8, 23, 59))).toBe(1);
    expect(daysBefore(TODAY, new Date(2026, 11, 9, 0, 1))).toBe(0);
  });

  it("is safe across a daylight saving change", () => {
    expect(daysBefore(new Date(2026, 2, 30, 8), new Date(2026, 2, 28, 8))).toBe(2);
  });
});

describe("sleep of last night", () => {
  it("takes nothing for a good night or no data", () => {
    expect(sleepLoss({ score: 84, asleepMin: 470 })).toBe(0);
    expect(sleepLoss(null)).toBe(0);
    expect(sleepLoss({ score: null, asleepMin: null })).toBe(0);
  });

  it("grows as the score falls under 60, up to 25", () => {
    expect(sleepLoss({ score: 48 })).toBe(10);
    expect(sleepLoss({ score: 30 })).toBe(25);
    expect(sleepLoss({ score: 5 })).toBe(25);
  });

  it("grows as the hours fall under 6, and takes the worse of the two", () => {
    expect(sleepLoss({ asleepMin: 300 })).toBe(13);
    expect(sleepLoss({ score: 55, asleepMin: 240 })).toBe(25);
  });
});

describe("sleep of the week", () => {
  it("needs three nights", () => {
    expect(sleepWeekLoss([40, 40])).toBe(0);
  });

  it("takes up to 10 when the mean is under 65", () => {
    expect(sleepWeekLoss([70, 72, 66])).toBe(0);
    expect(sleepWeekLoss([55, 55, 55])).toBe(5);
    expect(sleepWeekLoss([30, 35, 40, 30])).toBe(10);
  });
});

describe("acute:chronic load", () => {
  it("is null when the chronic load is too small", () => {
    expect(acwr(input({ activities: [act(1, 20), act(3, 20)] }))).toBeNull();
  });

  it("stays under 1.5 for steady training and takes nothing", () => {
    const ratio = acwr(input());
    expect(ratio).not.toBeNull();
    expect(ratio!).toBeGreaterThan(0.5);
    expect(ratio!).toBeLessThan(1.5);
    expect(loadLoss(ratio)).toBe(0);
  });

  it("takes points for a sudden jump, at most 20", () => {
    const jump = [
      ...steady(),
      act(1, 90, "hard"),
      act(3, 90, "hard"),
      act(5, 90, "hard"),
    ];
    const ratio = acwr(input({ activities: jump }));
    expect(ratio!).toBeGreaterThan(1.5);
    expect(loadLoss(ratio)).toBeGreaterThan(0);
    expect(loadLoss(1.5)).toBe(0);
    expect(loadLoss(1.6)).toBe(8);
    expect(loadLoss(3)).toBe(20);
  });

  it("leaves out what was done today", () => {
    const withToday = [
      ...steady(),
      {
        startedAt: new Date(2026, 11, 9, 6, 0),
        durationS: 7200,
        intensity: "hard" as const,
      },
    ];
    expect(acwr(input({ activities: withToday }))).toBe(acwr(input()));
  });
});

describe("hard days in a row", () => {
  it("counts back from yesterday only", () => {
    const list = [act(1, 60, "hard"), act(2, 60, "hard"), act(4, 60, "hard")];
    expect(hardDaysInARow(input({ activities: list }))).toBe(2);
    expect(
      hardDaysInARow(input({ activities: [act(2, 60, "hard"), act(3, 60, "hard")] })),
    ).toBe(0);
  });

  it("takes 10 a day from two, at most 30", () => {
    expect(hardDaysLoss(1)).toBe(0);
    expect(hardDaysLoss(2)).toBe(20);
    expect(hardDaysLoss(5)).toBe(30);
  });
});

describe("80/20", () => {
  it("needs three sessions in the week", () => {
    expect(
      easyShare(input({ activities: [act(1, 60, "hard"), act(2, 60, "hard")] })),
    ).toBeNull();
  });

  it("asks for an easy session when the week is too intense", () => {
    const list = [
      ...steady().filter((a) => a.startedAt < ago(8)),
      act(1, 60, "hard"),
      act(3, 60, "moderate"),
      act(5, 60, "easy"),
    ];
    expect(easyShare(input({ activities: list }))).toBeCloseTo(1 / 3);
    expect(easyOnly(input({ activities: list }))).toBe("intensity");
  });
});

describe("energy", () => {
  it("counts only who logged three days, all in a deficit", () => {
    expect(energyLoss(undefined)).toBe(0);
    expect(energyLoss([-900, -900])).toBe(0);
    expect(energyLoss([-900, -300, -900])).toBe(0);
  });

  it("takes up to 15", () => {
    expect(energyLoss([-900, -900, -900])).toBe(9);
    expect(energyLoss([-2000, -1800, -1600, 200])).toBe(15);
  });
});

describe("resting heart rate", () => {
  const usual = [52, 53, 51, 52, 52, 53, 51, 52];

  it("needs seven days", () => {
    expect(restingHrLoss({ today: 70, past: [52, 52] })).toBe(0);
  });

  it("takes points from 6 beats over the mean, at most 15", () => {
    expect(restingHrLoss({ today: 57, past: usual })).toBe(0);
    expect(restingHrLoss({ today: 58, past: usual })).toBe(7);
    expect(restingHrLoss({ today: 70, past: usual })).toBe(15);
  });
});

describe("HRV", () => {
  const usual = [60, 64, 58, 62, 60, 66, 54];

  it("needs five days and some spread", () => {
    expect(hrvLoss({ today: 30, past: [60, 60] })).toBe(0);
    expect(hrvLoss({ today: 30, past: [60, 60, 60, 60, 60] })).toBe(0);
  });

  it("takes points more than one deviation under the mean, at most 20", () => {
    expect(hrvLoss({ today: 58, past: usual })).toBe(0);
    expect(hrvLoss({ today: 56, past: usual })).toBe(12);
    expect(hrvLoss({ today: 30, past: usual })).toBe(20);
  });
});

describe("how you feel", () => {
  it("takes points only for the two tired faces", () => {
    expect(feelingLoss(null)).toBe(0);
    expect(feelingLoss(1)).toBe(15);
    expect(feelingLoss(2)).toBe(8);
    expect(feelingLoss(3)).toBe(0);
    expect(feelingLoss(5)).toBe(0);
  });
});

describe("easy only", () => {
  it("is learning with no activities or under 7 days of them", () => {
    expect(easyOnly(input({ activities: [] }))).toBe("learning");
    expect(easyOnly(input({ activities: [act(1, 30), act(5, 30)] }))).toBe("learning");
  });

  it("is a comeback after more than 14 days away", () => {
    expect(easyOnly(input({ activities: [act(20, 40), act(30, 40)] }))).toBe(
      "comeback",
    );
  });

  it("is null for steady training", () => {
    expect(easyOnly(input())).toBeNull();
  });
});

describe("the word", () => {
  it("follows the thresholds", () => {
    expect(wordOf(100)).toBe("train");
    expect(wordOf(70)).toBe("train");
    expect(wordOf(69)).toBe("easy");
    expect(wordOf(45)).toBe("easy");
    expect(wordOf(44)).toBe("rest");
  });
});

describe("readiness", () => {
  it("is 100 and train for steady training and a good night", () => {
    const result = readiness(
      input({ sleep: { score: 84, asleepMin: 460 }, feeling: 4 }),
    );
    expect(result).toEqual({
      score: 100,
      word: "train",
      reasons: [],
      losses: [],
      easyOnly: null,
    });
  });

  it("takes nothing for signals that are missing", () => {
    expect(readiness(input()).score).toBe(100);
  });

  it("no single signal reaches rest", () => {
    const worst = readiness(input({ sleep: { score: 0, asleepMin: 0 } }));
    expect(worst.word).toBe("train");
    expect(worst.score).toBe(75);
  });

  it("goes easy after two hard days, a jump in load and a short night", () => {
    const list = [
      ...steady().filter((a) => a.startedAt < ago(3)),
      act(1, 60, "hard"),
      act(2, 60, "hard"),
    ];
    const result = readiness(
      input({
        activities: list,
        sleep: { score: 50, asleepMin: 340 },
        sleepWeek: [70, 72, 68],
      }),
    );
    expect(result.reasons).toEqual(["hardDays", "load"]);
    expect(result.losses).toEqual([
      { key: "hardDays", points: 20 },
      { key: "load", points: 9 },
      { key: "sleep", points: 8 },
    ]);
    expect(result.score).toBe(63);
    expect(result.word).toBe("easy");
    expect(result.easyOnly).toBe("intensity");
  });

  it("rests when several signals add up", () => {
    const result = readiness(
      input({
        sleep: { score: 35, asleepMin: 290 },
        sleepWeek: [50, 48, 52, 45],
        restingHr: { today: 62, past: [52, 53, 51, 52, 52, 53, 51] },
        hrv: { today: 40, past: [60, 64, 58, 62, 60, 66, 54] },
        energyBalances: [-1200, -1000, -1100],
        feeling: 2,
      }),
    );
    expect(result.word).toBe("rest");
    expect(result.reasons).toEqual(["sleep", "hrv"]);
    expect(result.score).toBeLessThan(45);
  });

  it("breaks ties in a fixed order", () => {
    // sleep 15 (score 42) and restingHr 15: sleep comes first.
    const result = readiness(
      input({
        sleep: { score: 42 },
        restingHr: { today: 70, past: [52, 52, 52, 52, 52, 52, 52] },
      }),
    );
    expect(result.losses.map((l) => l.points)).toEqual([15, 15]);
    expect(result.reasons).toEqual(["sleep", "restingHr"]);
  });

  it("gives the same answer for the same signals", () => {
    const signals = input({ sleep: { score: 48 }, feeling: 1 });
    expect(readiness(signals)).toEqual(readiness(signals));
  });
});

describe("numbers that are not numbers (B1b)", () => {
  const today = new Date(2026, 11, 9, 7, 0);
  const broken = new Date(Number.NaN);

  it("takes no points for a signal that is NaN, and the score stays a whole number", () => {
    const result = readiness({
      today,
      activities: [
        { startedAt: broken, durationS: 3600, intensity: "hard" },
        {
          startedAt: new Date(2026, 11, 8, 7),
          durationS: Number.NaN,
          intensity: "hard",
        },
      ],
      sleep: { score: Number.NaN, asleepMin: Number.NaN },
      sleepWeek: [Number.NaN, Number.NaN, Number.NaN],
      energyBalances: [Number.NaN, Number.NaN, Number.NaN],
      restingHr: { today: Number.NaN, past: [50, 50, 50, 50, 50, 50, 50] },
      hrv: { today: Number.NaN, past: [60, 60, 60, 60, 60] },
      feeling: null,
    });
    expect(Number.isInteger(result.score)).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    for (const loss of result.losses) {
      expect(Number.isFinite(loss.points)).toBe(true);
    }
  });

  it("takes no points from NaN in the past values either", () => {
    const result = readiness({
      today,
      activities: [],
      restingHr: {
        today: 60,
        past: [
          Number.NaN,
          Number.NaN,
          Number.NaN,
          Number.NaN,
          Number.NaN,
          Number.NaN,
          Number.NaN,
        ],
      },
      hrv: {
        today: 40,
        past: [Number.NaN, Number.NaN, Number.NaN, Number.NaN, Number.NaN],
      },
    });
    expect(result.losses.map((loss) => loss.key)).not.toContain("restingHr");
    expect(result.losses.map((loss) => loss.key)).not.toContain("hrv");
    expect(Number.isInteger(result.score)).toBe(true);
  });
});
