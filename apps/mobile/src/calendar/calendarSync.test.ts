import type { GymPlan } from "@shaperoute/shared-types";

import type { DoneItem, WantedEvent } from "./calendarEvents";
import { type CalendarKeeper, type CalendarStore, EMPTY_STORE } from "./calendarStore";
import {
  addPastActivities,
  removeCalendar,
  syncCalendar,
  turnCalendarOff,
  turnCalendarOn,
} from "./calendarSync";
import type { CalendarAccess, PhoneCalendar } from "./phoneCalendar";

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

// TASK-635 (ADR-0482): the calendar «MuW» kept in step, one way, and no
// event ever written outside it.

const PUSH: GymPlan = {
  key: "pl00000000000001",
  name: "Push",
  days: [1, 4],
  items: [{ kind: "load", sets: 3, reps: 10, load_kg: 40 }],
  position: 0,
  updated_at: "2026-12-01T10:00:00Z",
};
const NOW = new Date(2026, 11, 21, 9, 0, 0);
const OLD: DoneItem = {
  id: "old",
  startedMs: new Date(2026, 5, 1, 8).getTime(),
  durationS: 1800,
  title: "Run",
  notes: "",
};
const NEW: DoneItem = {
  id: "new",
  startedMs: new Date(2026, 11, 22, 8).getTime(),
  durationS: 1800,
  title: "Run",
  notes: "",
};

/** A phone with calendars and events in memory. */
function fakePhone(access: CalendarAccess = "granted") {
  const calendars = new Map<string, Map<string, WantedEvent>>();
  /** Another calendar of the person, which MuW must never touch. */
  calendars.set("theirs", new Map([["dentist", {} as WantedEvent]]));
  const where = new Map<string, string>();
  let made = 0;
  let asked = 0;
  const phone: PhoneCalendar = {
    async access() {
      return access;
    },
    async ask() {
      asked += 1;
      return access;
    },
    async calendar(id) {
      if (id !== null && calendars.has(id)) {
        return id;
      }
      made += 1;
      const fresh = `muw-${made}`;
      calendars.set(fresh, new Map());
      return fresh;
    },
    async create(calendarId, event) {
      const id = `event-${where.size + 1}-${event.key}`;
      calendars.get(calendarId)?.set(id, event);
      where.set(id, calendarId);
      return id;
    },
    async update(eventId, event) {
      const calendarId = where.get(eventId);
      const calendar = calendarId === undefined ? undefined : calendars.get(calendarId);
      if (calendar === undefined || !calendar.has(eventId)) {
        return false;
      }
      calendar.set(eventId, event);
      return true;
    },
    async remove(eventId) {
      const calendarId = where.get(eventId);
      if (calendarId !== undefined) {
        calendars.get(calendarId)?.delete(eventId);
      }
    },
    async removeCalendar(id) {
      calendars.delete(id);
    },
  };
  return { phone, calendars, asked: () => asked };
}

function fakeKeeper(start: CalendarStore = { ...EMPTY_STORE, events: {} }) {
  let kept = start;
  const keeper: CalendarKeeper = {
    load: () => ({ ...kept, events: { ...kept.events } }),
    save: (store) => {
      kept = store;
    },
  };
  return { keeper, kept: () => kept };
}

const INPUT = { plans: [PUSH], items: [OLD, NEW], now: NOW };

test("off: nothing is asked and nothing is written", async () => {
  const { phone, calendars, asked } = fakePhone();
  const { keeper } = fakeKeeper();
  expect(await syncCalendar(INPUT, phone, keeper)).toEqual({ state: "off" });
  expect(asked()).toBe(0);
  expect([...calendars.keys()]).toEqual(["theirs"]);
});

test("turned on: one calendar, the plan's days and the activities from then on", async () => {
  const { phone, calendars } = fakePhone();
  const { keeper, kept } = fakeKeeper();
  expect(await turnCalendarOn(NOW, phone, keeper)).toBe("granted");
  const outcome = await syncCalendar(INPUT, phone, keeper);
  expect(outcome).toMatchObject({ state: "done", updated: 0, removed: 0 });
  expect([...calendars.keys()]).toEqual(["theirs", "muw-1"]);
  const titles = [...(calendars.get("muw-1")?.values() ?? [])];
  // The activity of June waits for the history; the one after the switch
  // is there, and its day (Tuesday) is no plan day.
  expect(titles.filter((one) => !one.allDay).map((one) => one.key)).toEqual([
    "done:new",
  ]);
  expect(titles.filter((one) => one.allDay)).toHaveLength(52);
  expect(kept().calendarId).toBe("muw-1");
  // The person's own calendar is as it was.
  expect(calendars.get("theirs")?.size).toBe(1);
});

