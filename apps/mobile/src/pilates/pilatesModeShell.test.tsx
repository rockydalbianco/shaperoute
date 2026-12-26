import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";

import App from "../../App";
import type { MemorySecureStore } from "../account/testing";
import { loadSport, saveSport } from "../settings/sport";

// The Pilates mode in the app itself (TASK-676 part D2, ADR-0492): with the
// switch on, «Feed · Today · Sessions · Explore · Profile»; off, the app as
// always. The setup is `../yoga/yogaModeShell.test.tsx`'s.

let mockPilatesOn = true;
jest.mock("./pilatesOn", () => ({
  get PILATES_ON() {
    return mockPilatesOn;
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

test("on, the app opens on «Today» with the mode's tabs, and leaves them", async () => {
  mockPilatesOn = true;
  jest.mocked(loadSport).mockReturnValue("pilates");
  await render(<App />);
  expect(tabs()).toEqual(["Feed", "Today", "Sessions", "Explore", "Profile"]);
  expect(screen.getByTestId("pilates-today")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("tab", { name: "Sessions" }));
  expect(screen.getByTestId("pilates-sessions")).toBeOnTheScreen();
  await act(async () => saveSport("run"));
  expect(tabs()).toEqual(["Feed", "Draw", "Messages", "Explore", "Profile"]);
  expect(screen.queryByTestId("pilates-sessions")).toBeNull();
});

test("off, there is no such mode", async () => {
  mockPilatesOn = false;
  jest.mocked(loadSport).mockReturnValue("pilates");
  await render(<App />);
  expect(tabs()).toEqual(["Feed", "Draw", "Messages", "Explore", "Profile"]);
  expect(screen.queryByTestId("pilates-today")).toBeNull();
});
