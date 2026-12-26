/**
 * A workout of the Apple Watch stays on the phone until it is saved or
 * discarded (TASK-702; the user's choice of TASK-370 part B3c), over the
 * whole app: «Open» on its card, then the app closed by the phone while its
 * end is on screen, and opened again.
 */
import activities from "@shaperoute/shared-types/fixtures/activities.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../App";
import { setCurrentOwner } from "../src/account/currentOwner";
import { apiError, type MemorySecureStore } from "../src/account/testing";
import { loadOutbox, MAX_WAITING, saveOutbox } from "../src/activities/outbox";
import { endMatch, newMatch, tap } from "../src/match/matchState";
import { saveMatch } from "../src/match/matchStore";
import { clearRun, loadRun, saveRun } from "../src/navigation/trackStore";
import { saveSport } from "../src/settings/sport";
import { WATCH_RUNS_FILE } from "../src/watch/watchRuns";

jest.setTimeout(30_000);

jest.mock("react-native-webview");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { hostUri: "192.168.1.23:8081" } },
}));
// The phone's documents folder, in memory, as after closing the app.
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
  return {
    File,
    files,
    Paths: {
      document: { uri: "file:///documents/" },
      cache: { uri: "file:///cache/" },
    },
  };
});
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3, BestForNavigation: 6 },
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));
jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../src/account/testing")>("../src/account/testing")
    .memorySecureStore(),
);

// The matches of the wrist, on in the next build of the phone.
jest.mock("../src/watch/watchMatchOn", () => ({
  ...jest.requireActual("../src/watch/watchMatchOn"),
  WATCH_MATCH_ON: true,
}));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const store = jest.requireMock<MemorySecureStore>("expo-secure-store");
const API = "http://192.168.1.23:8000";
const OWNER = session.user.id;
const WAITING = `file:///documents/${WATCH_RUNS_FILE}`;
const T0 = Date.UTC(2026, 11, 26, 9, 0, 0);
const MIN = 60_000;

/** The file of a workout of the watch, begun at `atMs`, `metres` long. */
function workout(atMs: number, metres: number) {
  return {
    v: 1,
    activity: "running",
    startedAtMs: atMs,
    endedAtMs: atMs + 30 * MIN,
    status: "stopped",
    route: null,
    fixes: [
      [46.067, 11.1215, atMs + 5_000, 5, null],
      [46.067 + metres / 111_195, 11.1215, atMs + 29 * MIN, 5, null],
    ],
    pauses: [],
    distanceM: metres,
    movingMs: 29 * MIN,
    kcal: null,
    heartAvgBpm: null,
  };
}

/** The workouts waiting, as the version on the stores today writes them. */
function waiting(...runs: { id: string; owner?: number; file: unknown }[]): void {
  files.set(
    WAITING,
    JSON.stringify(runs.map((run, i) => ({ receivedAtMs: T0 + i, ...run }))),
  );
}

let online: boolean;
/** What GET /me answers. */
let me: () => Promise<Response>;
let fetchSpy: jest.SpiedFunction<typeof fetch>;

const SAVED = /^\/me\/activities\/[0-9a-f]{16}$/;

/** The activities the API was asked to save. */
function saved(): string[] {
  return fetchSpy.mock.calls
    .filter(([, init]) => init?.method === "PUT")
    .map(([input]) => String(input).replace(API, ""))
    .filter((path) => SAVED.test(path));
}

/** The app opened, on «My activities». */
async function openActivities() {
  const app = await render(<App />);
  await fireEvent.press(await screen.findByRole("tab", { name: /^Profile/ }));
  await fireEvent.press(await screen.findByRole("button", { name: /^My activities/ }));
  return app;
}

const cards = () => screen.queryAllByTestId("watch-run");

