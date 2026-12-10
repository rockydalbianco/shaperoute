import type { Activity } from "../api/activities";
import type { HealthWorkout } from "../health/energyReader";
import type { SleepSample } from "../health/sleepNight";
import type { WeekRow } from "../nutrition/weekBalance";

const mockEnergyReader = jest.fn();
const mockSleepReader = jest.fn();
const mockLoadSleepOn = jest.fn();

jest.mock("../health/energyModules", () => ({
  energyReader: () => mockEnergyReader(),
}));
jest.mock("../health/sleepModules", () => ({ sleepReader: () => mockSleepReader() }));
jest.mock("../health/sleepChoice", () => ({ loadSleepOn: () => mockLoadSleepOn() }));

// eslint-disable-next-line import/first
import {
  ACTIVITY_DAYS,
  activitiesFromHealth,
  activitiesFromMuw,
  energyBalancesOf,
  phoneSources,
  readReadinessInput,
  sleepFrom,
} from "./readinessData";

const TODAY = new Date(2026, 11, 9, 7, 30);
const DAY = 86_400_000;

function at(daysBack: number, hour: number, minute = 0): number {
  return new Date(2026, 11, 9 - daysBack, hour, minute).getTime();
}

function workout(
  daysBack: number,
  minutes: number,
  extra: Partial<HealthWorkout> = {},
): HealthWorkout {
  const startMs = at(daysBack, 18);
  return {
    id: `w${daysBack}`,
    activityType: 13,
    startMs,
    endMs: startMs + minutes * 60_000,
    kcal: null,
    metres: null,
    sourceName: "Watch",
    sourceBundleId: "com.apple.health",
    syncId: null,
    ...extra,
  };
}

function muwRun(
  id: string,
  daysBack: number,
  metres: number,
  seconds: number,
): Activity {
  return {
    id,
    started_at: new Date(at(daysBack, 7)).toISOString(),
    distance_m: metres,
    duration_s: seconds,
    activity: "running",
  } as unknown as Activity;
}

/** A night asleep from 23:00 to 07:00 before each of the last `nights`
 * mornings, today's included. */
function nights(count: number): SleepSample[] {
  const list: SleepSample[] = [];
  for (let back = 0; back < count; back += 1) {
    list.push({ fromMs: at(back + 1, 23), toMs: at(back, 7), stage: "asleep" });
  }
  return list;
}

function row(day: string, balance: number | null, soFar = false): WeekRow {
  return { day, eaten: null, used: null, balance, kind: null, soFar };
}

beforeEach(() => {
  mockEnergyReader.mockReset();
  mockSleepReader.mockReset();
  mockLoadSleepOn.mockReset();
});

describe("the switch", () => {
  it("reads nothing of Apple Health while «Ready today?» is off", () => {
    expect(phoneSources()).toBeNull();
    expect(mockEnergyReader).not.toHaveBeenCalled();
    expect(mockSleepReader).not.toHaveBeenCalled();
    expect(mockLoadSleepOn).not.toHaveBeenCalled();
  });

  it("with no sources, reads nothing and keeps only what the page hands in", async () => {
    const input = await readReadinessInput(TODAY, null, { feeling: 2 });
    expect(input).toEqual({
      today: TODAY,
      activities: [],
      energyBalances: [],
      feeling: 2,
    });
  });
});

