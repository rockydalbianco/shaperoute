import { saveLanguageChoice } from "../i18n/language";
import { translate } from "../i18n/translate";
import { doneLine, routineLine, TIPS, TIPS_NOTE, ZONE_NAMES } from "./texts";
import { ZONES } from "./zones";

// TASK-634 part B: the texts the user approved on 2026-12-21.

afterEach(() => saveLanguageChoice("phone"));

test("every zone has its name, in Italian too", () => {
  expect(ZONES.map((zone) => translate("it", ZONE_NAMES[zone]))).toEqual([
    "Spalla",
    "Ginocchio",
    "Schiena bassa",
    "Caviglia",
    "Anca",
  ]);
});

test("six tips, and the line that sends to a doctor", () => {
  expect(TIPS).toHaveLength(6);
  expect(translate("it", TIPS_NOTE)).toBe(
    "Se hai dolore, senti un medico o un fisioterapista. MuW non dà consigli medici.",
  );
});

test("a tile says how long the routine is and when it was last done", () => {
  expect(routineLine(6, 8)).toBe("6 exercises · about 8 min");
  expect(doneLine(null)).toBe("Not done yet");
  expect(doneLine(0)).toBe("Done today");
  expect(doneLine(1)).toBe("Done yesterday");
  expect(doneLine(3)).toBe("Done 3 days ago");
  saveLanguageChoice("it");
  expect(doneLine(3)).toBe("Fatta 3 giorni fa");
});
