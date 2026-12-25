import { dayNumber, daysBetween, isCalendarDay, plusDays } from "./calendarDay";

// The days of «My cycle» are days of the calendar (TASK-673 part A1, the
// Coordinatore's condition 1): the phone's time zone and its changes of
// clock move none of them. Here in the zone the tests run in; in seven
// other zones, each in a Node of its own, in estimatesZones.test.ts.

test("only a day of the calendar is a day", () => {
  expect(dayNumber("1970-01-01")).toBe(0);
  expect(isCalendarDay("2026-03-10")).toBe(true);
  expect(isCalendarDay("2028-02-29")).toBe(true);
  for (const not of ["2026-02-29", "2026-02-30", "2026-13-01", "2026-3-10", ""]) {
    expect(isCalendarDay(not)).toBe(false);
  }
  // A moment is not a day, and neither is a number.
  expect(isCalendarDay("2026-03-10T08:30:00Z")).toBe(false);
  expect(isCalendarDay(1_773_100_800_000)).toBe(false);
  expect(isCalendarDay(null)).toBe(false);
});

test("days are counted on the calendar, across months, years and leap days", () => {
  expect(plusDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(plusDays("2026-03-01", -1)).toBe("2026-02-28");
  expect(plusDays("2028-02-28", 1)).toBe("2028-02-29");
  expect(plusDays("2026-02-28", 29)).toBe("2026-03-29");
  expect(daysBetween("2026-01-01", "2026-01-29")).toBe(28);
  expect(daysBetween("2026-01-29", "2026-01-01")).toBe(-28);
  expect(daysBetween("2027-12-31", "2028-03-01")).toBe(61);
  // Not a day: nothing is counted, nothing is made up.
  expect(plusDays("2026-02-30", 5)).toBe("2026-02-30");
  expect(daysBetween("2026-02-30", "2026-03-10")).toBe(0);
});

test("a change of clock is not a day more or less", () => {
  // Europe: 29 March and 25 October 2026. The United States: 8 March and
  // 1 November. Lord Howe moves by half an hour, on 5 April and 4 October.
  expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
  expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
  expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2);
  expect(daysBetween("2026-04-04", "2026-04-06")).toBe(2);
  expect(plusDays("2026-03-28", 1)).toBe("2026-03-29");
  expect(plusDays("2026-03-29", 1)).toBe("2026-03-30");
  expect(plusDays("2026-10-25", 1)).toBe("2026-10-26");
  expect(plusDays("2026-11-01", -1)).toBe("2026-10-31");
  expect(daysBetween("2026-01-01", "2026-12-31")).toBe(364);
});

test("a day some zone never had is a day all the same", () => {
  // Samoa went from 29 to 31 December 2011: there the 30th never was.
  expect(isCalendarDay("2011-12-30")).toBe(true);
  expect(daysBetween("2011-12-29", "2011-12-31")).toBe(2);
  expect(plusDays("2011-12-29", 1)).toBe("2011-12-30");
});