describe("the switch on", () => {
  function sourcesOn(): ReturnType<typeof phoneSources> {
    let sources: ReturnType<typeof phoneSources> = null;
    jest.isolateModules(() => {
      jest.doMock("./readinessOn", () => ({ READINESS_ON: true }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fresh = require("./readinessData") as typeof import("./readinessData");
      sources = fresh.phoneSources();
    });
    return sources;
  }

  it("reads the sleep only with the user's yes", () => {
    mockEnergyReader.mockReturnValue(null);
    mockLoadSleepOn.mockReturnValue(false);
    expect(sourcesOn()).toEqual({});
    expect(mockSleepReader).not.toHaveBeenCalled();
  });

  it("reads workouts and sleep through the phone's readers", async () => {
    const energy = {
      available: jest.fn(async () => true),
      workouts: jest.fn(async () => []),
    };
    const sleep = {
      available: jest.fn(async () => false),
      samples: jest.fn(async () => []),
    };
    mockEnergyReader.mockReturnValue(energy);
    mockLoadSleepOn.mockReturnValue(true);
    mockSleepReader.mockReturnValue(sleep);
    const sources = sourcesOn();
    await sources?.workouts?.(1, 2);
    await sources?.sleep?.(1, 2);
    expect(energy.workouts).toHaveBeenCalledWith(1, 2);
    expect(sleep.samples).not.toHaveBeenCalled();
  });
});

describe("activities", () => {
  it("turns Health's workouts into activities with their intensity", () => {
    const list = activitiesFromHealth(
      [workout(1, 60, { kcal: 720 }), workout(2, 60, { kcal: 300 })],
      null,
    );
    expect(list.map((one) => one.intensity)).toEqual(["hard", "easy"]);
    expect(list[0].durationS).toBe(3600);
  });

  it("counts once a workout MuW wrote when its activity comes from the API", () => {
    const health = [workout(1, 40, { syncId: "run-1" }), workout(3, 40)];
    expect(activitiesFromHealth(health, null, new Set(["run-1"]))).toHaveLength(1);
  });

  it("reads MuW's runs against the 10 km pace, skipping broken ones", () => {
    const list = activitiesFromMuw(
      [
        muwRun("a", 1, 10_000, 3050),
        muwRun("b", 2, 10_000, 3800),
        muwRun("c", 3, 0, 0),
      ],
      300,
    );
    expect(list.map((one) => one.intensity)).toEqual(["hard", "easy"]);
  });
});

describe("sleep", () => {
  it("scores last night and the seven before it", () => {
    const { sleep, sleepWeek } = sleepFrom(nights(9), TODAY);
    expect(sleep?.asleepMin).toBe(480);
    expect(sleep?.score).toBeGreaterThan(80);
    expect(sleepWeek).toHaveLength(7);
  });

  it("has no last night when the samples end before it", () => {
    const old = nights(9).slice(1);
    expect(sleepFrom(old, TODAY).sleep).toBeNull();
  });
});

describe("food", () => {
  it("keeps the past days with a balance, newest first", () => {
    const rows = [
      row("2026-12-06", -900),
      row("2026-12-08", -600),
      row("2026-12-07", null),
      row("2026-12-09", -200, true),
      row("2026-12-05", 100),
    ];
    expect(energyBalancesOf(rows, TODAY)).toEqual([-600, -900, 100]);
  });
});

describe("readReadinessInput", () => {
  it("reads 35 days of workouts up to today's midnight and the sleep", async () => {
    const workouts = jest.fn(async () => [workout(1, 60, { kcal: 500 })]);
    const sleep = jest.fn(async () => nights(9));
    const input = await readReadinessInput(
      TODAY,
      { workouts, sleep },
      { balanceRows: [row("2026-12-08", -700)] },
    );
    const midnight = new Date(2026, 11, 9).getTime();
    expect(workouts).toHaveBeenCalledWith(midnight - ACTIVITY_DAYS * DAY, midnight);
    expect(input.activities).toHaveLength(1);
    expect(input.sleep?.asleepMin).toBe(480);
    expect(input.energyBalances).toEqual([-700]);
    expect(input.feeling).toBeNull();
  });

  it("leaves out a source that fails", async () => {
    const input = await readReadinessInput(TODAY, {
      workouts: async () => {
        throw new Error("refused");
      },
      sleep: async () => {
        throw new Error("refused");
      },
    });
    expect(input.activities).toEqual([]);
    expect(input.sleep).toBeUndefined();
  });

  it("adds MuW's activities from the API", async () => {
    const input = await readReadinessInput(TODAY, null, {
      muw: [muwRun("a", 2, 5000, 1500)],
      pace10kS: 300,
    });
    expect(input.activities).toHaveLength(1);
  });
});
