import { fireEvent, render, screen, within } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import {
  type CycleLog,
  cycleDayOf,
  NO_CYCLE_LOG,
  withFlow,
  withNote,
  withPeriodStart,
  withSymptom,
} from "./cycleLog";
import { CyclePage } from "./CyclePage";
import {
  appCycleSettings,
  forgetCycleSettings,
  loadCycleSettings,
  NO_CYCLE_SETTINGS,
  saveCycleSettings,
} from "./cycleSettings";
import { appCycleLog, forgetCycleLog, loadCycleLog, saveCycleLog } from "./cycleStore";

// The page of «My cycle» (TASK-673 part A2, ADR-0491): «Before you start»
// while the section is off; on, today, the estimates — or why there is none
// — the calendar and the ways out. All of it from this phone alone.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk.testing"));

const disk =
  jest.requireMock<typeof import("./memoryDisk.testing")>("expo-file-system");

const TODAY = "2026-03-12";
const ON = { ...NO_CYCLE_SETTINGS, on: true, understood: true };
const REGULAR = ["2026-01-13", "2026-02-10", "2026-03-10"];
const FIXED =
  "Estimates from your dates. MuW measures nothing: do not use them to avoid or to plan a pregnancy.";
const DOCTOR =
  "General information, not medical advice. If your period is very painful, very irregular or stops, talk to your doctor.";
/** A day of the calendar as the page writes one: «7 Apr». */
const A_DATE = /\d/;

const onClose = jest.fn();

function starts(...days: string[]): CycleLog {
  return days.reduce((log, day) => withPeriodStart(log, day), NO_CYCLE_LOG);
}

/** The page of a section already on, with `log` kept. */
async function open(log: CycleLog = NO_CYCLE_LOG, fertileDays?: boolean) {
  saveCycleSettings(ON);
  saveCycleLog(log);
  await render(
    <CyclePage visible onClose={onClose} today={TODAY} fertileDays={fertileDays} />,
  );
}

