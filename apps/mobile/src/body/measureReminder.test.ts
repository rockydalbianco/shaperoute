/**
 * The body measurements once a month (TASK-674 part A): the setting read
 * without trusting it, the card due from the 1st until the month's
 * measurements are written, «Not now» for a week, and the one notification
 * of the 1st at 9, ours only, words without numbers, never while the part
 * is off, the setting off, the measurements paused or the phone refusing.
 */
import type { PushPermission } from "../notifications/pushDevice";
import type { KeptValue } from "../storage/keptValue";
import { NO_MEASUREMENTS, withMeasures } from "./measurements";
import {
  FIRST_MEASURE_MONTH,
  MEASURE_NOTICE_ID,
  type MeasurePhone,
  measureMonthOf,
  measureMonthStore,
  syncMeasureNotice,
  turnMeasureMonth,
} from "./measureReminder";
import { lastMeasureDay, measuresDue } from "./measuresDue";
import { MEASURE_MONTH_ON, measuresPaused } from "./measureMonthOn";

function memory(start: unknown = null): KeptValue & { value: unknown } {
  const kept = {
    value: start,
    load: () => kept.value,
    save: (value: unknown) => {
      kept.value = value;
      return true;
    },
  };
  return kept;
}

function phone(permission: PushPermission, ids: string[] = []) {
  const scheduled = [...ids];
  const words: { title: string; body: string }[] = [];
  const owners: number[] = [];
  const fake: MeasurePhone = {
    permission: jest.fn(async () => permission),
    ask: jest.fn(async () => permission),
    notifier: {
      scheduled: async () => [...scheduled],
      schedule: jest.fn(async (title: string, body: string, owner: number) => {
        scheduled.push(MEASURE_NOTICE_ID);
        words.push({ title, body });
        owners.push(owner);
      }),
      cancel: jest.fn(async (id: string) => {
        scheduled.splice(scheduled.indexOf(id), 1);
      }),
    },
  };
  return { fake, scheduled, words, owners };
}

const ON = { on: true, notNow: null };
const written = withMeasures(NO_MEASUREMENTS, "2026-11-14", { waist: 92 });

describe("the switch", () => {
  it("is off until the user's yes, and nothing is paused before TASK-673", () => {
    expect(MEASURE_MONTH_ON).toBe(false);
    expect(measuresPaused()).toBe(false);
  });
});

describe("measureMonthOf", () => {
  it("reads a setting, each wrong field as at first", () => {
    expect(measureMonthOf(null)).toEqual(FIRST_MEASURE_MONTH);
    expect(measureMonthOf({ on: true, notNow: "2026-12-01" })).toEqual({
      on: true,
      notNow: "2026-12-01",
    });
    expect(measureMonthOf({ on: "yes", notNow: "2026-02-30" })).toEqual(
      FIRST_MEASURE_MONTH,
    );
  });

  it("is kept through its store", () => {
    const kept = memory();
    const store = measureMonthStore(() => kept);
    expect(store.load()).toEqual(FIRST_MEASURE_MONTH);
    store.save({ on: true, notNow: null });
    expect(store.load()).toEqual({ on: true, notNow: null });
  });
});

describe("lastMeasureDay", () => {
  it("is the latest day of any measurement", () => {
    expect(lastMeasureDay(NO_MEASUREMENTS)).toBeNull();
    const two = withMeasures(written, "2026-11-20", { arm: 33 });
    expect(lastMeasureDay(two)).toBe("2026-11-20");
  });
});

