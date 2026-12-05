import { clockText, minutesText } from "./duration";

test("a clock writes minutes and seconds, and hours once there are some", () => {
  expect(clockText(0)).toBe("0:00");
  expect(clockText(7)).toBe("0:07");
  expect(clockText(754)).toBe("12:34");
  expect(clockText(3723)).toBe("1:02:03");
  expect(clockText(36_000)).toBe("10:00:00");
});

test("without hours the minutes go on", () => {
  expect(clockText(3723, { hours: false })).toBe("62:03");
  expect(clockText(4500, { hours: false })).toBe("75:00");
});

test("each rounding turns a fraction of a second into a whole one", () => {
  expect(clockText(7.5)).toBe("0:08");
  expect(clockText(7.5, { rounding: "floor" })).toBe("0:07");
  expect(clockText(7.2, { rounding: "ceil" })).toBe("0:08");
});

test("a second rounded up carries into the minute: never 0:60", () => {
  expect(clockText(59.6)).toBe("1:00");
  expect(clockText(3599.6)).toBe("1:00:00");
  expect(clockText(3599.6, { hours: false })).toBe("60:00");
});

test("nothing below zero, and nothing that is not a number", () => {
  expect(clockText(-5)).toBe("0:00");
  expect(clockText(Number.NaN)).toBe("0:00");
  expect(clockText(Number.POSITIVE_INFINITY)).toBe("0:00");
});

test("to the minute, never «0 min»: 25 s are «1 min» on every screen", () => {
  expect(minutesText(0)).toBe("1 min");
  expect(minutesText(25)).toBe("1 min");
  expect(minutesText(32 * 60 + 20)).toBe("32 min");
  expect(minutesText(65 * 60)).toBe("1 h 05 min");
  expect(minutesText(Number.NaN)).toBe("1 min");
});
