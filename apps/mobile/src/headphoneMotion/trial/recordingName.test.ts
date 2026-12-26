import { newestFirst, readName, recordingName } from "./recordingName";

// The names of the trial's recordings (TASK-627).

test("the sport, the place and the start, in the name", () => {
  expect(recordingName("ski", "boot", new Date(2026, 11, 26, 10, 15, 0))).toBe(
    "airpods-ski-boot-20261226-101500.csv",
  );
  expect(recordingName("bike", "shoe", new Date(2027, 0, 3, 9, 5, 7))).toBe(
    "airpods-bike-shoe-20270103-090507.csv",
  );
});

test("a name read back, and a file that is not a recording", () => {
  expect(readName("airpods-ski-boot-20261226-101500.csv")).toEqual({
    sport: "ski",
    place: "boot",
    started: "26/12 10:15",
  });
  expect(readName("notes.txt")).toBeNull();
  expect(readName("airpods-boot-20261221-101500.csv")).toBeNull();
});

test("newest first, whatever the sport", () => {
  expect(
    newestFirst([
      "airpods-ski-boot-20261226-101500.csv",
      "airpods-bike-shoe-20261227-080000.csv",
      "airpods-run-ear-20261226-180000.csv",
    ]),
  ).toEqual([
    "airpods-bike-shoe-20261227-080000.csv",
    "airpods-run-ear-20261226-180000.csv",
    "airpods-ski-boot-20261226-101500.csv",
  ]);
});