describe("measuresDue", () => {
  it("never before a first measurement", () => {
    expect(measuresDue(NO_MEASUREMENTS, ON, "2026-12-01", true, false)).toBe(false);
  });

  it("from the 1st of a month without measurements", () => {
    expect(measuresDue(written, ON, "2026-11-30", true, false)).toBe(false);
    expect(measuresDue(written, ON, "2026-12-01", true, false)).toBe(true);
    expect(measuresDue(written, ON, "2026-12-23", true, false)).toBe(true);
  });

  it("not after one of the month is written", () => {
    const now = withMeasures(written, "2026-12-03", { hips: 101 });
    expect(measuresDue(now, ON, "2026-12-05", true, false)).toBe(false);
    expect(measuresDue(now, ON, "2027-01-01", true, false)).toBe(true);
  });

  it("whether the notification is on or not", () => {
    expect(measuresDue(written, FIRST_MEASURE_MONTH, "2026-12-01", true, false)).toBe(
      true,
    );
  });

  it("not in the week after «Not now»", () => {
    const later = { on: true, notNow: "2026-12-02" };
    expect(measuresDue(written, later, "2026-12-08", true, false)).toBe(false);
    expect(measuresDue(written, later, "2026-12-09", true, false)).toBe(true);
  });

  it("never with the part off or the measurements paused", () => {
    expect(measuresDue(written, ON, "2026-12-01", false, false)).toBe(false);
    expect(measuresDue(written, ON, "2026-12-01", true, true)).toBe(false);
    expect(measuresDue(written, ON, "2026-12-01")).toBe(false);
  });
});

describe("syncMeasureNotice", () => {
  it("schedules one notification with words without numbers", async () => {
    const { fake, scheduled, words, owners } = phone("granted");
    await syncMeasureNotice(ON, fake, true, false, 12);
    expect(scheduled).toEqual([MEASURE_NOTICE_ID]);
    expect(owners).toEqual([12]);
    expect(words).toEqual([
      { title: "Your monthly check-in", body: "Open MuW when you have a minute." },
    ]);
    expect(`${words[0].title}${words[0].body}`).not.toMatch(/\d/);
  });

  it("takes back only its own and never twice", async () => {
    const { fake, scheduled } = phone("granted", ["morning-ready", MEASURE_NOTICE_ID]);
    await syncMeasureNotice(ON, fake, true, false, 12);
    await syncMeasureNotice(ON, fake, true, false, 12);
    expect(scheduled).toEqual(["morning-ready", MEASURE_NOTICE_ID]);
  });

  it("takes it back when off, paused, switched off or refused", async () => {
    for (const [setting, switchedOn, paused, permission] of [
      [FIRST_MEASURE_MONTH, true, false, "granted"],
      [ON, true, true, "granted"],
      [ON, false, false, "granted"],
      [ON, true, false, "denied"],
    ] as const) {
      const { fake, scheduled } = phone(permission, [MEASURE_NOTICE_ID]);
      await syncMeasureNotice(setting, fake, switchedOn, paused, 12);
      expect(scheduled).toEqual([]);
    }
  });

  it("takes it back with nobody signed in", async () => {
    const { fake, scheduled } = phone("granted", [MEASURE_NOTICE_ID]);
    await syncMeasureNotice(ON, fake, true, false, null);
    expect(scheduled).toEqual([]);
  });

  it("never asks the user", async () => {
    const { fake } = phone("undetermined");
    await syncMeasureNotice(ON, fake, true, false, 12);
    expect(fake.ask).not.toHaveBeenCalled();
    expect(fake.notifier.schedule).not.toHaveBeenCalled();
  });

  it("keeps going when the phone throws", async () => {
    const { fake } = phone("granted");
    fake.notifier.scheduled = async () => {
      throw new Error("Expo Go");
    };
    await expect(syncMeasureNotice(ON, fake, true, false)).resolves.toBeUndefined();
  });
});

describe("turnMeasureMonth", () => {
  it("switched off, asks nothing and keeps nothing", async () => {
    const { fake, scheduled } = phone("granted");
    await expect(turnMeasureMonth(true, fake, false)).resolves.toBe("off");
    expect(fake.ask).not.toHaveBeenCalled();
    expect(fake.permission).not.toHaveBeenCalled();
    expect(scheduled).toEqual([]);
  });
});
