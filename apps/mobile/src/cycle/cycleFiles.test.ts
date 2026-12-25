import { setCurrentOwner } from "../account/currentOwner";
import { deleteAllCycleData, forgetCycleOf } from "./cycleData";
import {
  type CycleLog,
  NO_CYCLE_LOG,
  periodStarts,
  withNote,
  withPeriodStart,
} from "./cycleLog";
import {
  appCycleSettings,
  CYCLE_SETTINGS_FILE,
  forgetCycleSettings,
  NO_CYCLE_SETTINGS,
  saveCycleSettings,
} from "./cycleSettings";
import {
  appCycleLog,
  CYCLE_LOG_FILE,
  forgetCycleLog,
  loadCycleLog,
  saveCycleLog,
  subscribeCycleLog,
} from "./cycleStore";
import { PHONE_ONLY_FOLDER } from "./phoneOnlyFile";

// The files of «My cycle» on the phone (TASK-673 part A1, the
// Coordinatore's condition 2): writes that lose nothing, another account on
// the same phone, and a delete proved on the disk.

jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk.testing"));

const disk =
  jest.requireMock<typeof import("./memoryDisk.testing")>("expo-file-system");

const A = 11;
const B = 22;
const doc = (name: string) => `file:///documents/${name}`;
const logOf = (who: number) => doc(`phone-only/days.${who}.json`);
const logCopyOf = (who: number) => doc(`phone-only/days.json.${who}.copy`);
const settingsOf = (who: number) => doc(`phone-only/days-settings.${who}.json`);
const settingsCopyOf = (who: number) =>
  doc(`phone-only/days-settings.json.${who}.copy`);
const allOf = (who: number) => [
  logOf(who),
  logCopyOf(who),
  settingsOf(who),
  settingsCopyOf(who),
];

const MARCH = withPeriodStart(NO_CYCLE_LOG, "2026-03-10");
const APRIL = withPeriodStart(MARCH, "2026-04-07");
const ON = { ...NO_CYCLE_SETTINGS, on: true, understood: true };

/** What the phone has, read again from its files. */
function onDisk(): CycleLog {
  forgetCycleLog();
  return loadCycleLog();
}

beforeEach(() => {
  disk.resetDisk();
  setCurrentOwner(null);
  forgetCycleLog();
  forgetCycleSettings();
});

afterAll(() => {
  setCurrentOwner(null);
});

describe("where the files are", () => {
  test("in a folder of their own, a file and its copy for each account", () => {
    expect(PHONE_ONLY_FOLDER).toBe("phone-only");
    expect(CYCLE_LOG_FILE).toBe("days.json");
    expect(CYCLE_SETTINGS_FILE).toBe("days-settings.json");
    setCurrentOwner(A);
    expect(saveCycleLog(MARCH)).toBe(true);
    expect(saveCycleSettings(ON)).toBe(true);
    expect([...disk.files.keys()].sort()).toEqual(allOf(A).sort());
    // Part A5 keeps this one folder out of the phone's backup: nothing of
    // the section may be written beside it.
    for (const uri of disk.files.keys()) {
      expect(uri.startsWith(doc("phone-only/"))).toBe(true);
    }
    expect(disk.folders.has(doc("phone-only/"))).toBe(true);
  });

  test("the folder is made on the first write", () => {
    setCurrentOwner(A);
    expect(disk.folders.size).toBe(0);
    expect(saveCycleLog(MARCH)).toBe(true);
    expect(saveCycleLog(APRIL)).toBe(true);
    expect(periodStarts(onDisk())).toEqual(["2026-03-10", "2026-04-07"]);
  });

  test("a phone that refuses the folder keeps nothing and throws nothing", () => {
    setCurrentOwner(A);
    disk.failing.folders = true;
    expect(saveCycleLog(MARCH)).toBe(false);
    expect(saveCycleSettings(ON)).toBe(false);
    expect(disk.files.size).toBe(0);
  });
});

