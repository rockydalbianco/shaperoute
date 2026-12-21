import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../../App";
import type { MemorySecureStore } from "../account/testing";
import { loadSport, saveSport } from "../settings/sport";

// The Stretching mode in the app itself (TASK-526 part B, ADR-0421): with
// «Stretching» the tab bar is «Feed · Today · Routines · Explore ·
// Profile», «Messages» in the header; another sport brings the app back.
// Only while STRETCH_MODE_ON: off, stretching stays in the app as always.
// The setup is `../sportmode/flightModeShell.test.tsx`'s.

// The switch as each test sets it: read when the app asks.
let mockStretchOn = true;
jest.mock("../sportmode/stretchModeOn", () => ({
  get STRETCH_MODE_ON() {
    return mockStretchOn;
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
  mockStretchOn = true;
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

const STRETCH = ["Feed", "Today", "Routines", "Explore", "Profile"];

test("with «Stretching» the app opens on «Today», with the mode's tabs", async () => {
  jest.mocked(loadSport).mockReturnValue("stretch");
  await render(<App />);
  expect(tabs()).toEqual(STRETCH);
  expect(screen.getByTestId("stretch-today-page")).toBeOnTheScreen();
  expect(screen.getByTestId("stretch-today")).toBeOnTheScreen();
  // The groups are on «Routines», not on «Today».
  expect(screen.queryByTestId("stretch-shortcuts")).toBeNull();
  // «Messages» has no tab here: it is in the header, as in the other modes.
  expect(screen.getByTestId("ski-messages")).toBeOnTheScreen();
});

test("«Routines» has every category", async () => {
  jest.mocked(loadSport).mockReturnValue("stretch");
  await render(<App />);
  await fireEvent.press(screen.getByRole("tab", { name: "Routines" }));
  expect(screen.getByRole("tab", { name: "Routines" })).toBeSelected();
  expect(screen.getByTestId("stretch-routines-page")).toBeOnTheScreen();
  expect(screen.getByTestId("stretch-tile-neck")).toBeOnTheScreen();
});

test("leaving the mode on «Routines» brings the app back, on «Draw»", async () => {
  jest.mocked(loadSport).mockReturnValue("run");
  await render(<App />);
  const always = tabs();
  await act(async () => saveSport("stretch"));
  expect(tabs()).toEqual(STRETCH);
  await fireEvent.press(screen.getByRole("tab", { name: "Routines" }));
  await act(async () => saveSport("run"));
  expect(tabs()).toEqual(always);
  expect(screen.queryByTestId("stretch-routines-page")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});

test("off, stretching stays in the app as always", async () => {
  mockStretchOn = false;
  jest.mocked(loadSport).mockReturnValue("stretch");
  await render(<App />);
  expect(tabs()).not.toContain("Routines");
  expect(screen.queryByTestId("stretch-today-page")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});
