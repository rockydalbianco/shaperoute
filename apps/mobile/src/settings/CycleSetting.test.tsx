import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import {
  appCycleSettings,
  forgetCycleSettings,
  NO_CYCLE_SETTINGS,
  saveCycleSettings,
} from "../cycle/cycleSettings";
import { forgetCycleLog } from "../cycle/cycleStore";
import { CycleSetting } from "./CycleSetting";

// «My cycle» in «Settings» (TASK-673 part A2, the user's choice 3): the one
// way into the section. No row while CYCLE_ON is off, and none with nobody
// signed in.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../cycle/memoryDisk.testing"));

const disk =
  jest.requireMock<typeof import("../cycle/memoryDisk.testing")>("expo-file-system");

beforeEach(() => {
  disk.resetDisk();
  setCurrentOwner(11);
  forgetCycleLog();
  forgetCycleSettings();
});

afterAll(() => {
  setCurrentOwner(null);
});

test("as shipped the switch is off: no row, and the phone is asked nothing", async () => {
  // A section she had on, with the switch off again: still nothing.
  saveCycleSettings({ ...NO_CYCLE_SETTINGS, on: true, understood: true });
  forgetCycleSettings();
  disk.asked.times = 0;
  await render(<CycleSetting />);
  expect(screen.toJSON()).toBeNull();
  expect(screen.queryByText("My cycle")).toBeNull();
  expect(disk.asked.times).toBe(0);
});

test("on: the row, with what the section is under it", async () => {
  await render(<CycleSetting enabled />);
  expect(screen.getByRole("button", { name: "My cycle" })).toBeOnTheScreen();
  expect(
    screen.getByText("Log your period and see it next to your training."),
  ).toBeOnTheScreen();
  // Not opened: nothing of the page, and nothing is on yet.
  expect(screen.queryByRole("header", { name: "Before you start" })).toBeNull();
  expect(disk.files.size).toBe(0);
});

test("the row opens «Before you start»; «I understand» turns the section on", async () => {
  await render(<CycleSetting enabled />);
  await fireEvent.press(screen.getByRole("button", { name: "My cycle" }));
  expect(screen.getByRole("header", { name: "My cycle" })).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Before you start" })).toBeOnTheScreen();
  expect(appCycleSettings().on).toBe(false);
  await fireEvent.press(screen.getByRole("button", { name: "I understand" }));
  expect(appCycleSettings()).toEqual({
    ...NO_CYCLE_SETTINGS,
    on: true,
    understood: true,
  });
  expect(screen.getByTestId("cycle-today")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.queryByTestId("cycle-page")).toBeNull();
  // The row is still the way in.
  expect(screen.getByRole("button", { name: "My cycle" })).toBeOnTheScreen();
});

test("«Turn off» closes the page and leaves the row", async () => {
  saveCycleSettings({ ...NO_CYCLE_SETTINGS, on: true, understood: true });
  await render(<CycleSetting enabled />);
  await fireEvent.press(screen.getByRole("button", { name: "My cycle" }));
  await fireEvent.press(screen.getByRole("button", { name: "Turn off «My cycle»" }));
  expect(screen.queryByTestId("cycle-page")).toBeNull();
  expect(appCycleSettings().on).toBe(false);
  expect(screen.getByRole("button", { name: "My cycle" })).toBeOnTheScreen();
});

test("with nobody signed in there is no row, and it goes when the account leaves", async () => {
  await render(<CycleSetting enabled />);
  expect(screen.getByRole("button", { name: "My cycle" })).toBeOnTheScreen();
  await act(async () => setCurrentOwner(null));
  expect(screen.queryByText("My cycle")).toBeNull();
  expect(screen.toJSON()).toBeNull();
});
