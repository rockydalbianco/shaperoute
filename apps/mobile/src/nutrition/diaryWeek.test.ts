import { daysOfChoice, firstChoice, mondayOfChoice } from "./diaryWeek";

// 2026-12-21 is a Monday, 2026-12-23 a Wednesday, 2026-12-27 a Sunday.

test("the sheet opens on last week on Monday, on this week the other days", () => {
  expect(firstChoice("2026-12-21")).toBe("last");
  expect(firstChoice("2026-12-23")).toBe("this");
  expect(firstChoice("2026-12-27")).toBe("this");
});

test("this week runs from Monday to today", () => {
  expect(daysOfChoice("this", "2026-12-23")).toEqual([
    "2026-12-21",
    "2026-12-22",
    "2026-12-23",
  ]);
  expect(daysOfChoice("this", "2026-12-21")).toEqual(["2026-12-21"]);
  expect(daysOfChoice("this", "2026-12-27")).toHaveLength(7);
});

test("last week is the whole week before, Monday to Sunday", () => {
  expect(daysOfChoice("last", "2026-12-23")).toEqual([
    "2026-12-14",
    "2026-12-15",
    "2026-12-16",
    "2026-12-17",
    "2026-12-18",
    "2026-12-19",
    "2026-12-20",
  ]);
  expect(daysOfChoice("last", "2026-12-21")[6]).toBe("2026-12-20");
});

test("last week crosses a month and a year", () => {
  expect(daysOfChoice("last", "2027-01-06")).toEqual([
    "2026-12-28",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
  ]);
});

test("the Monday of the week chosen names the file", () => {
  expect(mondayOfChoice("this", "2026-12-23")).toBe("2026-12-21");
  expect(mondayOfChoice("last", "2026-12-23")).toBe("2026-12-14");
  expect(mondayOfChoice("last", "2026-12-21")).toBe("2026-12-14");
});
