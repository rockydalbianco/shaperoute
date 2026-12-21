import { saveLanguageChoice } from "../i18n/language";
import { hourOfDay, timeOfDay } from "./timeOfDay";

const at = (hours: number, minutes: number): number =>
  new Date(2026, 11, 5, hours, minutes).getTime();

test("English reads a 12-hour clock", () => {
  expect(timeOfDay(at(14, 5), "en")).toBe("2:05 PM");
  expect(timeOfDay(at(9, 7), "en")).toBe("9:07 AM");
  expect(timeOfDay(at(0, 30), "en")).toBe("12:30 AM");
  expect(timeOfDay(at(12, 0), "en")).toBe("12:00 PM");
});

test("the other languages read a 24-hour clock", () => {
  for (const language of ["it", "de", "fr", "es"] as const) {
    expect(timeOfDay(at(14, 5), language)).toBe("14:05");
    expect(timeOfDay(at(9, 7), language)).toBe("09:07");
    expect(timeOfDay(at(0, 30), language)).toBe("00:30");
  }
});

test("the hour alone follows the same clock", () => {
  expect(hourOfDay(at(14, 5), "en")).toBe("2 PM");
  expect(hourOfDay(at(0, 5), "en")).toBe("12 AM");
  expect(hourOfDay(at(9, 5), "it")).toBe("09");
  expect(hourOfDay(at(21, 5), "de")).toBe("21");
});

test("without a language, the app's", () => {
  saveLanguageChoice("it");
  expect(timeOfDay(at(14, 5))).toBe("14:05");
  saveLanguageChoice("en");
  expect(timeOfDay(at(14, 5))).toBe("2:05 PM");
});

test("a time that is none writes nothing", () => {
  expect(timeOfDay(Number.NaN, "en")).toBe("");
  expect(hourOfDay(Number.NaN, "it")).toBe("");
});
