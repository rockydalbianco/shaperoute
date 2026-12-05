import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../../App";
import type { MemorySecureStore } from "../account/testing";
import { loadSport, saveSport } from "../settings/sport";

// The football and five-a-side mode in the app itself (TASK-552 part B4b,
// ADR-0436): with «Football» or «Five-a-side» the tab bar is «Feed · Today
// · Matches · Explore · Profile», «Messages» in the header; another sport
// brings the app back. Only while MATCHES_ON: off, the two sports stay in
// the app as always. The setup is `../sportmode/flightModeShell.test.tsx`'s.

// The switch as each test sets it: read when the app asks.
let mockMatchesOn = true;
jest.mock("./matchesOn", () => ({
  get MATCHES_ON() {
    return mockMatchesOn;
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

test("with «Football» the app opens on «Today», with the mode's tabs", async () => {
  jest.mocked(loadSport).mockReturnValue("football");
  await render(<App />);
  expect(tabs()).toEqual(MATCHES);
  expect(screen.getByTestId("matches-today")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Record your match" })).toBeOnTheScreen();
  // «Messages» has no tab here: it is in the header, as in the other modes.
  expect(screen.getByTestId("ski-messages")).toBeOnTheScreen();
});

test("«Matches» is the season of five-a-side, signed out a line to log in", async () => {
  jest.mocked(loadSport).mockReturnValue("futsal");
  await render(<App />);
  await fireEvent.press(screen.getByRole("tab", { name: "Matches" }));
  expect(screen.getByRole("tab", { name: "Matches" })).toBeSelected();
  expect(screen.getByTestId("matches-page")).toBeOnTheScreen();
  expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
});

test("leaving the mode on «Matches» brings the app back, on «Draw»", async () => {
  // Football is chosen only when the sports are switched on (canChoose):
  // the app starts with it, as when it was saved.
  jest.mocked(loadSport).mockReturnValue("football");
  await render(<App />);
  expect(tabs()).toEqual(MATCHES);
  await fireEvent.press(screen.getByRole("tab", { name: "Matches" }));
  await act(async () => saveSport("run"));
  expect(tabs()).toContain("Draw");
  expect(tabs()).not.toContain("Matches");
  expect(screen.getByRole("tab", { name: "Draw" })).toBeSelected();
  expect(screen.queryByTestId("matches-page")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});

test("off, football stays in the app as always", async () => {
  mockMatchesOn = false;
  jest.mocked(loadSport).mockReturnValue("football");
  await render(<App />);
  expect(tabs()).not.toContain("Matches");
  expect(screen.queryByTestId("matches-today")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});
