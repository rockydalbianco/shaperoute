import { translate } from "../i18n/translate";
import {
  type CycleLog,
  cycleDayOf,
  NO_CYCLE_LOG,
  withFlow,
  withPeriodStart,
  withSymptom,
} from "./cycleLog";
import {
  dayLine,
  dayWords,
  estimatesWords,
  FIRST_TIME,
  fullDayWords,
  monthWords,
  spanWords,
} from "./cycleTexts";
import { cycleEstimates } from "./estimates";

// «My cycle» in words (TASK-673 part A2): each estimate is said as one, and
// where there is none the page says so and makes up no date (the user's
// choice 12, the Coordinatore's condition 1).

const SHOWN = { understood: true, fertileDays: false };
const TODAY = "2026-03-12";

function starts(...days: string[]): CycleLog {
  return days.reduce((log, day) => withPeriodStart(log, day), NO_CYCLE_LOG);
}

function words(log: CycleLog, today = TODAY, shown = SHOWN) {
  return estimatesWords(cycleEstimates(log, today, shown), today);
}

/** A day of the calendar as the page writes one: «7 Apr». */
const A_DATE = /\d/;

test("days and months, with the year only when it is another one", () => {
  expect(dayWords("2026-04-07", TODAY)).toBe("7 Apr");
  expect(dayWords("2027-01-03", TODAY)).toBe("3 Jan 2027");
  expect(fullDayWords("2026-03-10")).toBe("10 Mar 2026");
  expect(monthWords("2026-03")).toBe("Mar 2026");
  expect(spanWords({ from: "2026-04-07", to: "2026-04-07" }, TODAY)).toBe(
    "Around 7 Apr",
  );
  expect(spanWords({ from: "2026-04-10", to: "2026-04-16" }, TODAY)).toBe(
    "Between 10 Apr and 16 Apr",
  );
});

test("before the first period: what to do, and no date", () => {
  expect(words(NO_CYCLE_LOG)).toEqual({
    next: null,
    estimated: false,
    notes: ["Log the first day of your period to start."],
    ovulation: null,
    fertile: null,
  });
});

test("few data: 28 days counted and said, and no ovulation yet", () => {
  expect(words(starts("2026-03-10"))).toEqual({
    next: "Around 7 Apr",
    estimated: true,
    notes: [
      "MuW counts 28 days until you have logged two full cycles.",
      "Estimated ovulation and fertile days appear once you have logged two full cycles.",
    ],
    ovulation: null,
    fertile: null,
  });
  // One full cycle is still not two.
  expect(words(starts("2026-02-10", "2026-03-10")).ovulation).toBeNull();
});

test("two full cycles: a date for the next period and for the ovulation, both estimates", () => {
  const regular = starts("2026-01-13", "2026-02-10", "2026-03-10");
  expect(words(regular)).toEqual({
    next: "Around 7 Apr",
    estimated: true,
    notes: [],
    ovulation: "Around 24 Mar",
    fertile: null,
  });
  // The band of the fertile days only where its own switch is on.
  expect(words(regular, TODAY, { understood: true, fertileDays: true }).fertile).toBe(
    "Between 19 Mar and 24 Mar",
  );
});

test("cycles that vary: the days from the shortest to the longest", () => {
  expect(words(starts("2026-01-10", "2026-02-07", "2026-03-13"), "2026-03-14")).toEqual(
    {
      next: "Between 10 Apr and 16 Apr",
      estimated: true,
      notes: [],
      ovulation: "Between 27 Mar and 2 Apr",
      fertile: null,
    },
  );
});

test("cycles too different: no estimate, a sentence that says why, and no date", () => {
  const said = words(starts("2026-01-01", "2026-01-25", "2026-03-01"), "2026-03-05");
  expect(said).toEqual({
    next: "Not enough data yet",
    estimated: false,
    notes: [
      "Your recent cycles are too different in length for MuW to estimate a date.",
    ],
    ovulation: null,
    fertile: null,
  });
  expect(`${said.next} ${said.notes.join(" ")}`).not.toMatch(A_DATE);
});

test("months without a period logged: no estimate, what to do, and no date", () => {
  const said = words(starts("2025-11-20", "2025-12-18", "2026-01-01"), TODAY);
  expect(said).toEqual({
    next: "Not enough data yet",
    estimated: false,
    notes: ["Log your latest period to see the estimates again."],
    ovulation: null,
    fertile: null,
  });
  expect(`${said.next} ${said.notes.join(" ")}`).not.toMatch(A_DATE);
});

test("without «I understand» there is no ovulation to say", () => {
  const regular = starts("2026-01-13", "2026-02-10", "2026-03-10");
  const said = words(regular, TODAY, { understood: false, fertileDays: true });
  expect(said.next).toBe("Around 7 Apr");
  expect(said.ovulation).toBeNull();
  expect(said.fertile).toBeNull();
});

test("the flow and the symptoms of a day, in the order of the list", () => {
  let log = withFlow(NO_CYCLE_LOG, TODAY, "medium");
  log = withSymptom(log, TODAY, "headache", true);
  log = withSymptom(log, TODAY, "cramps", true);
  expect(dayLine(cycleDayOf(log, TODAY))).toBe("Medium · Cramps, Headache");
  expect(dayLine(cycleDayOf(NO_CYCLE_LOG, TODAY))).toBe("");
  expect(
    dayLine(cycleDayOf(withSymptom(NO_CYCLE_LOG, TODAY, "tired", true), TODAY)),
  ).toBe("Tired");
});

test("the words with a mark of their own are shown without it, each in its language", () => {
  // «Before you start» was in the app already, with another German.
  expect(translate("en", FIRST_TIME.title)).toBe("Before you start");
  expect(translate("it", FIRST_TIME.title)).toBe("Prima di iniziare");
  expect(translate("de", FIRST_TIME.title)).toBe("Bevor du beginnst");
  expect(translate("fr", FIRST_TIME.title)).toBe("Avant de commencer");
  expect(translate("es", FIRST_TIME.title)).toBe("Antes de empezar");
  // «Light» is the tone, «Tired» a feeling, «Estimated» a distance: here
  // each has its own word.
  expect(translate("it", "Light@@flow")).toBe("Leggero");
  expect(translate("it", "Tired@@cycle")).toBe("Stanchezza");
  expect(translate("it", "Estimated@@cycle")).toBe("Stima");
  expect(translate("it", "Period@@phase")).toBe("Mestruazioni");
  expect(translate("de", "Flow")).toBe("Stärke");
  expect(translate("it", "Around {date}", { date: "7 apr" })).toBe("Intorno al 7 apr");
  expect(translate("fr", "Between {from} and {to}", { from: "A", to: "B" })).toBe(
    "Entre le A et le B",
  );
});
