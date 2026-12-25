/// <reference types="node" />

import { readdirSync, readFileSync } from "fs";
import { join } from "path";

import { setCurrentOwner } from "../account/currentOwner";
import { deleteAllCycleData } from "./cycleData";
import { NO_CYCLE_LOG, withNote, withPeriodStart } from "./cycleLog";
import {
  CYCLE_SETTINGS_FILE,
  forgetCycleSettings,
  NO_CYCLE_SETTINGS,
  saveCycleSettings,
} from "./cycleSettings";
import {
  appCycleLog,
  CYCLE_LOG_FILE,
  forgetCycleLog,
  saveCycleLog,
} from "./cycleStore";
import { PHONE_ONLY_FOLDER } from "./phoneOnlyFile";

// «My cycle» is named nowhere a stranger could read it (TASK-673 part A1,
// the Coordinatore's condition 5; rule 2 of the task): not in the name of a
// file, not in a log, not in an error. And nothing in this folder talks to
// the network or reads the clock on its own.

jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk.testing"));

const disk =
  jest.requireMock<typeof import("./memoryDisk.testing")>("expo-file-system");

/** The words that would say what the section is about. */
const NAMES = /cycl|period|menstr|ovul|fertil|luteal|follic|flow|sympt|pregnan|health/i;

/** The folder's own code: neither its tests nor what only tests use. */
const SOURCES = readdirSync(__dirname)
  .filter((name) => /\.tsx?$/.test(name) && !/\.(test|testing)\.tsx?$/.test(name))
  .map((name) => ({ name, text: readFileSync(join(__dirname, name), "utf8") }));

const LOG = withNote(
  withPeriodStart(NO_CYCLE_LOG, "2026-03-10"),
  "2026-03-10",
  "a note",
);

beforeEach(() => {
  disk.resetDisk();
  setCurrentOwner(11);
  forgetCycleLog();
  forgetCycleSettings();
});

afterAll(() => {
  setCurrentOwner(null);
});

test("the folder's code is read by these checks", () => {
  expect(SOURCES.map((source) => source.name)).toEqual(
    expect.arrayContaining([
      "calendarDay.ts",
      "cycleData.ts",
      "cycleLog.ts",
      "cycleSettings.ts",
      "cycleStore.ts",
      "cycleSwitch.ts",
      "estimates.ts",
      "phoneOnlyFile.ts",
    ]),
  );
});

test("no file on the phone is named after the section", () => {
  for (const name of [PHONE_ONLY_FOLDER, CYCLE_LOG_FILE, CYCLE_SETTINGS_FILE]) {
    expect(name).not.toMatch(NAMES);
  }
  expect(saveCycleLog(LOG)).toBe(true);
  expect(saveCycleSettings({ ...NO_CYCLE_SETTINGS, on: true })).toBe(true);
  expect(disk.files.size).toBe(4);
  for (const uri of [...disk.files.keys(), ...disk.folders]) {
    expect(uri).not.toMatch(NAMES);
  }
});

test("a phone that refuses is answered with false: no log, no error", () => {
  const spies = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
    jest.spyOn(console, level).mockImplementation(() => undefined),
  );
  try {
    expect(saveCycleLog(LOG)).toBe(true);
    expect(saveCycleSettings({ ...NO_CYCLE_SETTINGS, on: true })).toBe(true);
    // A full phone, on the copy and on the file.
    for (const uri of [...disk.files.keys()]) {
      disk.failingWrites.add(uri);
    }
    expect(saveCycleLog(withPeriodStart(LOG, "2026-04-07"))).toBe(false);
    expect(saveCycleSettings(NO_CYCLE_SETTINGS)).toBe(false);
    // A file that does not read.
    disk.failingWrites.clear();
    for (const uri of [...disk.files.keys()]) {
      disk.files.set(uri, "{ not json");
    }
    forgetCycleLog();
    expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
    // A folder the phone will not make, a file it will not delete.
    disk.failing.folders = true;
    expect(saveCycleLog(LOG)).toBe(false);
    for (const uri of [...disk.files.keys()]) {
      disk.failingDeletes.add(uri);
    }
    expect(deleteAllCycleData()).toBe(false);
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
  } finally {
    for (const spy of spies) {
      spy.mockRestore();
    }
  }
});

test.each(SOURCES)(
  "$name writes no log, and no error names the section",
  ({ text }) => {
    const lines = text.split("\n");
    expect(lines.filter((line) => /\bconsole\s*\./.test(line))).toEqual([]);
    const errors = lines.filter((line) => /\bthrow\b|new [A-Za-z]*Error\(/.test(line));
    expect(errors.filter((line) => NAMES.test(line))).toEqual([]);
  },
);

test.each(SOURCES)("$name sends nothing anywhere", ({ text }) => {
  // No network of its own, and none through the app's: not the API, not
  // the AI, not the Feed, not the posts, not the adverts.
  expect(text).not.toMatch(
    /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/,
  );
  const imports = [...text.matchAll(/from\s+"([^"]+)"/g)].map((match) => match[1]);
  for (const from of imports) {
    expect(from).not.toMatch(/^\.\.\/(api|coach|feed|social|ads|strava|share)(\/|$)/);
    expect(from).not.toMatch(
      /analytics|sentry|firebase|google-mobile-ads|expo-sharing/i,
    );
  }
});

test("the estimates and the log read no file, no clock and no time zone", () => {
  for (const name of [
    "calendarDay.ts",
    "cycleLog.ts",
    "estimates.ts",
    "cycleSwitch.ts",
  ]) {
    const text = SOURCES.find((source) => source.name === name)?.text ?? "";
    expect(text).not.toBe("");
    // Only the calendar: no «now», no local time, no chance.
    expect(text).not.toMatch(
      /Date\.now|new Date\(\s*\)|getTimezoneOffset|\.get(Date|Day|Month|FullYear|Hours)\(/,
    );
    expect(text).not.toMatch(/toLocale|Intl\.|Math\.random|performance\./);
    const imports = [...text.matchAll(/from\s+"([^"]+)"/g)].map((match) => match[1]);
    for (const from of imports) {
      expect(from).toMatch(
        /^\.\/(calendarDay|cycleLog|cycleSwitch)$|^\.\.\/nutrition\/localDay$/,
      );
    }
  }
});