describe("with nobody signed in", () => {
  test("nothing is written, and nothing is held until an account comes", () => {
    expect(saveCycleLog(MARCH)).toBe(false);
    expect(saveCycleSettings(ON)).toBe(false);
    expect(disk.files.size).toBe(0);
    expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
    expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
    // The first account to sign in finds nothing of it.
    setCurrentOwner(A);
    expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
    expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
  });

  test("a file with no account in its name is nobody's", () => {
    // The other files of an account are handed to the first one that reads
    // them (`ownedFile`); these never are.
    disk.folders.add(doc("phone-only/"));
    disk.files.set(doc("phone-only/days.json"), JSON.stringify(MARCH));
    disk.files.set(doc("phone-only/days.json.copy"), JSON.stringify(MARCH));
    expect(loadCycleLog()).toEqual(NO_CYCLE_LOG);
    setCurrentOwner(A);
    expect(onDisk()).toEqual(NO_CYCLE_LOG);
    expect(disk.files.has(logOf(A))).toBe(false);
    expect(disk.files.has(logCopyOf(A))).toBe(false);
  });
});

describe("another account on the same phone", () => {
  test("each account reads its own days and its own settings", () => {
    setCurrentOwner(A);
    saveCycleLog(withNote(MARCH, "2026-03-10", "only for A"));
    saveCycleSettings(ON);
    setCurrentOwner(B);
    // Not from the phone, and not from what the app still had in hand.
    expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
    expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
    expect(saveCycleLog(withPeriodStart(NO_CYCLE_LOG, "2026-05-05"))).toBe(true);
    expect(periodStarts(appCycleLog())).toEqual(["2026-05-05"]);
    setCurrentOwner(A);
    expect(periodStarts(appCycleLog())).toEqual(["2026-03-10"]);
    expect(appCycleLog().days[0].note).toBe("only for A");
    expect(appCycleSettings()).toEqual(ON);
    setCurrentOwner(null);
    expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
    expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
  });

  test("a screen is told when the account changes", () => {
    setCurrentOwner(A);
    saveCycleLog(MARCH);
    let told = 0;
    const stop = subscribeCycleLog(() => {
      told += 1;
    });
    setCurrentOwner(B);
    expect(told).toBe(1);
    expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
    stop();
    setCurrentOwner(A);
    expect(told).toBe(1);
  });
});

describe("writes that lose nothing", () => {
  beforeEach(() => {
    setCurrentOwner(A);
    expect(saveCycleLog(MARCH)).toBe(true);
  });

  test("a write cut short on the file leaves its copy, whole", () => {
    disk.failingWrites.add(logOf(A));
    expect(saveCycleLog(APRIL)).toBe(false);
    // The file was emptied and never filled: a full phone, an app closed.
    expect(disk.files.get(logOf(A))).toBe("");
    expect(periodStarts(onDisk())).toEqual(["2026-03-10", "2026-04-07"]);
  });

  test("a write cut short on the copy leaves the file of before", () => {
    disk.failingWrites.add(logCopyOf(A));
    expect(saveCycleLog(APRIL)).toBe(false);
    expect(disk.files.get(logCopyOf(A))).toBe("");
    expect(periodStarts(onDisk())).toEqual(["2026-03-10"]);
    // The phone has room again: the next write keeps both days.
    disk.failingWrites.clear();
    expect(saveCycleLog(withPeriodStart(onDisk(), "2026-04-07"))).toBe(true);
    expect(periodStarts(onDisk())).toEqual(["2026-03-10", "2026-04-07"]);
  });

  test("a broken file does not erase the history", () => {
    disk.files.set(logOf(A), '{"days":[{"day":"2026-03-');
    expect(periodStarts(onDisk())).toEqual(["2026-03-10"]);
    // And the next day written goes on top of it, not in its place.
    expect(saveCycleLog(withPeriodStart(onDisk(), "2026-04-07"))).toBe(true);
    expect(periodStarts(onDisk())).toEqual(["2026-03-10", "2026-04-07"]);
    expect(JSON.parse(disk.files.get(logOf(A)) ?? "")).toEqual(APRIL);
  });

  test("a file that went missing is read from its copy", () => {
    disk.files.delete(logOf(A));
    expect(periodStarts(onDisk())).toEqual(["2026-03-10"]);
  });

  test("one entry that does not read leaves the other days", () => {
    const text = JSON.stringify({
      days: [...APRIL.days, { day: "not a day", start: true }, 42],
    });
    disk.files.set(logOf(A), text);
    disk.files.set(logCopyOf(A), text);
    expect(periodStarts(onDisk())).toEqual(["2026-03-10", "2026-04-07"]);
  });

  test("a phone that refuses still shows the day until the app closes", () => {
    disk.failingWrites.add(logCopyOf(A));
    expect(saveCycleLog(APRIL)).toBe(false);
    expect(periodStarts(appCycleLog())).toEqual(["2026-03-10", "2026-04-07"]);
  });
});

