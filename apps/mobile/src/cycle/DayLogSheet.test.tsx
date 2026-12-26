import { fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import {
  type CycleLog,
  cycleDayOf,
  NO_CYCLE_LOG,
  NOTE_MAX,
  withFlow,
  withNote,
  withPeriodEnd,
  withPeriodStart,
} from "./cycleLog";
import { forgetCycleSettings } from "./cycleSettings";
import { appCycleLog, forgetCycleLog, loadCycleLog, saveCycleLog } from "./cycleStore";
import { DayLogSheet } from "./DayLogSheet";

// The sheet of a day of «My cycle» (TASK-673 part A2, the user's choice 4):
// start and end, flow, symptoms, a note — kept on «Save», on this phone.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk.testing"));

const disk =
  jest.requireMock<typeof import("./memoryDisk.testing")>("expo-file-system");

const TODAY = "2026-03-12";
const SHOWN = { understood: true, fertileDays: false };
const onClose = jest.fn();

function starts(...days: string[]): CycleLog {
  return days.reduce((log, day) => withPeriodStart(log, day), NO_CYCLE_LOG);
}

async function open(day: string, log: CycleLog = NO_CYCLE_LOG) {
  saveCycleLog(log);
  await render(
    <DayLogSheet visible day={day} today={TODAY} shown={SHOWN} onClose={onClose} />,
  );
}

beforeEach(() => {
  disk.resetDisk();
  setCurrentOwner(11);
  forgetCycleLog();
  forgetCycleSettings();
  onClose.mockClear();
});

afterAll(() => {
  setCurrentOwner(null);
});

test("an empty day: every choice off, «Period ended» not offered, nothing to delete", async () => {
  await open(TODAY);
  expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  expect(screen.getByRole("checkbox", { name: "Period started" })).not.toBeChecked();
  expect(screen.queryByRole("checkbox", { name: "Period ended" })).toBeNull();
  for (const flow of ["Light", "Medium", "Heavy"]) {
    expect(screen.getByRole("radio", { name: flow })).not.toBeChecked();
  }
  for (const symptom of [
    "Cramps",
    "Headache",
    "Tired",
    "Bloating",
    "Back pain",
    "Sore breasts",
    "Low mood",
    "Poor sleep",
  ]) {
    expect(screen.getByRole("checkbox", { name: symptom })).not.toBeChecked();
  }
  expect(screen.getByPlaceholderText("Add a note")).toBeOnTheScreen();
  expect(screen.getByLabelText("Note").props.maxLength).toBe(NOTE_MAX);
  expect(screen.queryByText("Delete")).toBeNull();
  // No phase before the first period.
  expect(screen.queryByTestId("day-log-phase")).toBeNull();
});

test("«Save» keeps the whole day on the phone and closes", async () => {
  await open("2026-03-10");
  expect(screen.getByRole("header", { name: "10 Mar 2026" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("checkbox", { name: "Period started" }));
  await fireEvent.press(screen.getByRole("radio", { name: "Medium" }));
  await fireEvent.press(screen.getByRole("checkbox", { name: "Headache" }));
  await fireEvent.press(screen.getByRole("checkbox", { name: "Cramps" }));
  await fireEvent.changeText(screen.getByLabelText("Note"), "  Slept badly  ");
  expect(screen.getByRole("radio", { name: "Medium" })).toBeChecked();
  // Nothing is kept until «Save».
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  await fireEvent.press(screen.getByText("Save"));
  expect(onClose).toHaveBeenCalledTimes(1);
  // On the phone itself, not only in what the app remembers.
  expect(cycleDayOf(loadCycleLog(), "2026-03-10")).toEqual({
    day: "2026-03-10",
    start: true,
    end: false,
    flow: "medium",
    symptoms: ["cramps", "headache"],
    note: "Slept badly",
  });
});

test("«Cancel» leaves the day as it was", async () => {
  const log = withFlow(starts("2026-03-10"), "2026-03-10", "light");
  await open("2026-03-10", log);
  expect(screen.getByRole("checkbox", { name: "Period started" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "Light" })).toBeChecked();
  await fireEvent.press(screen.getByRole("radio", { name: "Heavy" }));
  await fireEvent.press(screen.getByRole("checkbox", { name: "Period started" }));
  await fireEvent.press(screen.getByText("Cancel"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(appCycleLog()).toEqual(log);
});

test("a level touched again goes: the flow is hers to leave out", async () => {
  await open("2026-03-10", withFlow(NO_CYCLE_LOG, "2026-03-10", "heavy"));
  await fireEvent.press(screen.getByRole("radio", { name: "Heavy" }));
  expect(screen.getByRole("radio", { name: "Heavy" })).not.toBeChecked();
  await fireEvent.press(screen.getByText("Save"));
  // A day with nothing written leaves the log.
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
});

test("«Delete» empties the day, and only that day", async () => {
  const log = withNote(
    withFlow(starts("2026-03-10"), "2026-03-11", "medium"),
    "2026-03-11",
    "a note",
  );
  await open("2026-03-11", log);
  await fireEvent.press(screen.getByText("Delete"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(appCycleLog()).toEqual(starts("2026-03-10"));
});

test("«Period ended» is offered with a period open, and on the day it starts", async () => {
  await open("2026-03-12", starts("2026-03-10"));
  await fireEvent.press(screen.getByRole("checkbox", { name: "Period ended" }));
  await fireEvent.press(screen.getByText("Save"));
  expect(appCycleLog()).toEqual(withPeriodEnd(starts("2026-03-10"), "2026-03-12"));
});

test("a period of one day: started and ended on the same sheet", async () => {
  await open("2026-03-10");
  expect(screen.queryByRole("checkbox", { name: "Period ended" })).toBeNull();
  await fireEvent.press(screen.getByRole("checkbox", { name: "Period started" }));
  await fireEvent.press(screen.getByRole("checkbox", { name: "Period ended" }));
  await fireEvent.press(screen.getByText("Save"));
  expect(cycleDayOf(appCycleLog(), "2026-03-10")).toMatchObject({
    start: true,
    end: true,
  });
});

test("a period already ended offers no second end", async () => {
  await open("2026-03-12", withPeriodEnd(starts("2026-03-08"), "2026-03-11"));
  expect(screen.queryByRole("checkbox", { name: "Period ended" })).toBeNull();
});

test("the day's phase: «Period» as she marked it, the others said to be estimates", async () => {
  const regular = starts("2026-01-13", "2026-02-10", "2026-03-10");
  await open("2026-03-10", regular);
  expect(screen.getByTestId("day-log-phase")).toHaveTextContent("Period");
  await screen.unmount();
  await open("2026-02-24", regular);
  expect(screen.getByTestId("day-log-phase")).toHaveTextContent(
    "Ovulation · Estimated",
  );
  await screen.unmount();
  await open("2026-03-02", regular);
  expect(screen.getByTestId("day-log-phase")).toHaveTextContent(
    "Luteal phase · Estimated",
  );
});

test("few data: a day past the period has no phase, estimated or not", async () => {
  await open("2026-03-12", starts("2026-03-10"));
  expect(screen.queryByTestId("day-log-phase")).toBeNull();
});

test("a phone that refuses: the sheet says so and stays open", async () => {
  await open("2026-03-10", starts("2026-02-10"));
  for (const uri of [...disk.files.keys()]) {
    disk.failingWrites.add(uri);
  }
  await fireEvent.press(screen.getByRole("checkbox", { name: "Period started" }));
  await fireEvent.press(screen.getByText("Save"));
  expect(
    screen.getByText("This could not be kept on the phone. Try again."),
  ).toBeOnTheScreen();
  expect(onClose).not.toHaveBeenCalled();
  // What the phone holds is the log of before.
  expect(loadCycleLog()).toEqual(starts("2026-02-10"));
});
