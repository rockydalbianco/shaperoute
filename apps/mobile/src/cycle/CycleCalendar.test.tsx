import { fireEvent, render, screen, within } from "@testing-library/react-native";

import { CycleCalendar } from "./CycleCalendar";
import {
  type CycleLog,
  NO_CYCLE_LOG,
  withPeriodEnd,
  withPeriodStart,
} from "./cycleLog";
import { cycleEstimates, type Shown } from "./estimates";

// The calendar of «My cycle» (TASK-673 part A2): what she marked, and the
// estimates only where there are any, each said to be one.

const TODAY = "2026-03-12";
const SHOWN: Shown = { understood: true, fertileDays: false };
/** The signs are drawn, not read: a day's own label says what it is. */
const hidden = { includeHiddenElements: true };

const onDay = jest.fn();

function starts(...days: string[]): CycleLog {
  return days.reduce((log, day) => withPeriodStart(log, day), NO_CYCLE_LOG);
}

async function show(log: CycleLog, shown: Shown = SHOWN, today = TODAY) {
  await render(
    <CycleCalendar
      log={log}
      estimates={cycleEstimates(log, today, shown)}
      today={today}
      chosen={null}
      onDay={onDay}
    />,
  );
}

afterEach(() => {
  onDay.mockClear();
});

test("the month of today, with the days of the period she marked", async () => {
  await show(withPeriodEnd(starts("2026-03-10"), "2026-03-11"));
  expect(screen.getByRole("header", { name: "Mar 2026" })).toBeOnTheScreen();
  expect(screen.getByText("Mon")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "10 Mar 2026, Period" })).toBeOnTheScreen();
  expect(screen.getByTestId("cycle-period-2026-03-10", hidden)).toBeTruthy();
  expect(screen.getByTestId("cycle-period-2026-03-11", hidden)).toBeTruthy();
  // Today says it is today; a day with nothing says only its date.
  expect(screen.getByRole("button", { name: "12 Mar 2026, Today" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "9 Mar 2026" })).toBeOnTheScreen();
  expect(screen.queryByTestId("cycle-period-2026-03-12", hidden)).toBeNull();
});

test("a day up to today opens its sheet; the days to come only show", async () => {
  await show(starts("2026-03-10"));
  await fireEvent.press(screen.getByTestId("cycle-day-2026-03-10"));
  expect(onDay).toHaveBeenCalledWith("2026-03-10");
  await fireEvent.press(screen.getByTestId("cycle-day-2026-03-12"));
  expect(onDay).toHaveBeenLastCalledWith("2026-03-12");
  onDay.mockClear();
  // Tomorrow is not a button.
  expect(screen.queryByRole("button", { name: "13 Mar 2026" })).toBeNull();
  await fireEvent.press(screen.getByTestId("cycle-day-2026-03-13"));
  expect(onDay).not.toHaveBeenCalled();
});

test("few data: the next period 28 days on, said to be an estimate, and nothing else", async () => {
  await show(starts("2026-03-10"));
  await fireEvent.press(screen.getByTestId("cycle-month-after"));
  expect(screen.getByRole("header", { name: "Apr 2026" })).toBeOnTheScreen();
  expect(screen.getByLabelText("7 Apr 2026, Next period, Estimated")).toBeOnTheScreen();
  expect(screen.getByTestId("cycle-nextPeriod-2026-04-07", hidden)).toBeTruthy();
  // One day only, and no ovulation or fertile day anywhere.
  expect(screen.queryByTestId("cycle-nextPeriod-2026-04-06", hidden)).toBeNull();
  expect(screen.queryByTestId("cycle-nextPeriod-2026-04-08", hidden)).toBeNull();
  expect(screen.queryByLabelText(/ovulation/i)).toBeNull();
  expect(screen.queryByLabelText(/fertile/i)).toBeNull();
  const key = within(screen.getByTestId("cycle-key"));
  expect(key.getByText("Period")).toBeOnTheScreen();
  expect(key.getByText("Next period · Estimated")).toBeOnTheScreen();
  expect(key.queryByText("Estimated ovulation")).toBeNull();
  expect(key.queryByText("Estimated fertile days")).toBeNull();
});

test("two full cycles: the estimated ovulation has its day and its line in the key", async () => {
  await show(starts("2026-01-13", "2026-02-10", "2026-03-10"));
  expect(screen.getByLabelText("24 Mar 2026, Estimated ovulation")).toBeOnTheScreen();
  expect(screen.getByTestId("cycle-ovulation-2026-03-24", hidden)).toBeTruthy();
  const key = within(screen.getByTestId("cycle-key"));
  expect(key.getByText("Estimated ovulation")).toBeOnTheScreen();
  // The band of the fertile days has its own switch, off.
  expect(key.queryByText("Estimated fertile days")).toBeNull();
  expect(screen.queryByLabelText(/fertile/i)).toBeNull();
});

test("the fertile days show only where their switch is on, and the ovulation keeps its sign", async () => {
  await show(starts("2026-01-13", "2026-02-10", "2026-03-10"), {
    understood: true,
    fertileDays: true,
  });
  expect(
    screen.getByLabelText("19 Mar 2026, Estimated fertile days"),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("cycle-fertile-2026-03-19", hidden)).toBeTruthy();
  expect(
    screen.getByLabelText("24 Mar 2026, Estimated ovulation, Estimated fertile days"),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("cycle-ovulation-2026-03-24", hidden)).toBeTruthy();
  expect(screen.queryByTestId("cycle-fertile-2026-03-24", hidden)).toBeNull();
  expect(
    within(screen.getByTestId("cycle-key")).getByText("Estimated fertile days"),
  ).toBeOnTheScreen();
});

test.each<[string, CycleLog, string]>([
  [
    "cycles too different",
    starts("2026-01-01", "2026-01-25", "2026-03-01"),
    "2026-03-05",
  ],
  ["months with no period logged", starts("2026-01-01"), TODAY],
  ["nothing logged", NO_CYCLE_LOG, TODAY],
])("%s: no day wears an estimate, and the key names none", async (_, log, today) => {
  await show(log, { understood: true, fertileDays: true }, today);
  for (let month = 0; month < 3; month += 1) {
    expect(screen.queryByLabelText(/Estimated/)).toBeNull();
    expect(screen.queryByLabelText(/Next period/)).toBeNull();
    if (month < 2) {
      await fireEvent.press(screen.getByTestId("cycle-month-after"));
    }
  }
  const key = within(screen.getByTestId("cycle-key"));
  expect(key.getByText("Period")).toBeOnTheScreen();
  expect(key.queryByText(/Estimated/)).toBeNull();
});

test("the months go back, and forward as far as an estimate can be", async () => {
  await show(starts("2026-03-10"));
  await fireEvent.press(screen.getByRole("button", { name: "Feb 2026" }));
  expect(screen.getByRole("header", { name: "Feb 2026" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Jan 2026" }));
  expect(screen.getByRole("header", { name: "Jan 2026" })).toBeOnTheScreen();
  // Forward: two months after this one, then no further.
  for (const month of ["Feb 2026", "Mar 2026", "Apr 2026", "May 2026"]) {
    await fireEvent.press(screen.getByTestId("cycle-month-after"));
    expect(screen.getByRole("header", { name: month })).toBeOnTheScreen();
  }
  expect(screen.getByTestId("cycle-month-after", hidden)).toBeDisabled();
  await fireEvent.press(screen.getByTestId("cycle-month-after", hidden));
  expect(screen.getByRole("header", { name: "May 2026" })).toBeOnTheScreen();
});
