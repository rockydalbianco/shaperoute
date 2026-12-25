import {
  cycleDayOf,
  cycleLogFrom,
  FLOWS,
  isMarkedPeriodDay,
  markedPeriods,
  NO_CYCLE_LOG,
  NOTE_MAX,
  periodStarts,
  SYMPTOMS,
  withCycleDay,
  withFlow,
  withNote,
  withPeriodEnd,
  withPeriodStart,
  withSymptom,
} from "./cycleLog";

// The log of «My cycle» as a value (TASK-673 part A1, the user's choice 4):
// what a day holds, and what of a kept file still reads. No phone is needed
// here; the files are in cycleFiles.test.ts.

test("three levels of flow and eight symptoms, as the user chose", () => {
  expect(FLOWS).toEqual(["light", "medium", "heavy"]);
  expect(SYMPTOMS).toEqual([
    "cramps",
    "headache",
    "tired",
    "bloating",
    "backPain",
    "soreBreasts",
    "lowMood",
    "poorSleep",
  ]);
});

test("a day holds a start, an end, a flow, symptoms and a note", () => {
  let log = withPeriodStart(NO_CYCLE_LOG, "2026-03-10");
  log = withFlow(log, "2026-03-10", "heavy");
  log = withSymptom(log, "2026-03-10", "poorSleep", true);
  log = withSymptom(log, "2026-03-10", "cramps", true);
  log = withSymptom(log, "2026-03-10", "cramps", true);
  log = withNote(log, "2026-03-10", "  Easy run only  ");
  log = withPeriodEnd(log, "2026-03-14");
  expect(log.days).toEqual([
    {
      day: "2026-03-10",
      start: true,
      end: false,
      flow: "heavy",
      // Each once, in the list's order whatever the order of the taps.
      symptoms: ["cramps", "poorSleep"],
      note: "Easy run only",
    },
    { day: "2026-03-14", start: false, end: true, flow: null, symptoms: [], note: "" },
  ]);
  expect(cycleDayOf(log, "2026-03-11")).toEqual({
    day: "2026-03-11",
    start: false,
    end: false,
    flow: null,
    symptoms: [],
    note: "",
  });
});

test("the days stay in order, one entry a day", () => {
  let log = withPeriodStart(NO_CYCLE_LOG, "2026-04-07");
  log = withPeriodStart(log, "2026-02-10");
  log = withPeriodStart(log, "2026-03-10");
  log = withFlow(log, "2026-03-10", "light");
  expect(log.days.map((entry) => entry.day)).toEqual([
    "2026-02-10",
    "2026-03-10",
    "2026-04-07",
  ]);
  expect(periodStarts(log)).toEqual(["2026-02-10", "2026-03-10", "2026-04-07"]);
});

test("a day with nothing left on it leaves the log", () => {
  let log = withPeriodStart(NO_CYCLE_LOG, "2026-03-10");
  log = withSymptom(log, "2026-03-12", "headache", true);
  log = withSymptom(log, "2026-03-12", "headache", false);
  expect(log.days.map((entry) => entry.day)).toEqual(["2026-03-10"]);
  log = withPeriodStart(log, "2026-03-10", false);
  expect(log).toEqual(NO_CYCLE_LOG);
  expect(withNote(NO_CYCLE_LOG, "2026-03-10", "   ")).toEqual(NO_CYCLE_LOG);
  expect(
    withFlow(withFlow(NO_CYCLE_LOG, "2026-03-10", "light"), "2026-03-10", null),
  ).toEqual(NO_CYCLE_LOG);
});

test("what is not a day of the calendar is never written", () => {
  expect(withPeriodStart(NO_CYCLE_LOG, "2026-02-30")).toEqual(NO_CYCLE_LOG);
  expect(withPeriodStart(NO_CYCLE_LOG, "2026-03-10T08:30:00Z")).toEqual(NO_CYCLE_LOG);
  expect(withFlow(NO_CYCLE_LOG, "10/03/2026", "light")).toEqual(NO_CYCLE_LOG);
});

test("a flow or a symptom the list does not have is not kept", () => {
  const log = withCycleDay(NO_CYCLE_LOG, "2026-03-10", {
    start: true,
    flow: "flood" as never,
    symptoms: ["cramps", "nausea" as never],
  });
  expect(log.days).toEqual([
    {
      day: "2026-03-10",
      start: true,
      end: false,
      flow: null,
      symptoms: ["cramps"],
      note: "",
    },
  ]);
});

test("a note is cut at its longest, never through an emoji", () => {
  const long = `${"a".repeat(NOTE_MAX - 1)}🙂🙂`;
  const kept = cycleDayOf(
    withNote(NO_CYCLE_LOG, "2026-03-10", long),
    "2026-03-10",
  ).note;
  expect([...kept]).toHaveLength(NOTE_MAX);
  expect(kept.endsWith("🙂")).toBe(true);
});