beforeEach(() => {
  files.clear();
  store.kept.clear();
  store.kept.set("shaperoute.session", JSON.stringify(session));
  clearRun();
  online = true;
  me = async () => Response.json(session.user);
  jest
    .mocked(Location.requestForegroundPermissionsAsync)
    .mockResolvedValue({ granted: true } as Location.LocationPermissionResponse);
  jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({
    coords: { latitude: 46.067, longitude: 11.1215 },
  } as Location.LocationObject);
  jest
    .mocked(Location.watchPositionAsync)
    .mockResolvedValue({ remove: jest.fn() } as Location.LocationSubscription);
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (!online) {
      throw new TypeError("Network request failed");
    }
    const path = String(input).replace(API, "");
    const method = init?.method ?? "GET";
    if (method === "GET" && path === "/me") {
      return me();
    }
    if (method === "GET" && path === "/me/activities") {
      return Response.json({ activities: [], next: null, total: 0 });
    }
    if (method === "PUT" && SAVED.test(path)) {
      return Response.json(activities.activities[0]);
    }
    return Response.json(apiError("http_error", path), { status: 404 });
  });
});

afterEach(() => {
  fetchSpy.mockRestore();
});

/** «Open» on the first card, to the end of a run. */
async function openEnd() {
  await fireEvent.press(screen.getAllByRole("button", { name: /^Open, / })[0]);
  expect(await screen.findByText("Your run")).toBeOnTheScreen();
}

const save = () =>
  fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));

test("opened, the app closed before «Save», opened again: it is still offered", async () => {
  waiting({ id: "w1", owner: OWNER, file: workout(T0, 5000) });
  const app = await openActivities();
  await openEnd();
  await app.unmount();

  await openActivities();
  expect(cards()).toHaveLength(1);
});

test("«Save» with no network, the app closed, opened with it: one activity, no card", async () => {
  waiting(
    { id: "w1", owner: OWNER, file: workout(T0, 5000) },
    { id: "w2", owner: OWNER, file: workout(T0 + 60 * MIN, 3000) },
  );
  const app = await openActivities();
  online = false;
  await openEnd();
  await save();
  expect(loadOutbox()).toHaveLength(1);
  await app.unmount();
  fetchSpy.mockClear();

  online = true;
  await openActivities();
  await waitFor(() => expect(loadOutbox()).toHaveLength(0));
  expect(saved()).toHaveLength(1);
  // The other one waits as it was.
  expect(cards()).toHaveLength(1);
  expect(screen.getByRole("button", { name: /^Open, .*5\.0/ })).toBeOnTheScreen();
});

test("a «Save» that fails keeps it: said, and offered at the next opening", async () => {
  online = false;
  waiting({ id: "w1", owner: OWNER, file: workout(T0, 5000) });
  const full = Array.from({ length: MAX_WAITING }, (_, i) => ({
    id: `${i}`,
    owner: OWNER,
    request: {
      track: [],
      pauses: [],
      points: null,
      similarity: null,
      shape: null,
      word: null,
      style: null,
      title: null,
    },
  }));
  expect(saveOutbox(full)).toBe(true);
  const app = await openActivities();
  await openEnd();
  await save();
  expect(screen.getByText(/^The phone holds 20 runs/)).toBeOnTheScreen();
  await app.unmount();

  await openActivities();
  expect(cards()).toHaveLength(1);
});

test("«Discard» at its end, sure: gone, also at the next opening", async () => {
  waiting({ id: "w1", owner: OWNER, file: workout(T0, 5000) });
  const app = await openActivities();
  await openEnd();
  await fireEvent.press(screen.getByText("Discard"));
  // Not before the yes.
  expect(files.has(WAITING)).toBe(true);
  await fireEvent.press(screen.getByText("Discard run"));
  expect(files.has(WAITING)).toBe(false);
  await app.unmount();

  await openActivities();
  expect(cards()).toHaveLength(0);
  expect(loadOutbox()).toEqual([]);
});

