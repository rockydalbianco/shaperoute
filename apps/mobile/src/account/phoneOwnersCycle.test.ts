import session from "@shaperoute/shared-types/fixtures/session.json";

import { NO_CYCLE_LOG, withNote, withPeriodStart } from "../cycle/cycleLog";
import {
  appCycleSettings,
  cycleShown,
  forgetCycleSettings,
  NO_CYCLE_SETTINGS,
  saveCycleSettings,
} from "../cycle/cycleSettings";
import { appCycleLog, forgetCycleLog, saveCycleLog } from "../cycle/cycleStore";
import { setCurrentOwner } from "./currentOwner";
import {
  claimPhoneData,
  forgetPhoneDataOf,
  PHONE_OWNERS_FILE,
  serverOf,
} from "./phoneOwners";

// What «My cycle» keeps on the phone, and the account (TASK-673 part A1).
// The privacy text the user approved (row P2) says: it belongs to the
// account signed in, another account on the same phone does not see it, and
// it is deleted with «Delete all my cycle data» or with the account. So
// signing out deletes nothing: the days wait for that account, and nobody
// else reads them.

jest.mock("expo-secure-store", () =>
  jest.requireActual<typeof import("./testing")>("./testing").memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../cycle/memoryDisk.testing"));

const disk =
  jest.requireMock<typeof import("../cycle/memoryDisk.testing")>("expo-file-system");

const URL = "http://api";
const ME = session.user;
const OTHER = ME.id + 1;
const SOMEBODY_ELSE = "5d0b9e1a-7c2f-4e3d-8a6b-1f9c3e7d2a40";
const HERS = withNote(withPeriodStart(NO_CYCLE_LOG, "2026-03-10"), "2026-03-11", "x");
const ON = { ...NO_CYCLE_SETTINGS, on: true, understood: true };

/** The four files of an account: the log, the settings, and their copies. */
const filesOf = (owner: number): string[] =>
  [
    `days.${owner}.json`,
    `days.json.${owner}.copy`,
    `days-settings.${owner}.json`,
    `days-settings.json.${owner}.copy`,
  ].map((name) => `file:///documents/phone-only/${name}`);

/** What the phone has in the folder of «My cycle». */
const kept = (): string[] =>
  [...disk.files.keys()].filter((uri) => uri.includes("/phone-only/")).sort();

/** Signs `owner` in and writes days and settings as the page will. */
function write(owner: number): void {
  setCurrentOwner(owner);
  expect(saveCycleLog(HERS)).toBe(true);
  expect(saveCycleSettings(ON)).toBe(true);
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

test("signing out deletes nothing, and nobody else reads it", () => {
  write(ME.id);
  expect(kept()).toEqual(filesOf(ME.id).sort());

  // Signed out: nothing is shown, nothing was deleted.
  setCurrentOwner(null);
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
  expect(cycleShown(undefined, true)).toBe(false);
  expect(kept()).toEqual(filesOf(ME.id).sort());

  // Another account on the same phone: the section is off and empty.
  setCurrentOwner(OTHER);
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
  expect(cycleShown(undefined, true)).toBe(false);
  expect(kept()).toEqual(filesOf(ME.id).sort());

  // The first account again: her days and her settings, as she left them.
  setCurrentOwner(ME.id);
  expect(appCycleLog()).toEqual(HERS);
  expect(appCycleSettings()).toEqual(ON);
  expect(cycleShown(undefined, true)).toBe(true);
});

test("an account deleted takes its cycle data off the phone, copies too", () => {
  write(OTHER);
  write(ME.id);
  expect(kept()).toEqual([...filesOf(ME.id), ...filesOf(OTHER)].sort());

  // As `useAccount` does on the API's yes, the account still signed in.
  forgetPhoneDataOf(ME.id);
  expect(kept()).toEqual(filesOf(OTHER).sort());
  // Nothing of it is left in memory either.
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
  // No file anywhere on the phone still holds what she wrote.
  const text = (uri: string) => disk.files.get(uri) ?? "";
  const hers = [...disk.files.keys()].filter((uri) => text(uri).includes("2026-03-10"));
  expect(hers.sort()).toEqual(filesOf(OTHER).slice(0, 2).sort());

  // The other account's days are untouched.
  setCurrentOwner(OTHER);
  expect(appCycleLog()).toEqual(HERS);
  expect(appCycleSettings()).toEqual(ON);
});

test("an account deleted while signed out loses its cycle data all the same", () => {
  write(ME.id);
  setCurrentOwner(null);
  forgetPhoneDataOf(ME.id);
  expect(kept()).toEqual([]);
  setCurrentOwner(ME.id);
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
});

test("a number that comes back as somebody else's finds no cycle data", () => {
  write(ME.id);
  setCurrentOwner(null);
  // The phone knew this number as another person (a database started
  // again, TASK-507): what waited under it is let go before anybody reads.
  disk.files.set(
    `file:///documents/${PHONE_OWNERS_FILE}`,
    JSON.stringify([{ id: ME.id, publicId: SOMEBODY_ELSE, server: serverOf(URL) }]),
  );
  expect(claimPhoneData(ME, URL)).toBe(true);
  expect(kept()).toEqual([]);
  setCurrentOwner(ME.id);
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
  expect(cycleShown(undefined, true)).toBe(false);
});
