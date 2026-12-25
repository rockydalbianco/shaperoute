/**
 * The monthly notification follows the account and the language (TASK-674
 * part A; the module is loaded with the app, __tests__/startupMeasures):
 * signing out takes it back; another account signing in has it only if it
 * turned it on; a new language writes it again in that language; switched
 * off, a sign-in takes back one left from before, reading no file.
 */
import { act } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { saveLanguageChoice } from "../i18n/language";
import {
  forgetMeasureMonth,
  keepMeasureMonth,
  MEASURE_NOTICE_ID,
  syncMeasureNotice,
  appMeasureMonth,
} from "./measureReminder";

const mockSwitch = { on: true };

jest.mock("./measureMonthOn", () => ({
  get MEASURE_MONTH_ON() {
    return mockSwitch.on;
  },
  measuresPaused: () => false,
}));

jest.mock("./measurementsOn", () => ({ MEASUREMENTS_ON: true }));

type Request = {
  identifier: string;
  content: { title: string; body: string; data: Record<string, unknown> };
  trigger: Record<string, unknown>;
};

// The phone's scheduled notifications, in memory; notifications allowed.
jest.mock("expo-notifications", () => {
  const scheduled = new Map<string, unknown>();
  return {
    scheduled,
    SchedulableTriggerInputTypes: { MONTHLY: "monthly" },
    getAllScheduledNotificationsAsync: jest.fn(async () => [...scheduled.values()]),
    scheduleNotificationAsync: jest.fn(async (request: { identifier: string }) => {
      scheduled.set(request.identifier, request);
      return request.identifier;
    }),
    cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
      scheduled.delete(id);
    }),
    getPermissionsAsync: jest.fn(async () => ({
      status: "granted",
      granted: true,
      canAskAgain: true,
    })),
    requestPermissionsAsync: jest.fn(async () => ({
      status: "granted",
      granted: true,
    })),
  };
});

// The phone's documents folder, in memory.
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
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  File: { prototype: { textSync: () => string } };
}>("expo-file-system");
const phone = jest.requireMock<{ scheduled: Map<string, Request> }>(
  "expo-notifications",
);

/** Lets the queue of syncs run to its end. */
async function settled(): Promise<void> {
  await act(async () => {
    await syncMeasureNotice(appMeasureMonth());
  });
}

function ours(): Request | undefined {
  return phone.scheduled.get(MEASURE_NOTICE_ID);
}

beforeEach(() => {
  mockSwitch.on = true;
});

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    setCurrentOwner(null);
    forgetMeasureMonth();
  });
  await settled();
  disk.files.clear();
  phone.scheduled.clear();
});

test("on for one account: the 1st at 9, for that account, words without numbers", async () => {
  setCurrentOwner(12);
  await act(async () => {
    await keepMeasureMonth({ on: true });
  });
  const notice = ours();
  expect(notice?.trigger).toEqual({ type: "monthly", day: 1, hour: 9, minute: 0 });
  expect(notice?.content.data).toEqual({ kind: "measure_month", owner: 12 });
  expect(notice?.content.title).toBe("Your monthly check-in");
  expect(notice?.content.body).toBe("Open MuW when you have a minute.");
});

test("signing out takes it back; another account has it only if it turned it on", async () => {
  setCurrentOwner(12);
  await act(async () => {
    await keepMeasureMonth({ on: true });
  });
  expect(ours()).toBeDefined();

  await act(async () => {
    setCurrentOwner(null);
  });
  await settled();
  expect(ours()).toBeUndefined();

  await act(async () => {
    setCurrentOwner(13);
  });
  await settled();
  expect(ours()).toBeUndefined();

  await act(async () => {
    await keepMeasureMonth({ on: true });
  });
  expect(ours()?.content.data).toEqual({ kind: "measure_month", owner: 13 });

  // Back to the first account, whose setting is still on.
  await act(async () => {
    setCurrentOwner(12);
  });
  await settled();
  expect(ours()?.content.data).toEqual({ kind: "measure_month", owner: 12 });
});

test("a new language writes it again in that language", async () => {
  setCurrentOwner(12);
  await act(async () => {
    await keepMeasureMonth({ on: true });
  });
  await act(async () => {
    saveLanguageChoice("it");
  });
  await settled();
  expect(ours()?.content.title).toBe("Il tuo appuntamento del mese");
  expect(ours()?.content.body).toBe("Apri MuW quando hai un minuto.");
});

test("switched off, a sign-in takes back one left from before, reading no file", async () => {
  phone.scheduled.set(MEASURE_NOTICE_ID, {
    identifier: MEASURE_NOTICE_ID,
    content: { title: "", body: "", data: {} },
    trigger: {},
  });
  phone.scheduled.set("morning-ready", {
    identifier: "morning-ready",
    content: { title: "", body: "", data: {} },
    trigger: {},
  });
  disk.files.set(
    "file:///documents/measure-month.12.json",
    JSON.stringify({ on: true, notNow: null }),
  );
  mockSwitch.on = false;
  const read = jest.spyOn(disk.File.prototype, "textSync");
  await act(async () => {
    setCurrentOwner(12);
  });
  await act(async () => {
    await syncMeasureNotice({ on: false, notNow: null });
  });
  expect(ours()).toBeUndefined();
  expect(phone.scheduled.has("morning-ready")).toBe(true);
  expect(read).not.toHaveBeenCalled();
  read.mockRestore();
});
