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
  muwForScore,
  phoneSources,
  readReadinessDay,
  readReadinessInput,
  sameSession,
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
    const muw = [muwRun("run-1", 20, 5000, 1500)];
    expect(activitiesFromHealth(health, null, muw)).toHaveLength(1);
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

/** A MuW activity that began at `startMs`, lasting `minutes`. */
function muwAt(
  id: string,
  startMs: number,
  minutes: number,
  activity = "running",
): Activity {
  return {
    id,
    started_at: new Date(startMs).toISOString(),
    distance_m: 5000,
    duration_s: minutes * 60,
    activity,
  } as unknown as Activity;
}

/** A Health workout that began at `startMs`, lasting `minutes`, without a
 * sync id: the watch's runs and the workouts of other apps. */
function healthAt(
  id: string,
  startMs: number,
  minutes: number,
  activityType = 37,
): HealthWorkout {
  return {
    id,
    activityType,
    startMs,
    endMs: startMs + minutes * 60_000,
    kcal: null,
    metres: null,
    sourceName: "MuW",
    sourceBundleId: "app.getmuw.watchkitapp",
    syncId: null,
  };
}

describe("one session seen twice (B1b)", () => {
  const seven = at(1, 7);
  const minute = 60_000;

  it("counts the watch's run once, saved in Health without a sync id", () => {
    const list = activitiesFromHealth([healthAt("h", seven, 42)], null, [
      muwAt("m", seven + 20_000, 40),
    ]);
    expect(list).toEqual([]);
  });

  it("counts once a workout added «From Apple Health», its times kept", () => {
    const list = activitiesFromHealth([healthAt("h", seven, 60, 13)], null, [
      muwAt("m", seven, 60, "cycling"),
    ]);
    expect(list).toEqual([]);
  });

  it("matches across time zones: the moments are absolute", () => {
    const utc = Date.UTC(2026, 11, 8, 6, 0);
    const muw = { ...muwAt("m", utc, 45), started_at: "2026-12-08T07:00:00+01:00" };
    expect(activitiesFromHealth([healthAt("h", utc, 45)], null, [muw])).toEqual([]);
    const far = { ...muwAt("m", utc, 45), started_at: "2026-12-08T07:00:00-05:00" };
    expect(activitiesFromHealth([healthAt("h", utc, 45)], null, [far])).toHaveLength(1);
  });

  it("keeps a partial overlap that shares less than half", () => {
    expect(
      sameSession(
        { startMs: seven, endMs: seven + 60 * minute, kind: "run" },
        { startMs: seven + 4 * minute, endMs: seven + 30 * minute, kind: "run" },
      ),
    ).toBe(true);
    expect(
      sameSession(
        { startMs: seven, endMs: seven + 10 * minute, kind: "run" },
        { startMs: seven + 4 * minute, endMs: seven + 60 * minute, kind: "run" },
      ),
    ).toBe(true);
    expect(
      sameSession(
        { startMs: seven, endMs: seven + 6 * minute, kind: "run" },
        { startMs: seven + 4 * minute, endMs: seven + 60 * minute, kind: "run" },
      ),
    ).toBe(false);
  });

  it("keeps two different sports at the same time", () => {
    const list = activitiesFromHealth([healthAt("h", seven, 40, 57)], null, [
      muwAt("m", seven, 40, "running"),
    ]);
    expect(list).toHaveLength(1);
  });

  it("goes with a sport MuW cannot tell", () => {
    const list = activitiesFromHealth([healthAt("h", seven, 40, 24)], null, [
      muwAt("m", seven, 40, "hiking"),
    ]);
    expect(list).toEqual([]);
  });

  it("never drops a second session of the same day", () => {
    const list = activitiesFromHealth(
      [healthAt("morning", seven, 40), healthAt("evening", at(1, 18), 40)],
      null,
      [muwAt("m", seven, 40)],
    );
    expect(list.map((one) => one.startedAt.getTime())).toEqual([at(1, 18)]);
  });

  it("keeps two runs back to back, and one activity takes one workout", () => {
    const list = activitiesFromHealth(
      [healthAt("first", seven, 30), healthAt("second", seven + 2 * minute, 30)],
      null,
      [muwAt("m", seven, 30)],
    );
    expect(list).toHaveLength(1);
    const apart = activitiesFromHealth(
      [healthAt("a", seven, 30), healthAt("b", seven + 35 * minute, 30)],
      null,
      [muwAt("m", seven, 30)],
    );
    expect(apart).toHaveLength(1);
    expect(apart[0].startedAt.getTime()).toBe(seven + 35 * minute);
  });

  it("drops nothing without an account", () => {
    expect(activitiesFromHealth([healthAt("h", seven, 40)], null, [])).toHaveLength(1);
  });

  it("passes a broken activity by", () => {
    const broken = { ...muwAt("m", seven, 40), started_at: "not a date" };
    expect(
      activitiesFromHealth([healthAt("h", seven, 40)], null, [broken]),
    ).toHaveLength(1);
  });
});

