import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../../App";
import type { MemorySecureStore } from "../account/testing";
import { loadSport, saveSport } from "../settings/sport";

// The «Outings» mode in the app itself (TASK-526 part A, ADR-0421): with
// cross-country skiing, ski touring or mountaineering the tab bar is «Feed ·
// Today · Outings · Explore · Profile», «Messages» in the header; another
// sport brings the app back. Only while OUTINGS_ON: off, the three sports
// stay in the app as always. The setup is `../trainingmode/trainingModeShell.test.tsx`'s.

// The switch as each test sets it: read when the app asks.
let mockOutingsOn = true;
jest.mock("./outingsOn", () => ({
  get OUTINGS_ON() {
    return mockOutingsOn;
  },
}));
jest.mock("react-native-webview");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { hostUri: "192.168.1.23:8081" } },
}));
jest.mock("expo-file-system");
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
// The sport kept on the phone, as each test says; saving, and telling the
// app, are the real ones (as in `../settings/SportButton.test.tsx`).
jest.mock("../settings/sport", () => {
  const actual =
    jest.requireActual<typeof import("../settings/sport")>("../settings/sport");
  return { ...actual, loadSport: jest.fn(() => "run") };
});
jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);

const store = jest.requireMock<MemorySecureStore>("expo-secure-store");
let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  store.kept.clear();
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    throw new Error(`Not in this test: ${String(input)}`);
  });
  jest
    .mocked(Location.requestForegroundPermissionsAsync)
    .mockResolvedValue({ granted: false } as never);
});

afterEach(async () => {
  fetchSpy.mockRestore();
  await act(async () => saveSport("run"));
});

/** The names of the tabs of the bar, as the screen reader reads them. */
function tabs(): string[] {
  return screen
    .getAllByRole("tab")
    .map((tab) => String(tab.props.accessibilityLabel ?? ""));
}

const OUTINGS = ["Feed", "Today", "Outings", "Explore", "Profile"];

beforeEach(() => {
  mockOutingsOn = true;
});

test("with «Ski touring» the app opens on «Today», with the mode's tabs", async () => {
  jest.mocked(loadSport).mockReturnValue("skimo");
  await render(<App />);
  expect(tabs()).toEqual(OUTINGS);
  expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Record your outing" })).toBeOnTheScreen();
  // «Messages» has no tab here: it is in the header, as in the other modes.
  expect(screen.getByTestId("ski-messages")).toBeOnTheScreen();
});

test("«Outings» without an account asks to log in", async () => {
  jest.mocked(loadSport).mockReturnValue("alpinism");
  await render(<App />);
  await fireEvent.press(screen.getByRole("tab", { name: "Outings" }));
  expect(screen.getByRole("tab", { name: "Outings" })).toBeSelected();
  expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
});

test("leaving the mode on «Outings» brings the app back, on «Draw»", async () => {
  jest.mocked(loadSport).mockReturnValue("run");
  await render(<App />);
  const always = tabs();
  await act(async () => saveSport("xc_ski"));
  expect(tabs()).toEqual(OUTINGS);
  await fireEvent.press(screen.getByRole("tab", { name: "Outings" }));
  await act(async () => saveSport("run"));
  expect(tabs()).toEqual(always);
  expect(screen.queryByTestId("outings-page")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});

test("off, the three sports stay in the app as always", async () => {
  mockOutingsOn = false;
  jest.mocked(loadSport).mockReturnValue("skimo");
  await render(<App />);
  expect(tabs()).not.toContain("Outings");
  expect(screen.queryByTestId("outings-today")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});

// The four on the water (TASK-533 part C): «Feed · Today · Explore ·
// Profile», «Spots» after part E (the user's choice of 2026-12-04).
const WATER = ["Feed", "Today", "Explore", "Profile"];

test("with «Windsurf» the bar has no «Outings» and «Today» is the water's", async () => {
  jest.mocked(loadSport).mockReturnValue("windsurf");
  await render(<App />);
  expect(tabs()).toEqual(WATER);
  expect(screen.getByTestId("water-today")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Record your outing" })).toBeOnTheScreen();
  expect(screen.getByTestId("ski-messages")).toBeOnTheScreen();
});

test("from mountaineering's «Outings» to sailing, «Today» opens", async () => {
  jest.mocked(loadSport).mockReturnValue("alpinism");
  await render(<App />);
  await fireEvent.press(screen.getByRole("tab", { name: "Outings" }));
  await act(async () => saveSport("sail"));
  expect(tabs()).toEqual(WATER);
  expect(screen.getByRole("tab", { name: "Today" })).toBeSelected();
  expect(screen.getByTestId("water-today")).toBeOnTheScreen();
});
