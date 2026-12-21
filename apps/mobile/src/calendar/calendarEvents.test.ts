import type { GymPlan } from "@shaperoute/shared-types";

import {
  type DoneItem,
  dayKey,
  daysDone,
  doneEvents,
  MIN_EVENT_MS,
  pastCount,
  PLAN_HORIZON_DAYS,
  planDayEvents,
  wantedEvents,
} from "./calendarEvents";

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

// TASK-635 (ADR-0482): what MuW wants in its calendar of the phone.

/** A workout on Mondays and Thursdays, without an end. */
const PUSH: GymPlan = {
  key: "pl00000000000001",
  name: "Push",
  days: [1, 4],
  items: [{ kind: "load", sets: 3, reps: 10, load_kg: 40 }],
  position: 0,
  updated_at: "2026-12-01T10:00:00Z",
};

/** Monday 21 December 2026, 9 in the morning on the phone's clock. */
const NOW = new Date(2026, 11, 21, 9, 0, 0);

const RUN: DoneItem = {
  id: "run-1",
  startedMs: new Date(2026, 11, 20, 18, 30).getTime(),
  durationS: 3600,
  title: "Run",
  notes: "10.0 km",
};

test("a plan's days ahead are all-day events, one for each day", () => {
  const events = planDayEvents([PUSH], NOW, new Set(), 8);
  expect(events.map((one) => one.key)).toEqual([
    "plan:pl00000000000001:2026-12-21",
    "plan:pl00000000000001:2026-12-24",
    "plan:pl00000000000001:2026-12-28",
  ]);
  for (const one of events) {
    expect(one.allDay).toBe(true);
    expect(one.title).toBe("Push");
    expect(one.endMs).toBe(one.startMs);
    expect(new Date(one.startMs).getHours()).toBe(0);
  }
});

test("a plan without an end is written for the whole horizon, and no further", () => {
  const events = planDayEvents([PUSH], NOW);
  // Two days a week for 26 weeks.
  expect(events).toHaveLength((PLAN_HORIZON_DAYS / 7) * 2);
  const last = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + 181);
  expect(Math.max(...events.map((one) => one.startMs))).toBeLessThanOrEqual(
    last.getTime(),
  );
});

test("the same reading twice gives the same events", () => {
  expect(planDayEvents([PUSH], NOW, new Set(), 30)).toEqual(
    planDayEvents([PUSH], new Date(2026, 11, 21, 23, 0), new Set(), 30),
  );
});

test("a day with an activity done has no all-day event", () => {
  const today = dayKey(NOW);
  const events = planDayEvents([PUSH], NOW, new Set([today]), 8);
  expect(events.map((one) => one.key)).toEqual([
    "plan:pl00000000000001:2026-12-24",
    "plan:pl00000000000001:2026-12-28",
  ]);
});

test("days gone by are not wanted", () => {
  const tuesday = new Date(2026, 11, 22, 9);
  const keys = planDayEvents([PUSH], tuesday, new Set(), 3).map((one) => one.key);
  expect(keys).toEqual(["plan:pl00000000000001:2026-12-24"]);
});

test("no plans, no days", () => {
  expect(planDayEvents([], NOW)).toEqual([]);
});

test("an activity done has its real start and length", () => {
  const [event] = doneEvents([RUN], 0, false);
  expect(event).toEqual({
    key: "done:run-1",
    title: "Run",
    notes: "10.0 km",
    allDay: false,
    startMs: RUN.startedMs,
    endMs: RUN.startedMs + 3_600_000,
  });
});

test("an activity of no length still shows", () => {
  const [event] = doneEvents([{ ...RUN, durationS: 0 }], 0, false);
  expect(event.endMs - event.startMs).toBe(MIN_EVENT_MS);
});

test("activities older than the switch wait for the history", () => {
  const since = NOW.getTime();
  const after: DoneItem = { ...RUN, id: "run-2", startedMs: since + 1000 };
  expect(doneEvents([RUN, after], since, false).map((one) => one.key)).toEqual([
    "done:run-2",
  ]);
  expect(doneEvents([RUN, after], since, true).map((one) => one.key)).toEqual([
    "done:run-1",
    "done:run-2",
  ]);
  expect(pastCount([RUN, after], since)).toBe(1);
});

test("everything wanted: today's workout done replaces its day", () => {
  const gym: DoneItem = {
    id: "gym-1",
    startedMs: new Date(2026, 11, 21, 7, 0).getTime(),
    durationS: 2700,
    title: "Gym",
    notes: "",
  };
  expect(daysDone([gym])).toEqual(new Set(["2026-12-21"]));
  const keys = wantedEvents([PUSH], [gym], NOW, 0, false).map((one) => one.key);
  expect(keys.slice(0, 2)).toEqual(["done:gym-1", "plan:pl00000000000001:2026-12-24"]);
  expect(keys).not.toContain("plan:pl00000000000001:2026-12-21");
});
