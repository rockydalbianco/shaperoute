/**
 * The morning notification of «Ready today?» (TASK-603 part B3): on at 7:30
 * from the start, the phone asked once at the first card, never at the
 * app's opening; refused, nothing scheduled and never asked again; nothing
 * at all while «Ready today?» is off. The module reads no clock: the phone
 * shows the notification each day at the setting's time.
 */
import type { PushPermission } from "../notifications/pushDevice";
import type { KeptValue } from "../storage/keptValue";
import {
  askOnFirstCard,
  FIRST_REMINDER,
  READY_NOTICE_ID,
  type ReadyPhone,
  readyClock,
  reminderOf,
  reminderStore,
  syncReadyNotice,
} from "./morningReady";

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

function phone(
  permission: PushPermission,
  answer: PushPermission = permission,
  ids: string[] = [],
) {
  const scheduled = [...ids];
  const fake = {
    scheduledNow: scheduled,
    schedule: jest.fn(
      async (hour: number, minute: number, title: string, body: string) => {
        scheduled.push(READY_NOTICE_ID);
        void hour;
        void minute;
        void title;
        void body;
      },
    ),
    cancel: jest.fn(async (id: string) => {
      scheduled.splice(scheduled.indexOf(id), 1);
    }),
    permission: jest.fn(async () => permission),
    ask: jest.fn(async () => answer),
  };
  const ready: ReadyPhone = {
    permission: fake.permission,
    ask: fake.ask,
    notifier: {
      scheduled: async () => [...scheduled],
      schedule: fake.schedule,
      cancel: fake.cancel,
    },
  };
  return { ...fake, ready };
}

describe("the setting", () => {
  it("starts on at 7:30, not asked", () => {
    expect(FIRST_REMINDER).toEqual({ on: true, hour: 7, minute: 30, asked: false });
    expect(reminderOf(null)).toEqual(FIRST_REMINDER);
    expect(readyClock(FIRST_REMINDER)).toBe("7:30");
  });

  it("keeps what reads and puts back what does not", () => {
    expect(reminderOf({ on: false, hour: 6, minute: 5, asked: true })).toEqual({
      on: false,
      hour: 6,
      minute: 5,
      asked: true,
    });
    expect(reminderOf({ on: "yes", hour: 24, minute: 7.5, asked: 1 })).toEqual(
      FIRST_REMINDER,
    );
    expect(readyClock({ ...FIRST_REMINDER, hour: 23, minute: 5 })).toBe("23:05");
  });

  it("is kept in its file", () => {
    const file = memory();
    const store = reminderStore(() => file);
    store.save({ ...FIRST_REMINDER, hour: 6 });
    expect(store.load().hour).toBe(6);
  });
});

describe("syncReadyNotice", () => {
  it("schedules one notification a day at the setting's time, with no number", async () => {
    const fake = phone("granted");
    await syncReadyNotice(FIRST_REMINDER, fake.ready, true);
    expect(fake.schedule).toHaveBeenCalledTimes(1);
    const [hour, minute, title, body] = fake.schedule.mock.calls[0];
    expect([hour, minute]).toEqual([7, 30]);
    expect(title).toBe("Ready today?");
    expect(body).toBe("Good morning. See if you're ready to train today.");
    expect(body).not.toMatch(/\d/);
    expect(fake.ask).not.toHaveBeenCalled();
  });

  it("takes back its own and leaves the others", async () => {
    const fake = phone("granted", "granted", [READY_NOTICE_ID, "morning-stretch-1"]);
    await syncReadyNotice({ ...FIRST_REMINDER, hour: 6 }, fake.ready, true);
    expect(fake.cancel).toHaveBeenCalledWith(READY_NOTICE_ID);
    expect(fake.cancel).not.toHaveBeenCalledWith("morning-stretch-1");
    expect(fake.schedule.mock.calls[0][0]).toBe(6);
  });

  it("schedules nothing with the setting off or notifications not allowed", async () => {
    const off = phone("granted", "granted", [READY_NOTICE_ID]);
    await syncReadyNotice({ ...FIRST_REMINDER, on: false }, off.ready, true);
    expect(off.schedule).not.toHaveBeenCalled();
    expect(off.cancel).toHaveBeenCalledWith(READY_NOTICE_ID);
    for (const answer of ["denied", "undetermined"] as const) {
      const fake = phone(answer);
      await syncReadyNotice(FIRST_REMINDER, fake.ready, true);
      expect(fake.schedule).not.toHaveBeenCalled();
      expect(fake.ask).not.toHaveBeenCalled();
    }
  });

  it("asks nothing and schedules nothing while «Ready today?» is off", async () => {
    const fake = phone("granted", "granted", [READY_NOTICE_ID]);
    await syncReadyNotice(FIRST_REMINDER, fake.ready, false);
    expect(fake.schedule).not.toHaveBeenCalled();
    expect(fake.permission).not.toHaveBeenCalled();
    expect(fake.ask).not.toHaveBeenCalled();
    // A notification left from before is taken back.
    expect(fake.cancel).toHaveBeenCalledWith(READY_NOTICE_ID);
  });

  it("loses nothing when the phone refuses", async () => {
    const fake = phone("granted");
    fake.ready.notifier.scheduled = async () => {
      throw new Error("Expo Go");
    };
    await expect(
      syncReadyNotice(FIRST_REMINDER, fake.ready, true),
    ).resolves.toBeUndefined();
  });
});

describe("askOnFirstCard", () => {
  it("asks once and schedules when allowed", async () => {
    const file = memory();
    const store = reminderStore(() => file);
    const fake = phone("granted");
    await askOnFirstCard(store, fake.ready, true);
    expect(fake.ask).toHaveBeenCalledTimes(1);
    expect(fake.schedule).toHaveBeenCalledTimes(1);
    expect(store.load()).toEqual({ ...FIRST_REMINDER, asked: true });
    await askOnFirstCard(store, fake.ready, true);
    expect(fake.ask).toHaveBeenCalledTimes(1);
  });

  it("refused: turns off, schedules nothing, never asks again", async () => {
    const file = memory();
    const store = reminderStore(() => file);
    const fake = phone("undetermined", "denied");
    await askOnFirstCard(store, fake.ready, true);
    expect(fake.schedule).not.toHaveBeenCalled();
    expect(store.load()).toEqual({ ...FIRST_REMINDER, on: false, asked: true });
    await askOnFirstCard(store, fake.ready, true);
    expect(fake.ask).toHaveBeenCalledTimes(1);
  });

  it("asks once even when the card shows again while the phone asks", async () => {
    const file = memory();
    const store = reminderStore(() => file);
    const fake = phone("granted");
    await Promise.all([
      askOnFirstCard(store, fake.ready, true),
      askOnFirstCard(store, fake.ready, true),
    ]);
    expect(fake.ask).toHaveBeenCalledTimes(1);
  });

  it("asks nothing with the setting off", async () => {
    const file = memory({ ...FIRST_REMINDER, on: false });
    const fake = phone("undetermined");
    await askOnFirstCard(
      reminderStore(() => file),
      fake.ready,
      true,
    );
    expect(fake.ask).not.toHaveBeenCalled();
  });

  it("asks nothing and keeps nothing while «Ready today?» is off", async () => {
    const file = memory();
    const fake = phone("undetermined");
    await askOnFirstCard(
      reminderStore(() => file),
      fake.ready,
      false,
    );
    expect(fake.ask).not.toHaveBeenCalled();
    expect(fake.schedule).not.toHaveBeenCalled();
    expect(file.value).toBeNull();
  });
});
