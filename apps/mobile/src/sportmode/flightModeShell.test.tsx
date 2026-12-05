import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../../App";
import type { MemorySecureStore } from "../account/testing";
import { loadSport, saveSport } from "../settings/sport";

// The paragliding mode in the app itself (TASK-526 part C, ADR-0421): with
// «Paragliding» the tab bar is «Feed · Today · Takeoffs · Explore ·
// Profile», «Messages» in the header; another sport brings the app back.
// Only while FLIGHT_MODE_ON: off, paragliding stays in the app as always.
// The setup is `./outingsModeShell.test.tsx`'s.

// The switch as each test sets it: read when the app asks.
let mockFlightOn = true;
jest.mock("./flightModeOn", () => ({
  get FLIGHT_MODE_ON() {
    return mockFlightOn;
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

const FLIGHT = ["Feed", "Today", "Takeoffs", "Explore", "Profile"];

beforeEach(() => {
  mockFlightOn = true;
});

test("with «Paragliding» the app opens on «Today», with the mode's tabs", async () => {
  jest.mocked(loadSport).mockReturnValue("paragliding");
  await render(<App />);
  expect(tabs()).toEqual(FLIGHT);
  expect(screen.getByTestId("flight-today")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Record your flight" })).toBeOnTheScreen();
  // «Takeoffs» is a tab: no row for it on «Today».
  expect(screen.queryByTestId("takeoffs-button")).toBeNull();
  // «Messages» has no tab here: it is in the header, as in the other modes.
  expect(screen.getByTestId("ski-messages")).toBeOnTheScreen();
});

test("«Takeoffs» is the map over the page, without ✕", async () => {
  jest.mocked(loadSport).mockReturnValue("paragliding");
  await render(<App />);
  await fireEvent.press(screen.getByRole("tab", { name: "Takeoffs" }));
  expect(screen.getByRole("tab", { name: "Takeoffs" })).toBeSelected();
  expect(screen.getByTestId("takeoffs-tab")).toBeOnTheScreen();
  expect(screen.queryByTestId("takeoffs-close")).toBeNull();
});

test("leaving the mode on «Takeoffs» brings the app back, on «Draw»", async () => {
  jest.mocked(loadSport).mockReturnValue("run");
  await render(<App />);
  const always = tabs();
  await act(async () => saveSport("paragliding"));
  expect(tabs()).toEqual(FLIGHT);
  await fireEvent.press(screen.getByRole("tab", { name: "Takeoffs" }));
  await act(async () => saveSport("run"));
  expect(tabs()).toEqual(always);
  expect(screen.queryByTestId("takeoffs-tab")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});

test("off, paragliding stays in the app as always", async () => {
  mockFlightOn = false;
  jest.mocked(loadSport).mockReturnValue("paragliding");
  await render(<App />);
  expect(tabs()).not.toContain("Takeoffs");
  expect(screen.queryByTestId("flight-today")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});
