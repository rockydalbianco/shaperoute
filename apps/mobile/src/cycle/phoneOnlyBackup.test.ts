import { nativeBackupExclusion } from "../../modules/backup-exclusion";
import { setCurrentOwner } from "../account/currentOwner";
import {
  files,
  inBackup,
  markedFolders,
  resetDisk,
  restoreFromBackup,
  swiftModule,
} from "../storage/backupDisk.testing";
import { deleteAllCycleData } from "./cycleData";
import { NO_CYCLE_LOG, periodStarts, withPeriodStart } from "./cycleLog";
import {
  appCycleSettings,
  forgetCycleSettings,
  NO_CYCLE_SETTINGS,
  saveCycleSettings,
} from "./cycleSettings";
import { appCycleLog, forgetCycleLog, saveCycleLog } from "./cycleStore";

// The folder of what stays on this phone alone and the phone's backup
// (TASK-714, the user's choice 10 of TASK-673 «Sì, fuori dal backup»): out
// of it before the first file is written, or nothing is written.

jest.mock("expo-file-system", () =>
  jest.requireActual("../storage/backupDisk.testing"),
);
jest.mock("../../modules/backup-exclusion", () => ({
  nativeBackupExclusion: jest.fn(),
}));

const native = jest.mocked(nativeBackupExclusion);
const FOLDER = "file:///documents/phone-only/";
const MARCH = withPeriodStart(NO_CYCLE_LOG, "2026-03-10");
const ON = { ...NO_CYCLE_SETTINGS, on: true, understood: true };

beforeEach(() => {
  resetDisk();
  native.mockReset().mockReturnValue(swiftModule);
  setCurrentOwner(11);
  forgetCycleLog();
  forgetCycleSettings();
});

afterAll(() => {
  setCurrentOwner(null);
});

test("the folder is marked before anything is written in it", () => {
  const excludeFolder = jest.fn((uri: string) => {
    expect([...files.keys()]).toEqual([]);
    return swiftModule.excludeFolder(uri);
  });
  native.mockReturnValue({ excludeFolder });
  expect(saveCycleLog(MARCH)).toBe(true);
  expect(excludeFolder.mock.results).toEqual([{ type: "return", value: true }]);
  expect(files.size).toBe(2);
  expect(inBackup()).toEqual([]);
});

test("nothing of it is ever in the backup, for any account", () => {
  for (const who of [11, 22]) {
    setCurrentOwner(who);
    expect(saveCycleLog(MARCH)).toBe(true);
    expect(saveCycleSettings(ON)).toBe(true);
  }
  expect(files.size).toBe(8);
  expect(markedFolders()).toEqual([FOLDER]);
  expect(inBackup()).toEqual([]);
  // Emptied and written again: the folder stayed, and so did its mark.
  expect(deleteAllCycleData()).toBe(true);
  expect(saveCycleLog(MARCH)).toBe(true);
  expect(inBackup()).toEqual([]);
});

test("a phone restored from the backup starts with nothing, as the page says", () => {
  expect(saveCycleLog(MARCH)).toBe(true);
  expect(saveCycleSettings(ON)).toBe(true);
  restoreFromBackup();
  forgetCycleLog();
  forgetCycleSettings();
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
});

test("a folder an older build made is marked at the next write", () => {
  native.mockReturnValue(null);
  expect(saveCycleLog(MARCH)).toBe(true);
  expect(inBackup()).toHaveLength(2);
  native.mockReturnValue(swiftModule);
  expect(saveCycleSettings(ON)).toBe(true);
  expect(inBackup()).toEqual([]);
});

test("without the module, as in Expo Go, what she writes is kept", () => {
  native.mockReturnValue(null);
  expect(saveCycleLog(MARCH)).toBe(true);
  forgetCycleLog();
  expect(periodStarts(appCycleLog())).toEqual(["2026-03-10"]);
});

describe("on an iPhone that does not take the mark", () => {
  const refusing = {
    says: { excludeFolder: () => false },
    throws: {
      excludeFolder: (): boolean => {
        throw new Error("Operation not permitted");
      },
    },
  };

  test.each(Object.entries(refusing))(
    "nothing is written, and the page is told (%s)",
    (_how, module) => {
      const spies = (["log", "info", "warn", "error"] as const).map((level) =>
        jest.spyOn(console, level).mockImplementation(() => undefined),
      );
      try {
        native.mockReturnValue(module);
        // The page shows a save that gave false (`NOT_KEPT`, cycleTexts.ts).
        expect(saveCycleLog(MARCH)).toBe(false);
        expect(saveCycleSettings(ON)).toBe(false);
        expect(files.size).toBe(0);
        for (const spy of spies) {
          expect(spy).not.toHaveBeenCalled();
        }
      } finally {
        for (const spy of spies) {
          spy.mockRestore();
        }
      }
    },
  );

  test("what was there stays, still reads and can be deleted", () => {
    expect(saveCycleLog(MARCH)).toBe(true);
    native.mockReturnValue(refusing.says);
    expect(saveCycleLog(withPeriodStart(MARCH, "2026-04-07"))).toBe(false);
    forgetCycleLog();
    expect(periodStarts(appCycleLog())).toEqual(["2026-03-10"]);
    expect(deleteAllCycleData()).toBe(true);
    expect(files.size).toBe(0);
  });
});

test("reading, or saving with nobody signed in, makes no folder", () => {
  setCurrentOwner(null);
  expect(saveCycleLog(MARCH)).toBe(false);
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  setCurrentOwner(11);
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  expect(native).not.toHaveBeenCalled();
});