describe("MuW's list for the load (B1b)", () => {
  const base = {
    status: "ready" as const,
    list: [] as Activity[],
    more: false,
    loadingMore: false,
    problem: null,
  };

  it("takes the whole list when there is no more", () => {
    const list = [muwRun("a", 2, 5000, 1500)];
    expect(muwForScore({ ...base, list }, TODAY)).toEqual({
      list,
      wait: false,
      ask: false,
    });
  });

  it("takes pages that reach 35 days back", () => {
    const list = [
      muwRun("a", 2, 5000, 1500),
      muwRun("b", ACTIVITY_DAYS + 1, 5000, 1500),
    ];
    expect(muwForScore({ ...base, list, more: true }, TODAY).list).toBe(list);
  });

  it("waits and asks for the next page when the pages stop short", () => {
    const list = [muwRun("a", 2, 5000, 1500)];
    expect(muwForScore({ ...base, list, more: true }, TODAY)).toEqual({
      list: null,
      wait: true,
      ask: true,
    });
    expect(
      muwForScore({ ...base, list, more: true, loadingMore: true }, TODAY),
    ).toEqual({
      list: null,
      wait: true,
      ask: false,
    });
  });

  it("goes on Health alone when a page failed", () => {
    const list = [muwRun("a", 2, 5000, 1500)];
    expect(
      muwForScore({ ...base, list, more: true, problem: "offline" }, TODAY),
    ).toEqual({ list: null, wait: false, ask: false });
  });

  it("waits for the first answer, and goes without when signed out", () => {
    expect(muwForScore({ ...base, status: "loading" }, TODAY).wait).toBe(true);
    expect(muwForScore({ ...base, status: "off" }, TODAY)).toEqual({
      list: null,
      wait: false,
      ask: false,
    });
    expect(muwForScore({ ...base, status: "failed" }, TODAY).wait).toBe(false);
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

describe("readReadinessDay (C1)", () => {
  it("gives the same signals as readReadinessInput", async () => {
    const sources = {
      workouts: async () => [workout(1, 60, { kcal: 500 }), workout(2, 40)],
      sleep: async () => nights(9),
    };
    const extras = {
      muw: [muwRun("a", 3, 5000, 1500)],
      pace10kS: 300,
      balanceRows: [row("2026-12-08", -700)],
      feeling: 4 as const,
    };
    const day = await readReadinessDay(TODAY, sources, extras);
    expect(day.input).toEqual(await readReadinessInput(TODAY, sources, extras));
  });

  it("gives the sport of each activity, a session seen twice once", async () => {
    const watchRun = healthAt("watch", at(2, 7), 40);
    const day = await readReadinessDay(
      TODAY,
      { workouts: async () => [watchRun, workout(1, 60, { activityType: 50 })] },
      { muw: [muwAt("m", at(2, 7), 40), muwAt("broken", at(3, 7), 0)] },
    );
    expect(day.sports.map((one) => one.kind).sort()).toEqual(["gym", "run"]);
  });

  it("gives no sport without sources or activities", async () => {
    expect((await readReadinessDay(TODAY, null)).sports).toEqual([]);
  });
});
