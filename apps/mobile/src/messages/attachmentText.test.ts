import { duration } from "./attachmentText";

// A video's length (TASK-576): written as every other clock of the app,
// rounded to the second and in minutes past an hour.

test("a video's length is rounded to the second, never «0:60»", () => {
  expect(duration(24_000)).toBe("0:24");
  expect(duration(59_600)).toBe("1:00");
  expect(duration(3_725_000)).toBe("62:05");
});

test("a length the phone could not read is «0:00»", () => {
  expect(duration(-1)).toBe("0:00");
  expect(duration(Number.NaN)).toBe("0:00");
});