describe("deleting, proved on the disk", () => {
  beforeEach(() => {
    for (const who of [A, B]) {
      setCurrentOwner(who);
      saveCycleLog(withNote(MARCH, "2026-03-10", `a note of ${who}`));
      saveCycleSettings(ON);
    }
  });

  test("«Delete all my cycle data» leaves nothing of the account", () => {
    setCurrentOwner(A);
    expect(deleteAllCycleData()).toBe(true);
    // Neither a file nor a copy, and the other account's are untouched.
    expect([...disk.files.keys()].sort()).toEqual(allOf(B).sort());
    expect([...disk.files.values()].join("\n")).not.toContain("a note of 11");
    // What the app had in hand is gone too, and the section is as new.
    expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
    expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
    setCurrentOwner(B);
    expect(appCycleLog().days[0].note).toBe("a note of 22");
    expect(appCycleSettings()).toEqual(ON);
  });

  test("a screen is told the days are gone", () => {
    setCurrentOwner(A);
    let told = 0;
    const stop = subscribeCycleLog(() => {
      told += 1;
    });
    deleteAllCycleData();
    stop();
    expect(told).toBe(1);
  });

  test("a copy left alone, or a broken file, goes as well", () => {
    setCurrentOwner(A);
    disk.files.delete(logOf(A));
    disk.files.set(settingsOf(A), "{");
    expect(deleteAllCycleData()).toBe(true);
    expect([...disk.files.keys()].sort()).toEqual(allOf(B).sort());
  });

  test("a delete the phone refuses is not told as done", () => {
    setCurrentOwner(A);
    disk.failingDeletes.add(logOf(A));
    expect(deleteAllCycleData()).toBe(false);
    // Her days still show, and so does the section: nothing looks deleted
    // that is not.
    expect(periodStarts(appCycleLog())).toEqual(["2026-03-10"]);
    expect(appCycleSettings()).toEqual(ON);
    expect(disk.files.has(settingsOf(A))).toBe(true);
    disk.failingDeletes.clear();
    expect(deleteAllCycleData()).toBe(true);
    expect([...disk.files.keys()].sort()).toEqual(allOf(B).sort());
  });

  test("with nobody signed in nothing is deleted", () => {
    setCurrentOwner(null);
    expect(deleteAllCycleData()).toBe(false);
    expect(disk.files.size).toBe(8);
  });

  test("an account deleted takes its days with it, whoever is signed in", () => {
    setCurrentOwner(B);
    expect(appCycleLog().days).toHaveLength(1);
    expect(forgetCycleOf(A)).toBe(true);
    expect([...disk.files.keys()].sort()).toEqual(allOf(B).sort());
    expect(appCycleLog().days[0].note).toBe("a note of 22");
    setCurrentOwner(A);
    expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
    expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
  });

  test("nothing to delete is nothing left", () => {
    disk.resetDisk();
    expect(forgetCycleOf(A)).toBe(true);
  });
});
