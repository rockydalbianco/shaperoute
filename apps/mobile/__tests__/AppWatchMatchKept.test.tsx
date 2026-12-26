/**
 * A match recorded with the phone and not saved yet, and a workout of the
 * watch of the same sport opened before it is (TASK-552 part F6h), over the
 * whole app: the workout saved or discarded, «Record» shows the end of the
 * phone's run, with its own score. Case by case: watch/phoneMatchKept.test.tsx.
 */
import activities from "@shaperoute/shared-types/fixtures/activities.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../App";
import { apiError, type MemorySecureStore } from "../src/account/testing";
import { endMatch, newMatch, tap } from "../src/match/matchState";
import { saveMatch } from "../src/match/matchStore";
import { clearRun, saveRun } from "../src/navigation/trackStore";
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

/** The file of a match of the watch, begun at `atMs`: one goal. */
function workout(atMs: number) {
  return {
    v: 1,
    activity: "football",
    startedAtMs: atMs,
    endedAtMs: atMs + 30 * MIN,
    status: "stopped",
    route: null,
    fixes: [
      [46.067, 11.1215, atMs + 5_000, 5, null],
      [46.069, 11.1215, atMs + 29 * MIN, 5, null],
    ],
    pauses: [],
    distanceM: 222,
    movingMs: 29 * MIN,
    kcal: null,
    heartAvgBpm: null,
    matchTaps: [{ id: "tap-1", key: "goal", atMs: atMs + 9 * MIN }],
  };
}

let fetchSpy: jest.SpiedFunction<typeof fetch>;

const SAVED = /^\/me\/activities\/[0-9a-f]{16}$/;

/** The app opened, on «My activities». */
async function openActivities() {
  const app = await render(<App />);
  await fireEvent.press(await screen.findByRole("tab", { name: /^Profile/ }));
  await fireEvent.press(await screen.findByRole("button", { name: /^My activities/ }));
  return app;
}

beforeEach(() => {
  files.clear();
  store.kept.clear();
  store.kept.set("shaperoute.session", JSON.stringify(session));
  clearRun();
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
    const path = String(input).replace(API, "");
    const method = init?.method ?? "GET";
    if (method === "GET" && path === "/me") {
      return Response.json(session.user);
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

const save = () =>
  fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));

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
      files.set(
        WAITING,
        JSON.stringify([
          { id: "w1", owner: OWNER, receivedAtMs: T0, file: workout(T0) },
        ]),
      );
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