test("another account signs in with its end on screen: the end goes, the workout waits", async () => {
  waiting({ id: "w1", owner: OWNER, file: workout(T0, 5000) });
  await openActivities();
  await openEnd();
  await act(async () => setCurrentOwner(OWNER + 1));
  expect(screen.queryByText("Your run")).toBeNull();
  expect(files.has(WAITING)).toBe(true);
});

test("signed out with its end on screen, «Done»: it waits, and so does a run of the phone", async () => {
  let answer: (response: Response) => void = () => {};
  me = () => new Promise((resolve) => (answer = resolve));
  // Come with nobody signed in: anyone's, its end stays.
  waiting({ id: "w1", file: workout(T0, 5000) });
  await openActivities();
  await openEnd();
  // A run of the phone not saved, behind it in its file.
  saveRun({
    version: 1,
    route: [],
    track: {
      fixes: [
        { point: [46.06, 11.12], timeMs: T0 - 90 * MIN, accuracyM: 5 },
        { point: [46.07, 11.12], timeMs: T0 - 60 * MIN, accuracyM: 5 },
      ],
      distanceM: 1112,
    },
    status: "stopped",
  });
  await act(async () =>
    answer(Response.json(apiError("not_signed_in", "Sign in"), { status: 401 })),
  );
  await fireEvent.press(await screen.findByText("Done"));
  expect(screen.queryByText("Your run")).toBeNull();
  expect(files.has(WAITING)).toBe(true);
  expect(loadRun()?.track.distanceM).toBe(1112);
});

describe("a match of the phone not saved yet, behind the workout's (TASK-552 F6h)", () => {
  /** The phone recorded a match, 3 goals, 40 minutes from `atMs`. */
  function phoneMatch(atMs: number): void {
    saveRun({
      version: 1,
      route: [],
      track: {
        fixes: [0, 40].map((minute) => ({
          point: [46.06 + minute / 10_000, 11.12] as [number, number],
          timeMs: atMs + minute * MIN,
          accuracyM: 5,
        })),
        distanceM: 445,
      },
      status: "stopped",
    });
    let match = newMatch("football", atMs);
    for (const minute of [5, 6, 7]) {
      match = tap(match, "goal", atMs + minute * MIN);
    }
    saveMatch({ ...endMatch(match, atMs + 40 * MIN), firstFixMs: atMs });
  }

  /** «Us» of the matches the API was asked to keep, each with its run. */
  function matchesSent(): number[] {
    return fetchSpy.mock.calls
      .filter(
        ([input, init]) =>
          init?.method === "PUT" && /\/me\/matches\//.test(String(input)),
      )
      .map(
        ([, init]) => (JSON.parse(String(init?.body)) as { score_us: number }).score_us,
      );
  }

  test.each([
    ["saved", [1, 3]],
    ["discarded", [3]],
  ])(
    "the workout %s: «Record» shows the phone's end, with its score",
    async (out, sent) => {
      saveSport("football");
      const file = {
        ...workout(T0, 5000),
        activity: "football",
        matchTaps: [{ id: "tap-1", key: "goal", atMs: T0 + 9 * MIN }],
      };
      waiting({ id: "w1", owner: OWNER, file });
      await openActivities();
      phoneMatch(T0 + 26 * 60 * MIN);
      await fireEvent.press(screen.getAllByRole("button", { name: /^Open, / })[0]);
      expect(await screen.findByLabelText("Us: 1")).toBeOnTheScreen();

      if (out === "saved") {
        await save();
      } else {
        await fireEvent.press(screen.getByText("Discard"));
        await fireEvent.press(screen.getByText("Discard run"));
      }
      expect(files.has(WAITING)).toBe(false);
      await fireEvent.press(await screen.findByLabelText("Record your match"));
      expect(await screen.findByLabelText("Us: 3")).toBeOnTheScreen();
      await save();
      await waitFor(() => expect(matchesSent()).toEqual(sent));
    },
  );
});
