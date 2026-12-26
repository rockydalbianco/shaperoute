/**
 * «Record» over a run not saved yet (TASK-700, Luca's «si va bene» of
 * 2026-12-25): its end left by «Sign up or log in» and the tab bar, any
 * new start shows that end first, so it is saved or discarded; it is not
 * joined nor written over. A free start, a planned route, a match and the
 * «Start» of a group outing, which goes on once the end is done.
 */
import jobDone from "@shaperoute/shared-types/fixtures/route-job-done.json";
import type { LatLon } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../App";
import { apiError, type MemorySecureStore } from "../src/account/testing";
import { SIGN_IN_TO_KEEP_RUNS } from "../src/activities/activitiesDoor";
import { askRecord } from "../src/groupRuns/recordDoor";
import { clearRun, loadRun, saveRun } from "../src/navigation/trackStore";
import { loadSport, saveSport } from "../src/settings/sport";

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
  useKeepAwake: jest.fn(),
}));
jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../src/account/testing")>("../src/account/testing")
    .memorySecureStore(),
);

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const store = jest.requireMock<MemorySecureStore>("expo-secure-store");
const API = "http://192.168.1.23:8000";
const START: LatLon = [46.07, 11.12];
const METRE = 1 / 111_195;
const NOW = new Date("2026-12-26T10:50:00Z").getTime();
const MIN = 60_000;

/** A free run of 500 m stopped at 10:40 and not saved. */
function leftARun(): void {
  saveRun({
    version: 1,
    route: [],
    track: {
      fixes: [
        { point: START, timeMs: NOW - 50 * MIN, accuracyM: 5 },
        {
          point: [START[0] + 500 * METRE, START[1]],
          timeMs: NOW - 10 * MIN,
          accuracyM: 5,
        },
      ],
      distanceM: 500,
    },
    status: "stopped",
  });
}

/** The run in the file is still the one left at 10:40. */
function stillTheRunLeft(): void {
  const run = loadRun();
  expect(run?.status).toBe("stopped");
  expect(run?.track.fixes.map((fix) => fix.timeMs)).toEqual([
    NOW - 50 * MIN,
    NOW - 10 * MIN,
  ]);
}

/** The fake API: a route job done at the first poll, else 404. */
function api() {
  jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const path = String(input).replace(API, "");
    const method = init?.method ?? "GET";
    if (method === "POST" && path === "/route-jobs") {
      return Response.json(
        { job_id: "4f2c9e1a", status: "queued", result: null, error: null },
        { status: 202 },
      );
    }
    if (method === "GET" && path.split("?")[0] === "/route-jobs/4f2c9e1a") {
      return Response.json(jobDone);
    }
    return Response.json(apiError("http_error", path), { status: 404 });
  });
}

async function wait(ms: number) {
  await act(() => jest.advanceTimersByTimeAsync(ms));
}

/** The app opens on the end of the run left, which is left by «Sign up or
 * log in» and then the tab `tab`. */
async function endLeftBy(tab: RegExp) {
  await render(<App />);
  await wait(0);
  await fireEvent.press(
    await screen.findByRole("button", { name: SIGN_IN_TO_KEEP_RUNS }),
  );
  await fireEvent.press(screen.getByRole("tab", { name: tab }));
  await wait(0);
  expect(screen.queryByRole("button", { name: SIGN_IN_TO_KEEP_RUNS })).toBeNull();
}

/** The end of the run left is on the screen again, not a recording. */
function theEndAgain() {
  expect(screen.getByRole("button", { name: SIGN_IN_TO_KEEP_RUNS })).toBeOnTheScreen();
  expect(screen.queryByText("Finding your position…")).toBeNull();
  stillTheRunLeft();
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  files.clear();
  store.kept.clear();
  clearRun();
  saveSport("run");
  jest
    .mocked(Location.requestForegroundPermissionsAsync)
    .mockResolvedValue({ granted: true } as Location.LocationPermissionResponse);
  jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({
    coords: { latitude: START[0], longitude: START[1] },
  } as Location.LocationObject);
  jest
    .mocked(Location.watchPositionAsync)
    .mockResolvedValue({ remove: jest.fn() } as Location.LocationSubscription);
  api();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test("a start without a route from «Draw» shows the end left first", async () => {
  leftARun();
  await endLeftBy(/^Draw/);
  await fireEvent.press(screen.getByLabelText("Run without a route"));
  await wait(0);
  theEndAgain();
});

test("«Start» on a route drawn shows the end left first", async () => {
  leftARun();
  await endLeftBy(/^Draw/);
  await fireEvent(screen.getByTestId("map"), "message", {
    nativeEvent: { data: '{"type":"ready"}' },
  });
  await fireEvent.press(screen.getByTestId("draw-route"));
  await wait(500);
  await fireEvent.press(screen.getByText("Start"));
  await wait(0);
  theEndAgain();
  expect(screen.queryByText("Stop")).toBeNull();
});

test("«Record your match» shows the end left first, in the sport it was recorded with", async () => {
  leftARun();
  await endLeftBy(/^Draw/);
  await act(async () => saveSport("football"));
  await fireEvent.press(await screen.findByLabelText("Record your match"));
  await wait(0);
  theEndAgain();
  // A run, not a football match drawn 0–0.
  expect(loadSport()).toBe("run");
  expect(screen.getByText("Your run")).toBeOnTheScreen();
});

test("the «Start» of a group outing waits for the end left, then records", async () => {
  leftARun();
  await endLeftBy(/^Draw/);
  await act(async () => {
    askRecord("football");
  });
  await wait(0);
  theEndAgain();
  expect(loadSport()).toBe("run");
  expect(screen.getByText("Your run")).toBeOnTheScreen();

  await fireEvent.press(screen.getByText("Done"));
  await wait(0);
  // The end left the phone; the outing's recording opens, in its sport.
  expect(loadSport()).toBe("football");
  expect(screen.queryByRole("button", { name: SIGN_IN_TO_KEEP_RUNS })).toBeNull();
  // The match's sheet over the recording, which looks for the position.
  expect(screen.getByText("Finding your position…")).toBeOnTheScreen();
  expect(screen.getByText("11-a-side")).toBeOnTheScreen();
});