function estimates() {
  return within(screen.getByTestId("cycle-estimates"));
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

test("off: «Before you start», and leaving it writes nothing", async () => {
  await render(<CyclePage visible onClose={onClose} today={TODAY} />);
  expect(screen.getByRole("header", { name: "My cycle" })).toBeOnTheScreen();
  expect(
    screen.getByText("Log your period and see it next to your training."),
  ).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Before you start" })).toBeOnTheScreen();
  expect(
    screen.getByText(
      "MuW works out its estimates from the dates you log. It measures nothing, so they can be several days off. Do not use them to avoid or to plan a pregnancy.",
    ),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(
      "Your cycle data stays on this phone: MuW never sends it to its servers and it is not in your phone's backup. Change phone or delete the app and it is gone.",
    ),
  ).toBeOnTheScreen();
  // Nothing of the section yet: no day to mark, no estimate, no calendar.
  expect(screen.queryByTestId("cycle-today")).toBeNull();
  expect(screen.queryByTestId("cycle-estimates")).toBeNull();
  expect(screen.queryByTestId("cycle-calendar")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
  expect(disk.files.size).toBe(0);
});

test("«I understand» turns the section on, and the phone keeps it", async () => {
  await render(<CyclePage visible onClose={onClose} today={TODAY} />);
  await fireEvent.press(screen.getByRole("button", { name: "I understand" }));
  expect(screen.queryByTestId("cycle-first-time")).toBeNull();
  expect(screen.getByTestId("cycle-today")).toBeOnTheScreen();
  // On the phone itself, not only in what the app remembers.
  expect(loadCycleSettings()).toEqual(ON);
  // Before the first period: what to do, and no date.
  expect(
    estimates().getByText("Log the first day of your period to start."),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("cycle-next")).toBeNull();
  expect(estimates().queryByText("Estimated")).toBeNull();
  expect(screen.getByText(FIXED)).toBeOnTheScreen();
  expect(screen.getByText(DOCTOR)).toBeOnTheScreen();
});

test("a section turned off and opened again asks «I understand» again", async () => {
  saveCycleSettings({ ...ON, on: false });
  await render(<CyclePage visible onClose={onClose} today={TODAY} />);
  expect(screen.getByTestId("cycle-first-time")).toBeOnTheScreen();
  expect(screen.queryByTestId("cycle-today")).toBeNull();
});

test("few data: 28 days counted and said, no ovulation, no phase", async () => {
  await open(starts("2026-03-10"));
  expect(screen.getByTestId("cycle-next")).toHaveTextContent("Around 7 Apr");
  expect(estimates().getByText("Estimated")).toBeOnTheScreen();
  expect(
    estimates().getByText("MuW counts 28 days until you have logged two full cycles."),
  ).toBeOnTheScreen();
  expect(
    estimates().getByText(
      "Estimated ovulation and fertile days appear once you have logged two full cycles.",
    ),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("cycle-ovulation")).toBeNull();
  expect(screen.queryByTestId("cycle-fertile")).toBeNull();
  // The day after a start with no end and no flow has no phase to name.
  expect(screen.queryByTestId("cycle-today-phase")).toBeNull();
  expect(screen.getByText(FIXED)).toBeOnTheScreen();
});

test("two full cycles: the next period and the ovulation, each an estimate", async () => {
  await open(starts(...REGULAR));
  expect(screen.getByTestId("cycle-next")).toHaveTextContent("Around 7 Apr");
  expect(estimates().getByText("Estimated")).toBeOnTheScreen();
  expect(estimates().getByText("Estimated ovulation")).toBeOnTheScreen();
  expect(screen.getByTestId("cycle-ovulation")).toHaveTextContent("Around 24 Mar");
  // The fertile days have a switch of their own, off: nowhere on the page.
  expect(screen.queryByTestId("cycle-fertile")).toBeNull();
  expect(screen.queryByText("Estimated fertile days")).toBeNull();
  expect(screen.queryByLabelText(/fertile/i)).toBeNull();
  expect(screen.queryByText(/28 days/)).toBeNull();
  expect(screen.getByText(FIXED)).toBeOnTheScreen();
});

test("the fertile days only where their switch is on", async () => {
  await open(starts(...REGULAR), true);
  expect(estimates().getByText("Estimated fertile days")).toBeOnTheScreen();
  expect(screen.getByTestId("cycle-fertile")).toHaveTextContent(
    "Between 19 Mar and 24 Mar",
  );
  expect(screen.getByText(FIXED)).toBeOnTheScreen();
});

test("cycles too different: «Not enough data yet», why, and no date made up", async () => {
  saveCycleSettings(ON);
  saveCycleLog(starts("2026-01-01", "2026-01-25", "2026-03-01"));
  await render(<CyclePage visible onClose={onClose} today="2026-03-05" />);
  expect(screen.getByTestId("cycle-next")).toHaveTextContent("Not enough data yet");
  expect(
    estimates().getByText(
      "Your recent cycles are too different in length for MuW to estimate a date.",
    ),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("cycle-estimates")).not.toHaveTextContent(A_DATE);
  expect(estimates().queryByText("Estimated")).toBeNull();
  expect(screen.queryByTestId("cycle-ovulation")).toBeNull();
  expect(screen.queryByLabelText(/Estimated|Next period/)).toBeNull();
  expect(screen.getByText(FIXED)).toBeOnTheScreen();
});

test("months with no period logged: «Not enough data yet», what to do, and no date made up", async () => {
  await open(starts("2025-11-20", "2025-12-18", "2026-01-01"));
  expect(screen.getByTestId("cycle-next")).toHaveTextContent("Not enough data yet");
  expect(
    estimates().getByText("Log your latest period to see the estimates again."),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("cycle-estimates")).not.toHaveTextContent(A_DATE);
  expect(estimates().queryByText("Estimated")).toBeNull();
  expect(screen.queryByTestId("cycle-ovulation")).toBeNull();
  expect(screen.queryByLabelText(/Estimated|Next period/)).toBeNull();
  // Nothing says a period is late.
  expect(screen.queryByText(/late\b/i)).toBeNull();
});

test("today: «Period started» and «Period ended», one touch each, another takes it back", async () => {
  await open();
  const today = within(screen.getByTestId("cycle-today"));
  expect(today.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  // No period open: nothing to end.
  expect(today.queryByRole("checkbox", { name: "Period ended" })).toBeNull();
  await fireEvent.press(today.getByRole("checkbox", { name: "Period started" }));
  expect(today.getByRole("checkbox", { name: "Period started" })).toBeChecked();
  expect(cycleDayOf(loadCycleLog(), TODAY).start).toBe(true);
  // What she marked is her period, not an estimate.
  expect(screen.getByTestId("cycle-today-phase")).toHaveTextContent("Period");
  expect(screen.getByTestId("cycle-today-phase")).not.toHaveTextContent(/Estimated/);
  expect(screen.getByTestId("cycle-next")).toHaveTextContent("Around 9 Apr");
  await fireEvent.press(today.getByRole("checkbox", { name: "Period ended" }));
  expect(cycleDayOf(appCycleLog(), TODAY)).toMatchObject({ start: true, end: true });
  await fireEvent.press(today.getByRole("checkbox", { name: "Period ended" }));
  await fireEvent.press(today.getByRole("checkbox", { name: "Period started" }));
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  expect(screen.queryByTestId("cycle-next")).toBeNull();
});

test("«Edit» opens today's sheet, and what is saved shows on the page", async () => {
  await open(starts(...REGULAR));
  expect(screen.queryByTestId("cycle-today-line")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Edit, Today" }));
  const sheet = within(screen.getByTestId("day-log-sheet"));
  expect(sheet.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  await fireEvent.press(sheet.getByRole("radio", { name: "Medium" }));
  await fireEvent.press(sheet.getByRole("checkbox", { name: "Cramps" }));
  await fireEvent.changeText(sheet.getByLabelText("Note"), "Easy run");
  await fireEvent.press(sheet.getByText("Save"));
  expect(screen.getByTestId("cycle-today-line")).toHaveTextContent("Medium · Cramps");
  expect(cycleDayOf(loadCycleLog(), TODAY).note).toBe("Easy run");
  // A day with a flow is a day of her period.
  expect(
    screen.getByRole("button", { name: "12 Mar 2026, Today, Period" }),
  ).toBeOnTheScreen();
});

test("a day of the calendar opens its own sheet", async () => {
  await open(starts(...REGULAR));
  await fireEvent.press(screen.getByRole("button", { name: "10 Mar 2026, Period" }));
  const sheet = within(screen.getByTestId("day-log-sheet"));
  expect(sheet.getByRole("header", { name: "10 Mar 2026" })).toBeOnTheScreen();
  expect(sheet.getByRole("checkbox", { name: "Period started" })).toBeChecked();
  await fireEvent.press(sheet.getByText("Cancel"));
  expect(screen.queryByRole("header", { name: "10 Mar 2026" })).toBeNull();
});

test("«Turn off» keeps every day on the phone and closes the page", async () => {
  const log = withNote(
    withSymptom(withFlow(starts(...REGULAR), TODAY, "light"), TODAY, "tired", true),
    TODAY,
    "a note",
  );
  await open(log);
  expect(
    screen.getByText(
      "It disappears from «Today» and from your workouts. Your data stays on this phone until you delete it.",
    ),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Turn off «My cycle»" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  // Off, and nothing else touched: «I understand» stays pressed.
  expect(loadCycleSettings()).toEqual({ ...ON, on: false });
  expect(loadCycleLog()).toEqual(log);
  expect(disk.files.size).toBe(4);
});

test("«Delete all my cycle data» asks first, and «Cancel» deletes nothing", async () => {
  const log = starts(...REGULAR);
  await open(log);
  await fireEvent.press(
    screen.getByRole("button", { name: "Delete all my cycle data" }),
  );
  expect(
    screen.getByText(
      "Delete all your cycle data? Days, symptoms and notes are removed from this phone. It cannot be undone.",
    ),
  ).toBeOnTheScreen();
  expect(disk.files.size).toBe(4);
  await fireEvent.press(
    within(screen.getByTestId("cycle-delete-question")).getByText("Cancel"),
  );
  expect(screen.queryByTestId("cycle-delete-question")).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  expect(loadCycleLog()).toEqual(log);
  expect(disk.files.size).toBe(4);
});

test("«Delete» takes every file off the phone, and the section is off again", async () => {
  await open(withNote(starts(...REGULAR), TODAY, "a note"));
  expect(disk.files.size).toBe(4);
  await fireEvent.press(
    screen.getByRole("button", { name: "Delete all my cycle data" }),
  );
  await fireEvent.press(screen.getByTestId("cycle-delete-yes"));
  expect(disk.files.size).toBe(0);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(appCycleLog()).toEqual(NO_CYCLE_LOG);
  expect(appCycleSettings()).toEqual(NO_CYCLE_SETTINGS);
});

test("a phone that will not delete: the page says so, and nothing looks deleted", async () => {
  const log = starts(...REGULAR);
  await open(log);
  for (const uri of [...disk.files.keys()]) {
    disk.failingDeletes.add(uri);
  }
  await fireEvent.press(
    screen.getByRole("button", { name: "Delete all my cycle data" }),
  );
  await fireEvent.press(screen.getByTestId("cycle-delete-yes"));
  expect(screen.getByTestId("cycle-refused")).toHaveTextContent(
    "Your cycle data could not be deleted from this phone. Try again.",
  );
  expect(onClose).not.toHaveBeenCalled();
  expect(disk.files.size).toBe(4);
  // Her days are still on the page.
  expect(screen.getByTestId("cycle-next")).toHaveTextContent("Around 7 Apr");
  expect(appCycleLog()).toEqual(log);
});

test("a phone that will not write: the page says the day was not kept", async () => {
  await open(starts("2026-02-10"));
  for (const uri of [...disk.files.keys()]) {
    disk.failingWrites.add(uri);
  }
  await fireEvent.press(screen.getByRole("checkbox", { name: "Period started" }));
  expect(screen.getByTestId("cycle-refused")).toHaveTextContent(
    "This could not be kept on the phone. Try again.",
  );
  // What the phone holds is the log of before.
  expect(loadCycleLog()).toEqual(starts("2026-02-10"));
});

test("nothing of the page goes to the network or to a log", async () => {
  const fetched = jest.fn();
  const before = globalThis.fetch;
  globalThis.fetch = fetched as unknown as typeof fetch;
  const spies = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
    jest.spyOn(console, level).mockImplementation(() => undefined),
  );
  try {
    // The whole way: on, a day marked and written, a refusal, deleted.
    await render(<CyclePage visible onClose={onClose} today={TODAY} />);
    await fireEvent.press(screen.getByRole("button", { name: "I understand" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Period started" }));
    await fireEvent.press(screen.getByRole("button", { name: "Edit, Today" }));
    const sheet = within(screen.getByTestId("day-log-sheet"));
    await fireEvent.press(sheet.getByRole("radio", { name: "Heavy" }));
    await fireEvent.changeText(sheet.getByLabelText("Note"), "A note");
    await fireEvent.press(sheet.getByText("Save"));
    await fireEvent.press(screen.getByTestId("cycle-month-after"));
    for (const uri of [...disk.files.keys()]) {
      disk.failingDeletes.add(uri);
    }
    await fireEvent.press(
      screen.getByRole("button", { name: "Delete all my cycle data" }),
    );
    await fireEvent.press(screen.getByTestId("cycle-delete-yes"));
    expect(screen.getByTestId("cycle-refused")).toBeOnTheScreen();
    disk.failingDeletes.clear();
    await fireEvent.press(
      screen.getByRole("button", { name: "Delete all my cycle data" }),
    );
    await fireEvent.press(screen.getByTestId("cycle-delete-yes"));
    expect(disk.files.size).toBe(0);
    expect(fetched).not.toHaveBeenCalled();
    // React's own note about a test's timing (a sheet still closing) is the
    // test's, not the page's: nothing else may be written.
    const said = spies
      .flatMap((spy) => spy.mock.calls)
      .filter(([first]) => !/not wrapped in act/.test(String(first)));
    expect(said).toEqual([]);
  } finally {
    globalThis.fetch = before;
    for (const spy of spies) {
      spy.mockRestore();
    }
  }
  // Many touches in one test: room for a slow machine.
}, 120_000);
