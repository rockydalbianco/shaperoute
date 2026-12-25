/**
 * The months on the phone's calendar in other time zones (TASK-674 part C,
 * the Coordinatore's condition 2). Under jest setting process.env.TZ moves
 * nothing, so the pure modules are transpiled and run in a child Node
 * started with TZ; the child first proves its clock is in that zone.
 */
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import ts from "typescript";

import { MEASURES } from "./measurements";

const ZONES: Record<string, number> = {
  // getTimezoneOffset() on 30 November 2026, in minutes.
  "Europe/Rome": -60,
  "America/New_York": 300,
  "Pacific/Auckland": -780,
  UTC: 0,
};

let folder = "";

function transpile(from: string, to: string) {
  const source = fs.readFileSync(path.join(__dirname, from), "utf8");
  const out = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  fs.mkdirSync(path.dirname(path.join(folder, to)), { recursive: true });
  fs.writeFileSync(path.join(folder, to), out.outputText);
}

beforeAll(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "measure-months-"));
  transpile("measureMonths.ts", "body/measureMonths.js");
  transpile("../nutrition/localDay.ts", "nutrition/localDay.js");
  // measurements.ts keeps files: the probe needs only its list.
  fs.writeFileSync(
    path.join(folder, "body/measurements.js"),
    `exports.MEASURES = ${JSON.stringify(MEASURES)};`,
  );
  fs.writeFileSync(
    path.join(folder, "probe.js"),
    `
const m = require("./body/measureMonths.js");
const d = require("./nutrition/localDay.js");
const weighIns = [
  { day: "2026-11-30", kg: 82 },
  { day: "2026-12-01", kg: 81.5 },
  { day: "2027-01-31", kg: 81 },
  { day: "2027-02-28", kg: 80 },
];
const none = Object.fromEntries(
  require("./body/measurements.js").MEASURES.map((key) => [key, []]),
);
const rows = m.monthRows(weighIns, none);
const late = new Date(Date.UTC(2026, 10, 30, 23, 30));
console.log(JSON.stringify({
  offset: new Date(Date.UTC(2026, 10, 30, 12)).getTimezoneOffset(),
  months: rows.map((row) => row.month),
  lateMonth: d.monthOf(d.localDayOf(late)),
  dayApart: m.wholeMonthApart("2026-11-30", "2026-12-01"),
  monthEnd: m.wholeMonthApart("2027-01-31", "2027-02-28"),
  overSummerTime: m.wholeMonthApart("2027-03-15", "2027-04-15"),
  shortOfIt: m.wholeMonthApart("2027-03-15", "2027-04-14"),
  steps: m.monthSummary(rows, "all", "2027-02").map((line) => line.perMonth),
}));
`,
  );
});

afterAll(() => {
  fs.rmSync(folder, { recursive: true, force: true });
});

describe.each(Object.entries(ZONES))("in %s", (zone, offset) => {
  it("the month of each day as written, the month's end included", () => {
    const out = execFileSync(process.execPath, [path.join(folder, "probe.js")], {
      env: { ...process.env, TZ: zone },
    });
    const probe = JSON.parse(String(out));
    expect(probe.offset).toBe(offset);
    // The 30th and the 1st are two rows, the 31st and the 28th two more.
    expect(probe.months).toEqual(["2027-02", "2027-01", "2026-12", "2026-11"]);
    // 23:30 UTC on 30 November: already December east of London.
    expect(probe.lateMonth).toBe(offset < 0 ? "2026-12" : "2026-11");
    expect(probe.dayApart).toBe(false);
    expect(probe.monthEnd).toBe(true);
    expect(probe.overSummerTime).toBe(true);
    expect(probe.shortOfIt).toBe(false);
    // 30 Nov → 28 Feb: 90 days, −2 kg; the step by the days, in every zone.
    expect(probe.steps).toHaveLength(1);
    expect(probe.steps[0]).toBeCloseTo((-2 * 30.4375) / 90, 10);
  });
});
