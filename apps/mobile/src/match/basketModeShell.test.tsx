import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../../App";
import type { MemorySecureStore } from "../account/testing";
import { loadSport, saveSport } from "../settings/sport";

// The basketball mode in the app itself (TASK-552 part D2b, ADR-0436), as
// football's (matchesModeShell.test.tsx): with «Basketball» the tab bar is
// «Feed · Today · Matches · Explore · Profile», its pages the basketball
// ones. Only while both MATCHES_ON and COURT_MATCHES_ON: with either off,
// basketball stays in the app as always.

// The switch as each test sets it: read when the app asks.
let mockMatchesOn = true;
jest.mock("./matchesOn", () => ({
  get MATCHES_ON() {
    return mockMatchesOn;
  },
}));
let mockCourtOn = true;
jest.mock("./courtOn", () => ({
  get COURT_MATCHES_ON() {
    return mockCourtOn;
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
  mockMatchesOn = true;
  mockCourtOn = true;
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

const MATCHES = ["Feed", "Today", "Matches", "Explore", "Profile"];

test("with «Basketball» the app opens on its «Today», with the mode's tabs", async () => {
  jest.mocked(loadSport).mockReturnValue("basketball");
  await render(<App />);
  expect(tabs()).toEqual(MATCHES);
  expect(screen.getByTestId("basket-today")).toBeOnTheScreen();
  expect(screen.queryByTestId("matches-today")).toBeNull();
  expect(screen.getByRole("button", { name: "Record your match" })).toBeOnTheScreen();
  expect(screen.getByTestId("ski-messages")).toBeOnTheScreen();
});

test("«Matches» is basketball's season, signed out a line to log in", async () => {
  jest.mocked(loadSport).mockReturnValue("basketball");
  await render(<App />);
  await fireEvent.press(screen.getByRole("tab", { name: "Matches" }));
  expect(screen.getByTestId("basket-page")).toBeOnTheScreen();
  expect(screen.queryByTestId("matches-page")).toBeNull();
  expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
});

test("football keeps its own pages beside basketball's", async () => {
  jest.mocked(loadSport).mockReturnValue("football");
  await render(<App />);
  expect(screen.getByTestId("matches-today")).toBeOnTheScreen();
  expect(screen.queryByTestId("basket-today")).toBeNull();
});

test.each([
  ["the court matches", () => (mockCourtOn = false)],
  ["the mode", () => (mockMatchesOn = false)],
])("with %s off, basketball stays in the app as always", async (_name, off) => {
  off();
  jest.mocked(loadSport).mockReturnValue("basketball");
  await render(<App />);
  expect(tabs()).not.toContain("Matches");
  expect(screen.queryByTestId("basket-today")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});