test("what is kept is days of the calendar, never moments", () => {
  let log = withPeriodStart(NO_CYCLE_LOG, "2026-03-10");
  log = withFlow(log, "2026-03-11", "medium");
  log = withPeriodEnd(log, "2026-03-14");
  const text = JSON.stringify(log);
  for (const entry of log.days) {
    expect(entry.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }
  // No time of day, no zone, no count of milliseconds.
  expect(text).not.toMatch(/\d{2}:\d{2}/);
  expect(text).not.toMatch(/\d{9,}/);
  expect(cycleLogFrom(JSON.parse(text))).toEqual(log);
});

test("a file that does not read is an empty log, not an error", () => {
  for (const data of [null, undefined, 7, "days", [], {}, { days: "2026-03-10" }]) {
    expect(cycleLogFrom(data)).toEqual(NO_CYCLE_LOG);
  }
});

test("an entry that does not read is left out and the others stay", () => {
  const log = cycleLogFrom({
    days: [
      { day: "2026-03-10", start: true },
      null,
      "2026-03-11",
      { day: "2026-02-30", start: true },
      { day: 20260312, start: true },
      { start: true },
      // No field of it reads: nothing is left of the day.
      { day: "2026-03-13", start: "yes", flow: 2, symptoms: "cramps", note: 5 },
      // A symptom the list does not have goes; the rest of the day stays.
      { day: "2026-03-14", end: true, flow: "light", symptoms: ["tired", "x"] },
      { day: "2026-04-07", start: true, note: "second" },
    ],
  });
  expect(log.days.map((entry) => entry.day)).toEqual([
    "2026-03-10",
    "2026-03-14",
    "2026-04-07",
  ]);
  expect(cycleDayOf(log, "2026-03-14")).toEqual({
    day: "2026-03-14",
    start: false,
    end: true,
    flow: "light",
    symptoms: ["tired"],
    note: "",
  });
});

test("of two entries of one day the later one counts", () => {
  const log = cycleLogFrom({
    days: [
      { day: "2026-03-10", start: true, flow: "light" },
      { day: "2026-03-10", start: true, flow: "heavy" },
    ],
  });
  expect(log.days).toHaveLength(1);
  expect(cycleDayOf(log, "2026-03-10").flow).toBe("heavy");
});

describe("the periods as they were marked", () => {
  test("each start takes the first end marked before the next start", () => {
    let log = withPeriodStart(NO_CYCLE_LOG, "2026-03-01");
    log = withPeriodEnd(log, "2026-03-04");
    log = withPeriodEnd(log, "2026-03-06");
    log = withPeriodStart(log, "2026-03-29");
    expect(markedPeriods(log)).toEqual([
      { start: "2026-03-01", end: "2026-03-04" },
      { start: "2026-03-29", end: null },
    ]);
  });

  test("an end with no start before it belongs to no period", () => {
    let log = withPeriodEnd(NO_CYCLE_LOG, "2026-02-20");
    log = withPeriodStart(log, "2026-03-01");
    expect(markedPeriods(log)).toEqual([{ start: "2026-03-01", end: null }]);
    expect(isMarkedPeriodDay(log, "2026-02-20")).toBe(false);
  });

  test("an end marked after the next start is that period's", () => {
    let log = withPeriodStart(NO_CYCLE_LOG, "2026-03-01");
    log = withPeriodStart(log, "2026-03-29");
    log = withPeriodEnd(log, "2026-04-02");
    expect(markedPeriods(log)).toEqual([
      { start: "2026-03-01", end: null },
      { start: "2026-03-29", end: "2026-04-02" },
    ]);
  });

  test("a period of one day starts and ends on it", () => {
    let log = withPeriodStart(NO_CYCLE_LOG, "2026-03-01");
    log = withPeriodEnd(log, "2026-03-01");
    expect(markedPeriods(log)).toEqual([{ start: "2026-03-01", end: "2026-03-01" }]);
  });

  test("a day of her period is one she marked: start, start to end, or flow", () => {
    let log = withPeriodStart(NO_CYCLE_LOG, "2026-03-01");
    log = withPeriodEnd(log, "2026-03-04");
    log = withPeriodStart(log, "2026-03-29");
    log = withFlow(log, "2026-03-31", "light");
    const marked = (day: string) => isMarkedPeriodDay(log, day);
    expect(
      ["2026-03-01", "2026-03-02", "2026-03-03", "2026-03-04"].map(marked),
    ).toEqual([true, true, true, true]);
    expect(marked("2026-03-05")).toBe(false);
    expect(marked("2026-02-28")).toBe(false);
    // No end marked: only the start and the day with a flow are hers; the
    // days between are for the estimates to count, and to call estimates.
    expect(
      ["2026-03-29", "2026-03-30", "2026-03-31", "2026-04-01"].map(marked),
    ).toEqual([true, false, true, false]);
  });
});
