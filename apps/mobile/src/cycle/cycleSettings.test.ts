import { setCurrentOwner } from "../account/currentOwner";
import {
  appCycleSettings,
  cycleSettingsFrom,
  cycleShown,
  forgetCycleSettings,
  loadCycleSettings,
  NO_CYCLE_SETTINGS,
  saveCycleSettings,
  subscribeCycleSettings,
} from "./cycleSettings";

// What the user chose for «My cycle» (TASK-673 part A1): all off until she
// turns each on, and hers alone.

jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk.testing"));

const disk =
  jest.requireMock<typeof import("./memoryDisk.testing")>("expo-file-system");

const A = 11;
const B = 22;
const ON = { ...NO_CYCLE_SETTINGS, on: true };

beforeEach(() => {
  disk.resetDisk();
  setCurrentOwner(null);
  forgetCycleSettings();
});

afterAll(() => {
  setCurrentOwner(null);
});

test("everything is off until she turns it on", () => {
  expect(NO_CYCLE_SETTINGS).toEqual({
    on: false,
    understood: false,
    reminder: false,
    healthRead: false,
    locked: false,
  });
  setCurrentOwner(A);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
});

test("only a plain yes turns a setting on", () => {
  for (const data of [null, undefined, 3, "on", []]) {
    expect(cycleSettingsFrom(data)).toEqual(NO_CYCLE_SETTINGS);
  }
  expect(
    cycleSettingsFrom({ on: 1, understood: "true", reminder: true, locked: null }),
  ).toEqual({ ...NO_CYCLE_SETTINGS, reminder: true });
});

test("they are kept for the account, and read again from the phone", () => {
  setCurrentOwner(A);
  const mine = {
    ...ON,
    understood: true,
    reminder: true,
    healthRead: true,
    locked: true,
  };
  expect(saveCycleSettings(mine)).toBe(true);
  forgetCycleSettings();
  expect(loadCycleSettings()).toEqual(mine);
  setCurrentOwner(B);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
  setCurrentOwner(A);
  expect(appCycleSettings()).toEqual(mine);
});

test("a screen is told when they change", () => {
  setCurrentOwner(A);
  let told = 0;
  const stop = subscribeCycleSettings(() => {
    told += 1;
  });
  saveCycleSettings(ON);
  expect(told).toBe(1);
  stop();
  saveCycleSettings(NO_CYCLE_SETTINGS);
  expect(told).toBe(1);
});

describe("whether anything of the section shows", () => {
  test("not while the switch is off, whatever she chose", () => {
    setCurrentOwner(A);
    saveCycleSettings(ON);
    expect(cycleShown()).toBe(false);
    expect(cycleShown(ON)).toBe(false);
  });

  test("with the switch off the phone is not even asked", () => {
    setCurrentOwner(A);
    saveCycleSettings(ON);
    forgetCycleSettings();
    disk.asked.times = 0;
    expect(cycleShown()).toBe(false);
    expect(disk.asked.times).toBe(0);
    // With it on, the settings are read from the phone.
    expect(cycleShown(undefined, true)).toBe(true);
    expect(disk.asked.times).toBeGreaterThan(0);
  });

  test("with the switch on: only signed in, and only if she turned it on", () => {
    setCurrentOwner(A);
    expect(cycleShown(NO_CYCLE_SETTINGS, true)).toBe(false);
    expect(cycleShown(ON, true)).toBe(true);
    saveCycleSettings(ON);
    expect(cycleShown(undefined, true)).toBe(true);
    // Another account on the same phone did not turn it on.
    setCurrentOwner(B);
    expect(cycleShown(undefined, true)).toBe(false);
    // And with nobody signed in there is no section: an account is for
    // people of at least 16.
    setCurrentOwner(null);
    expect(cycleShown(ON, true)).toBe(false);
  });
});
