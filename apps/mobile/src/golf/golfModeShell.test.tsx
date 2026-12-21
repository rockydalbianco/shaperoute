import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../../App";
import type { MemorySecureStore } from "../account/testing";
import { loadSport, saveSport } from "../settings/sport";

// The golf mode in the app itself (TASK-552 part C4, ADR-0436), as
// basketball's (match/basketModeShell.test.tsx): with «Golf» the tab bar is
// «Feed · Today · Rounds · Explore · Profile», its pages golf's. Only while
// both MATCHES_ON and GOLF_ON: with golf off, the app of today, unchanged.

// The switch as each test sets it: read when the app asks.
let mockMatchesOn = true;
jest.mock("../match/matchesOn", () => ({
  get MATCHES_ON() {
    return mockMatchesOn;
  },
}));
let mockGolfOn = true;
jest.mock("./golfOn", () => ({
  get GOLF_ON() {
    return mockGolfOn;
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
  mockGolfOn = true;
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

// What golf shows today, with its rounds off: the app as it was before
// part C4 (the tabs of a sport with no mode of its own).
const TODAY_TABS = ["Feed", "Draw", "Messages", "Explore", "Profile"];

test("with «Golf» the app opens on its «Today», with the mode's tabs", async () => {
  jest.mocked(loadSport).mockReturnValue("golf");
  await render(<App />);
  expect(tabs()).toEqual(["Feed", "Today", "Rounds", "Explore", "Profile"]);
  expect(screen.getByTestId("golf-today")).toBeOnTheScreen();
  expect(screen.queryByTestId("matches-today")).toBeNull();
  expect(screen.getByRole("button", { name: "Record your round" })).toBeOnTheScreen();
});

test("«Rounds» is golf's year, signed out a line to log in", async () => {
  jest.mocked(loadSport).mockReturnValue("golf");
  await render(<App />);
  await fireEvent.press(screen.getByRole("tab", { name: "Rounds" }));
  expect(screen.getByTestId("golf-page")).toBeOnTheScreen();
  expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
});

test("basketball and football keep their own pages beside golf's", async () => {
  jest.mocked(loadSport).mockReturnValue("football");
  await render(<App />);
  expect(screen.getByTestId("matches-today")).toBeOnTheScreen();
  expect(screen.queryByTestId("golf-today")).toBeNull();
});

test.each([
  ["golf's rounds", () => (mockGolfOn = false)],
  ["the mode", () => (mockMatchesOn = false)],
])("with %s off, golf is the app of today, unchanged", async (_name, off) => {
  off();
  jest.mocked(loadSport).mockReturnValue("golf");
  await render(<App />);
  expect(tabs()).toEqual(TODAY_TABS);
  expect(screen.queryByTestId("golf-today")).toBeNull();
  expect(screen.queryByTestId("golf-page")).toBeNull();
  // Today's «Record your round» of the «Draw» page, as before part C4.
  expect(screen.getByTestId("run-no-route")).toHaveTextContent("Record your round");
  // Nothing of golf was asked of the API.
  const asked = fetchSpy.mock.calls.map(([input]) => String(input));
  expect(asked.filter((url) => url.includes("golf"))).toEqual([]);
});
