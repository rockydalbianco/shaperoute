// The modules of «My cycle» and the opening of the app (TASK-673 part A1).
// With Metro's inline requires a module runs the first time one of its
// names is used (`startupModules.ts`): the store and the settings listen to
// the change of account, but only from the moment something uses them.
// Here the account changes before anything of the section was loaded, as
// when somebody signs out without ever opening the page: nothing was read,
// so nothing of the account of before is in memory, and what loads later
// reads the account signed in then. Part A1 needs no line in
// `startupModules.ts`; a part that sets a reminder will.

jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk.testing"));

type Disk = typeof import("./memoryDisk.testing");
type Owner = typeof import("../account/currentOwner");
type Store = typeof import("./cycleStore");
type Settings = typeof import("./cycleSettings");
type Data = typeof import("./cycleData");
type Log = typeof import("./cycleLog");

const A = 11;
const B = 22;

/** One opening of the app: its own modules, none of them run before. */
function opened(
  phone: { files: Map<string, string>; folders: Set<string> },
  run: (app: {
    disk: Disk;
    owner: Owner;
    store: () => Store;
    settings: () => Settings;
    data: () => Data;
    log: Log;
  }) => void,
): { files: Map<string, string>; folders: Set<string> } {
  let left = phone;
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const disk = require("expo-file-system") as Disk;
    disk.resetDisk();
    phone.files.forEach((text, uri) => disk.files.set(uri, text));
    phone.folders.forEach((uri) => disk.folders.add(uri));
    run({
      disk,
      owner: require("../account/currentOwner") as Owner,
      // Each runs on its first use, as in the app.
      store: () => require("./cycleStore") as Store,
      settings: () => require("./cycleSettings") as Settings,
      data: () => require("./cycleData") as Data,
      log: require("./cycleLog") as Log,
    });
    /* eslint-enable @typescript-eslint/no-require-imports */
    left = { files: new Map(disk.files), folders: new Set(disk.folders) };
  });
  return left;
}

/** A phone where the account A wrote her days in an opening of before. */
function phoneWithHerDays(): { files: Map<string, string>; folders: Set<string> } {
  return opened({ files: new Map(), folders: new Set() }, (app) => {
    app.owner.setCurrentOwner(A);
    const days = app.log.withPeriodStart(app.log.NO_CYCLE_LOG, "2026-03-10");
    expect(app.store().saveCycleLog(days)).toBe(true);
    const { NO_CYCLE_SETTINGS, saveCycleSettings } = app.settings();
    expect(saveCycleSettings({ ...NO_CYCLE_SETTINGS, on: true })).toBe(true);
  });
}

test("the account changed before the section was ever loaded: nothing of before shows", () => {
  const phone = phoneWithHerDays();
  expect(phone.files.size).toBe(4);

  const after = opened(phone, (app) => {
    // The app opens with A signed in; she signs out and B signs in, and
    // nothing of the section has run yet: nobody listened.
    app.owner.setCurrentOwner(A);
    app.owner.setCurrentOwner(null);
    app.owner.setCurrentOwner(B);
    expect(app.disk.asked.times).toBe(0);

    // The first use, now: the account signed in now, with nothing.
    expect(app.store().appCycleLog()).toEqual(app.log.NO_CYCLE_LOG);
    expect(app.settings().appCycleSettings()).toEqual(app.settings().NO_CYCLE_SETTINGS);
    expect(app.settings().cycleShown(undefined, true)).toBe(false);

    // Loaded, they listen: A again reads her own days.
    app.owner.setCurrentOwner(A);
    expect(app.log.periodStarts(app.store().appCycleLog())).toEqual(["2026-03-10"]);
    expect(app.settings().cycleShown(undefined, true)).toBe(true);
  });
  // Signing out and in deleted nothing and wrote nothing.
  expect(after.files).toEqual(phone.files);
});

test("signed out before the section was ever loaded: nothing is read at all", () => {
  const phone = phoneWithHerDays();
  opened(phone, (app) => {
    app.owner.setCurrentOwner(A);
    app.owner.setCurrentOwner(null);
    expect(app.store().appCycleLog()).toEqual(app.log.NO_CYCLE_LOG);
    expect(app.settings().cycleShown(undefined, true)).toBe(false);
    expect(app.store().saveCycleLog(app.log.NO_CYCLE_LOG)).toBe(false);
    expect(app.disk.asked.times).toBe(0);
  });
});

test("deleted before the section was ever loaded: the files go all the same", () => {
  const phone = phoneWithHerDays();
  const after = opened(phone, (app) => {
    app.owner.setCurrentOwner(A);
    // The account is deleted from «Settings», the page never opened.
    expect(app.data().forgetCycleOf(A)).toBe(true);
  });
  expect([...after.files.keys()]).toEqual([]);
});
