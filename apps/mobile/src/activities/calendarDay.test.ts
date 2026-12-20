import { saveLanguageChoice } from "../i18n/language";
import { calendarDayLabel } from "./calendarDay";

afterEach(() => saveLanguageChoice("phone"));

test("a calendar's day reads as one text of the app's language", () => {
  saveLanguageChoice("en");
  expect(calendarDayLabel(3, "2026-11")).toBe("3 Nov 2026");
  saveLanguageChoice("de");
  expect(calendarDayLabel(3, "2026-11")).toBe("3. Nov 2026");
  saveLanguageChoice("it");
  expect(calendarDayLabel(28, "2026-02")).toBe("28 feb 2026");
});
