import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../../App";
import type { MemorySecureStore } from "../account/testing";
import { loadSport, saveSport } from "../settings/sport";

// The Yoga mode in the app itself (TASK-531 part B3, ADR-0426): with «Yoga»
// the tab bar is «Feed · Today · Practice · Explore · Profile», «Messages»
// in the header; another sport brings the app back. Only while YOGA_ON:
// off, as it is until part B4, yoga stays in the app as always. The setup
// is `../sportmode/outingsModeShell.test.tsx`'s.

// The switch as each test sets it: read when the app asks.
let mockYogaOn = true;
jest.mock("./yogaOn", () => ({
  get YOGA_ON() {
    return mockYogaOn;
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
  mockYogaOn = true;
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

const YOGA = ["Feed", "Today", "Practice", "Explore", "Profile"];

test("with «Yoga» the app opens on «Today», with the mode's tabs", async () => {
  jest.mocked(loadSport).mockReturnValue("yoga");
  await render(<App />);
  expect(tabs()).toEqual(YOGA);
  expect(screen.getByTestId("yoga-today")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  expect(screen.getByText("Suggested")).toBeOnTheScreen();
  // «Messages» has no tab here: it is in the header, as in the other modes.
  expect(screen.getByTestId("ski-messages")).toBeOnTheScreen();
});

test("«Practice» has the practices, the courses to come, the live classes and the poses", async () => {
  jest.mocked(loadSport).mockReturnValue("yoga");
  await render(<App />);
  await fireEvent.press(screen.getByRole("tab", { name: "Practice" }));
  expect(screen.getByRole("tab", { name: "Practice" })).toBeSelected();
  expect(screen.getByTestId("yoga-practice")).toBeOnTheScreen();
  expect(
    screen.getAllByRole("radio").map((part) => part.props.accessibilityLabel),
  ).toEqual(["Practices", "Courses", "Classes", "Poses"]);
});

test("leaving the mode on «Practice» brings the app back, on «Draw»", async () => {
  // The app opens in the mode: until part B4 makes the sport ready, nobody
  // can choose it while the app is open (`useSport` refuses it).
  jest.mocked(loadSport).mockReturnValue("yoga");
  await render(<App />);
  expect(tabs()).toEqual(YOGA);
  await fireEvent.press(screen.getByRole("tab", { name: "Practice" }));
  await act(async () => saveSport("run"));
  expect(tabs()).toEqual(["Feed", "Draw", "Messages", "Explore", "Profile"]);
  expect(screen.getByRole("tab", { name: "Draw" })).toBeSelected();
  expect(screen.queryByTestId("yoga-practice")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});

test("off, yoga stays in the app as always", async () => {
  mockYogaOn = false;
  jest.mocked(loadSport).mockReturnValue("yoga");
  await render(<App />);
  expect(tabs()).not.toContain("Practice");
  expect(screen.queryByTestId("yoga-today")).toBeNull();
  expect(screen.queryByTestId("ski-messages")).toBeNull();
});
