/**
 * The push «Your food list is ready.» touched (TASK-489 part M3c): MuW
 * opens on «Nutrition», where the diary of the day shows the list. The
 * «Food» tab in the training mode; elsewhere the page in its window over
 * the app, as the sport tile and the profile open it. Only with an
 * account. What the push's data open is in
 * src/notifications/openTargetNutrition.test.ts.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../App";
import { apiError, type MemorySecureStore } from "../src/account/testing";
import { clearRun } from "../src/navigation/trackStore";
import { askedNutrition, nutritionShown } from "../src/nutrition/nutritionDoor";
import { loadSport } from "../src/settings/sport";

// The whole app, loaded cold.
jest.setTimeout(20_000);

jest.mock("expo-notifications");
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
jest.mock("../src/settings/sport", () => ({
  ...jest.requireActual<typeof import("../src/settings/sport")>(
    "../src/settings/sport",
  ),
  loadSport: jest.fn(),
}));

type Phone = typeof import("../__mocks__/expo-notifications");
const phone = jest.requireMock<Phone>("expo-notifications");
const store = jest.requireMock<MemorySecureStore>("expo-secure-store");
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const API = "http://192.168.1.23:8000";
const SESSION_KEY = "shaperoute.session";
const FOOD_LIST_READY = { kind: "food_list_ready" };

function signedIn() {
  store.kept.set(SESSION_KEY, JSON.stringify(session));
}

beforeEach(() => {
  jest.useFakeTimers();
  files.clear();
  store.kept.clear();
  clearRun();
  nutritionShown();
  phone.resetPhone();
  jest.mocked(loadSport).mockReturnValue("run");
  jest
    .mocked(Location.requestForegroundPermissionsAsync)
    .mockResolvedValue({ granted: true } as Location.LocationPermissionResponse);
  jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({
    coords: { latitude: 46.067, longitude: 11.1215 },
  } as Location.LocationObject);
  jest
    .mocked(Location.watchPositionAsync)
    .mockResolvedValue({ remove: jest.fn() } as Location.LocationSubscription);
  jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const path = String(input).replace(API, "");
    return path === "/me"
      ? Response.json(session.user)
      : Response.json(apiError("http_error", path), { status: 404 });
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  nutritionShown();
});

async function open() {
  await render(<App />);
  await act(() => jest.advanceTimersByTimeAsync(0));
}

test("touched, the push opens «Nutrition» in its window over the app", async () => {
  signedIn();
  await open();
  expect(screen.queryByTestId("nutrition-page")).toBeNull();

  await act(async () => phone.tap(FOOD_LIST_READY));

  expect(await screen.findByTestId("nutrition-page")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Nutrition" })).toBeOnTheScreen();
  // Closed, it is no longer wanted: the door is empty again.
  await fireEvent.press(screen.getByTestId("nutrition-close"));
  expect(screen.queryByTestId("nutrition-page")).toBeNull();
  expect(askedNutrition()).toBeNull();
  expect(screen.getByRole("tab", { name: "Draw", selected: true })).toBeOnTheScreen();
});

test("the push that opened the app opens «Nutrition» once the account is there", async () => {
  signedIn();
  phone.phone.last = phone.response(FOOD_LIST_READY);
  await open();
  expect(await screen.findByTestId("nutrition-page")).toBeOnTheScreen();
  expect(screen.getByTestId("nutrition-close")).toBeOnTheScreen();
});

test("in the training mode the push opens the «Food» tab", async () => {
  jest.mocked(loadSport).mockReturnValue("gym");
  signedIn();
  await open();

  await act(async () => phone.tap(FOOD_LIST_READY));

  expect(
    await screen.findByRole("tab", { name: "Food", selected: true }),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("nutrition-page")).toBeOnTheScreen();
  // The tab itself, not the window over it.
  expect(screen.queryByTestId("nutrition-close")).toBeNull();
  expect(askedNutrition()).toBeNull();
});

test("without an account the push opens nothing", async () => {
  await open();
  await act(async () => phone.tap(FOOD_LIST_READY));
  await act(() => jest.advanceTimersByTimeAsync(0));
  expect(screen.queryByTestId("nutrition-page")).toBeNull();
});
