/**
 * The monthly notification of the body measurements (TASK-674 part A) is
 * loaded with the app (src/startupModules.ts): with Metro's inline requires
 * its listeners would otherwise start only once «Nutrition» used the
 * module, and a sign-out before that would leave the notification of the
 * 1st scheduled. The tests of the module import it themselves, so only
 * this one sees it. Loading it reads no file and asks nothing.
 */
jest.mock("expo", () => ({ registerRootComponent: jest.fn() }));
// The app itself, out of the way: only index.ts's own imports load.
jest.mock("../src/intro/Root", () => ({ Root: () => null }));
jest.mock("expo-location", () => ({
  Accuracy: { BestForNavigation: 6 },
  ActivityType: { Fitness: 3 },
  isBackgroundLocationAvailableAsync: jest.fn(),
  startLocationUpdatesAsync: jest.fn(),
  stopLocationUpdatesAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));
jest.mock("expo-task-manager", () => ({
  defineTask: jest.fn(),
  isAvailableAsync: jest.fn(),
}));
jest.mock("../src/settings/sport", () => ({
  ...jest.requireActual("../src/settings/sport"),
  subscribeSport: jest.fn(() => () => {}),
}));

// The phone's scheduled notifications, with one of ours left from before.
jest.mock("expo-notifications", () => {
  const scheduled = new Set<string>(["muw-measure-month", "morning-ready"]);
  return {
    scheduled,
    SchedulableTriggerInputTypes: { MONTHLY: "monthly", DAILY: "daily" },
    getAllScheduledNotificationsAsync: jest.fn(async () =>
      [...scheduled].map((identifier) => ({ identifier })),
    ),
    scheduleNotificationAsync: jest.fn(async () => "id"),
    cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
      scheduled.delete(id);
    }),
    getPermissionsAsync: jest.fn(async () => ({ status: "granted", granted: true })),
    requestPermissionsAsync: jest.fn(async () => ({
      status: "granted",
      granted: true,
    })),
  };
});

// The phone's files, keeping each one looked at.
jest.mock("expo-file-system", () => {
  const looks: string[] = [];
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      looks.push(this.uri);
      return false;
    }
    textSync(): string {
      looks.push(this.uri);
      return "";
    }
  }
  return { File, Directory: File, Paths: { document: { uri: "file:///d/" } }, looks };
});

type Phone = {
  scheduled: Set<string>;
  scheduleNotificationAsync: jest.Mock;
  getPermissionsAsync: jest.Mock;
  requestPermissionsAsync: jest.Mock;
};

test("index.ts loads it: a sign-out takes back the notification, with nothing read or asked", async () => {
  let phone: Phone | null = null;
  let setOwner: ((owner: number | null) => void) | null = null;
  let looks: string[] | null = null;
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    looks = (require("expo-file-system") as { looks: string[] }).looks;
    require("../index");
    phone = require("expo-notifications") as Phone;
    setOwner = (
      require("../src/account/currentOwner") as {
        setCurrentOwner: (owner: number | null) => void;
      }
    ).setCurrentOwner;
    /* eslint-enable @typescript-eslint/no-require-imports */
  });
  if (phone === null || setOwner === null || looks === null) {
    throw new Error("index.ts did not load");
  }
  const loaded: Phone = phone;
  const files: string[] = looks;
  const signIn: (owner: number | null) => void = setOwner;

  // Nothing at loading.
  expect(loaded.getPermissionsAsync).not.toHaveBeenCalled();

  // A sign-in then a sign-out, «Nutrition» never opened.
  signIn(12);
  signIn(null);
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(loaded.scheduled.has("muw-measure-month")).toBe(false);
  expect(loaded.scheduled.has("morning-ready")).toBe(true);
  // Switched off: no file of the measurements read, nothing asked, nothing
  // scheduled.
  expect(files.filter((uri) => uri.includes("measure"))).toEqual([]);
  expect(loaded.getPermissionsAsync).not.toHaveBeenCalled();
  expect(loaded.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(loaded.scheduleNotificationAsync).not.toHaveBeenCalled();
});