test("a second round writes nothing", async () => {
  const { phone, calendars } = fakePhone();
  const { keeper } = fakeKeeper();
  await turnCalendarOn(NOW, phone, keeper);
  await syncCalendar(INPUT, phone, keeper);
  const size = calendars.get("muw-1")?.size;
  expect(await syncCalendar(INPUT, phone, keeper)).toEqual({
    state: "done",
    created: 0,
    updated: 0,
    removed: 0,
  });
  expect(calendars.get("muw-1")?.size).toBe(size);
});

test("the history comes in once asked for, and only once", async () => {
  const { phone, calendars } = fakePhone();
  const { keeper } = fakeKeeper();
  await turnCalendarOn(NOW, phone, keeper);
  await syncCalendar(INPUT, phone, keeper);
  await addPastActivities(keeper);
  expect(await syncCalendar(INPUT, phone, keeper)).toMatchObject({ created: 1 });
  expect(await syncCalendar(INPUT, phone, keeper)).toMatchObject({ created: 0 });
  const keys = [...(calendars.get("muw-1")?.values() ?? [])].map((one) => one.key);
  expect(keys.filter((key) => key === "done:old")).toHaveLength(1);
});

test("a plan deleted takes its days away", async () => {
  const { phone, calendars } = fakePhone();
  const { keeper } = fakeKeeper();
  await turnCalendarOn(NOW, phone, keeper);
  await syncCalendar(INPUT, phone, keeper);
  const outcome = await syncCalendar({ ...INPUT, plans: [] }, phone, keeper);
  expect(outcome).toMatchObject({ removed: 52 });
  expect([...(calendars.get("muw-1")?.values() ?? [])].map((one) => one.key)).toEqual([
    "done:new",
  ]);
});

test("a plan renamed rewrites its days in place", async () => {
  const { phone, calendars } = fakePhone();
  const { keeper } = fakeKeeper();
  await turnCalendarOn(NOW, phone, keeper);
  await syncCalendar(INPUT, phone, keeper);
  const renamed = { ...PUSH, name: "Push day" };
  const outcome = await syncCalendar({ ...INPUT, plans: [renamed] }, phone, keeper);
  expect(outcome).toMatchObject({ created: 0, updated: 52, removed: 0 });
  expect(calendars.get("muw-1")?.size).toBe(53);
});

test("the phone says no: nothing is written, and the switch stays off", async () => {
  const { phone, calendars } = fakePhone("blocked");
  const { keeper, kept } = fakeKeeper();
  expect(await turnCalendarOn(NOW, phone, keeper)).toBe("blocked");
  expect(kept().on).toBe(false);
  expect(await syncCalendar(INPUT, phone, keeper)).toEqual({ state: "off" });
  expect([...calendars.keys()]).toEqual(["theirs"]);
});

test("access taken back later: the round stops before the calendar", async () => {
  const { keeper } = fakeKeeper({ ...EMPTY_STORE, on: true, events: {} });
  const { phone, calendars } = fakePhone("denied");
  expect(await syncCalendar(INPUT, phone, keeper)).toEqual({ state: "denied" });
  expect([...calendars.keys()]).toEqual(["theirs"]);
});

test("the calendar deleted by hand is made again, with everything", async () => {
  const { phone, calendars } = fakePhone();
  const { keeper, kept } = fakeKeeper();
  await turnCalendarOn(NOW, phone, keeper);
  await syncCalendar(INPUT, phone, keeper);
  calendars.delete("muw-1");
  expect(await syncCalendar(INPUT, phone, keeper)).toMatchObject({ created: 53 });
  expect(kept().calendarId).toBe("muw-2");
  expect(calendars.get("muw-2")?.size).toBe(53);
});

test("turned off: what is there stays, nothing more is written", async () => {
  const { phone, calendars } = fakePhone();
  const { keeper } = fakeKeeper();
  await turnCalendarOn(NOW, phone, keeper);
  await syncCalendar(INPUT, phone, keeper);
  await turnCalendarOff(keeper);
  expect(await syncCalendar({ ...INPUT, plans: [] }, phone, keeper)).toEqual({
    state: "off",
  });
  expect(calendars.get("muw-1")?.size).toBe(53);
});

test("«Remove everything» takes MuW's calendar away and no other", async () => {
  const { phone, calendars } = fakePhone();
  const { keeper, kept } = fakeKeeper();
  await turnCalendarOn(NOW, phone, keeper);
  await syncCalendar(INPUT, phone, keeper);
  await removeCalendar(phone, keeper);
  expect([...calendars.keys()]).toEqual(["theirs"]);
  expect(calendars.get("theirs")?.size).toBe(1);
  expect(kept()).toEqual({ ...EMPTY_STORE, events: {} });
});

test("turning it on again keeps the day it was first turned on", async () => {
  const { phone } = fakePhone();
  const { keeper, kept } = fakeKeeper();
  await turnCalendarOn(NOW, phone, keeper);
  await turnCalendarOn(new Date(2027, 0, 1), phone, keeper);
  expect(kept().sinceMs).toBe(NOW.getTime());
});
