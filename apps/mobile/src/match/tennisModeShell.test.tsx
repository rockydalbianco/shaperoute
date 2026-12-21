import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../../App";
import type { MemorySecureStore } from "../account/testing";
import { loadSport, saveSport } from "../settings/sport";

// The tennis and padel modes in the app itself (TASK-552 part H2b,
// ADR-0436), as basketball's (basketModeShell.test.tsx): with «Tennis» or
// «Padel» the tab bar is «Feed · Today · Matches · Explore · Profile», its
// pages the tennis ones. Only while both MATCHES_ON and COURT_MATCHES_ON:
// with either off, the two stay in the app as always.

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

test.each(["tennis", "padel"] as const)(
  "with «%s» the app opens on its «Today», with the mode's tabs",
  async (sport) => {
    jest.mocked(loadSport).mockReturnValue(sport);
    await render(<App />);
    expect(tabs()).toEqual(MATCHES);
    expect(screen.getByTestId("tennis-today")).toBeOnTheScreen();
    expect(screen.queryByTestId("basket-today")).toBeNull();
    expect(screen.queryByTestId("matches-today")).toBeNull();
    expect(screen.getByRole("button", { name: "Record your match" })).toBeOnTheScreen();
  },
);

test("«Matches» is the tennis season, signed out a line to log in", async () => {
  jest.mocked(loadSport).mockReturnValue("padel");
  await render(<App />);
  await fireEvent.press(screen.getByRole("tab", { name: "Matches" }));
  expect(screen.getByTestId("tennis-page")).toBeOnTheScreen();
  expect(screen.queryByTestId("basket-page")).toBeNull();
  expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
});

test.each([
  ["the court matches", () => (mockCourtOn = false)],
  ["the mode", () => (mockMatchesOn = false)],
])("with %s off, tennis stays in the app as always", async (_name, off) => {
  off();
  jest.mocked(loadSport).mockReturnValue("tennis");
  await render(<App />);
  expect(tabs()).not.toContain("Matches");
  expect(screen.queryByTestId("tennis-today")).toBeNull();
});
