/// <reference types="node" />

import { execFileSync } from "child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import ts from "typescript";

// The Coordinatore's condition 1 for the estimates of «My cycle» (TASK-673
// part A1): a change of time zone or of clock moves no day and makes up no
// date. Proved where it happens: the same log is read in seven time zones,
// each in a Node of its own started in that zone. Setting `process.env.TZ`
// inside a test would prove nothing: under jest it does not move the clock.
//
// That they run there at all says one thing more: the log as a value and
// the estimates need no phone, no file and no library of the app.

/** The code under test: what counts the days and what estimates. */
const MODULES = ["calendarDay", "cycleLog", "cycleSwitch", "estimates"];

const ZONES = [
  "UTC",
  "Europe/Rome",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Australia/Lord_Howe",
  "Pacific/Kiritimati",
  "Pacific/Pago_Pago",
];

/** Run in each zone: it prints what the zone's clock says, to prove the
 * zone is in force, and what the days and the estimates come to. */
const PROBE = `
const { daysBetween, isCalendarDay, plusDays } = require("./calendarDay.js");
const { NO_CYCLE_LOG, withPeriodStart } = require("./cycleLog.js");
const { cycleEstimates, dayOfCycle } = require("./estimates.js");

const logOf = (...starts) =>
  starts.reduce((log, day) => withPeriodStart(log, day), NO_CYCLE_LOG);
const ALL = { understood: true, fertileDays: true };
// Across the last Sunday of March, when Europe's clocks go forward, and the
// second Sunday of March, when America's do.
const spring = logOf("2026-03-01", "2026-03-29", "2026-04-26");
// Across 25 October and 1 November, when they go back.
const autumn = logOf("2026-10-04", "2026-11-01", "2026-11-29");
// Marked on the 28th; the phone, flown west, shows the 27th.
const ahead = logOf("2026-01-01", "2026-01-29", "2026-02-28", "2026-03-28");

process.stdout.write(
  JSON.stringify({
    clock: {
      january: new Date(2026, 0, 15, 12).getTimezoneOffset(),
      july: new Date(2026, 6, 15, 12).getTimezoneOffset(),
    },
    counted: {
      marchInEurope: daysBetween("2026-03-28", "2026-03-30"),
      octoberInEurope: daysBetween("2026-10-24", "2026-10-26"),
      marchInAmerica: daysBetween("2026-03-07", "2026-03-09"),
      novemberInAmerica: daysBetween("2026-10-31", "2026-11-02"),
      aprilOnLordHowe: daysBetween("2026-04-04", "2026-04-06"),
      year: daysBetween("2026-01-01", "2026-12-31"),
      dayAfter: plusDays("2026-03-28", 1),
      dayBefore: plusDays("2026-11-01", -1),
      skippedInSamoa: isCalendarDay("2011-12-30"),
    },
    spring: cycleEstimates(spring, "2026-05-01", ALL),
    springDay: dayOfCycle(spring, "2026-05-10", "2026-05-01", ALL),
    autumn: cycleEstimates(autumn, "2026-12-01", ALL),
    ahead: cycleEstimates(ahead, "2026-03-27", ALL),
    quiet: cycleEstimates(spring, "2026-06-26", ALL).next,
  }),
);
`;

type Probe = {
  clock: { january: number; july: number };
  counted: Record<string, unknown>;
  [name: string]: unknown;
};

let folder = "";
const seen = new Map<string, Probe>();

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), "muw-days-"));
  for (const name of MODULES) {
    const source = readFileSync(join(__dirname, `${name}.ts`), "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    });
    writeFileSync(join(folder, `${name}.js`), outputText);
  }
  writeFileSync(join(folder, "probe.js"), PROBE);
  for (const zone of ZONES) {
    const out = execFileSync(process.execPath, [join(folder, "probe.js")], {
      env: { ...process.env, TZ: zone },
      encoding: "utf8",
    });
    seen.set(zone, JSON.parse(out) as Probe);
  }
});

afterAll(() => {
  if (folder !== "") {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("each Node really ran in its own zone", () => {
  expect(seen.get("UTC")?.clock).toEqual({ january: 0, july: 0 });
  // 14 hours ahead of UTC and 11 behind, all year: a day and an hour apart.
  expect(seen.get("Pacific/Kiritimati")?.clock).toEqual({ january: -840, july: -840 });
  expect(seen.get("Pacific/Pago_Pago")?.clock).toEqual({ january: 660, july: 660 });
  // And where the clock changes, it did.
  for (const zone of ["Europe/Rome", "America/Los_Angeles", "Australia/Lord_Howe"]) {
    const clock = seen.get(zone)?.clock;
    expect(clock?.january).not.toBe(clock?.july);
  }
});

test.each(ZONES)("the days and the estimates are the same in %s", (zone) => {
  const { clock, ...rest } = seen.get(zone) ?? { clock: null };
  expect(clock).not.toBeNull();
  expect(rest).toEqual({
    counted: {
      marchInEurope: 2,
      octoberInEurope: 2,
      marchInAmerica: 2,
      novemberInAmerica: 2,
      aprilOnLordHowe: 2,
      year: 364,
      dayAfter: "2026-03-29",
      dayBefore: "2026-10-31",
      skippedInSamoa: true,
    },
    spring: {
      lastStart: "2026-04-26",
      cyclesUsed: 2,
      cycleDays: 28,
      next: { kind: "date", day: "2026-05-24", counted: false },
      ovulation: { from: "2026-05-10", to: "2026-05-10" },
      fertile: { from: "2026-05-05", to: "2026-05-10" },
    },
    springDay: { n: 15, phase: "ovulation", estimated: true },
    autumn: {
      lastStart: "2026-11-29",
      cyclesUsed: 2,
      cycleDays: 28,
      next: { kind: "date", day: "2026-12-27", counted: false },
      ovulation: { from: "2026-12-13", to: "2026-12-13" },
      fertile: { from: "2026-12-08", to: "2026-12-13" },
    },
    // The start the phone's calendar has not reached yet still counts.
    ahead: {
      lastStart: "2026-03-28",
      cyclesUsed: 3,
      cycleDays: 29,
      next: { kind: "date", day: "2026-04-26", counted: false },
      ovulation: { from: "2026-04-12", to: "2026-04-12" },
      fertile: { from: "2026-04-07", to: "2026-04-12" },
    },
    // 61 days after the last start: not enough data, in every zone.
    quiet: { kind: "none", why: "quiet" },
  });
});
