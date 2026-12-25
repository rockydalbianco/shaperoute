/// <reference types="node" />

import { execFileSync } from "child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import ts from "typescript";

import { LOOK_EVERY_MS, nextLookIn } from "./dayClock";

// The day of a page left open (TASK-678) where the clock is not plain: the
// nights the clocks change, and a phone that lands in another time zone. Each
// is lived in a Node of its own, started in the zone: setting `process.env.TZ`
// inside a test proves nothing, under jest it does not move the clock.

const MODULES = ["localDay", "dayClock"];

/**
 * A page left open: `watchDay` on a clock that jumps from one timer to the
 * next. Prints the zone's clock, to prove the zone is in force, and each new
 * day with the time the phone shows when the page learns it.
 */
const PROBE = `
const { watchDay } = require("./dayClock.js");
const [from, hours, landing, zone] = JSON.parse(process.argv[2]);
const RealDate = Date;
let clock = new RealDate(...from).getTime();
const start = clock;
global.Date = class extends RealDate {
  constructor(...args) {
    if (args.length === 0) {
      super(clock);
    } else {
      super(...args);
    }
  }
};
let next = null;
global.setTimeout = (ring, ms) => {
  next = { ring, at: clock + ms };
  return 1;
};
let looks = 0;
const days = [];
const two = (value) => String(value).padStart(2, "0");
watchDay((day) => {
  looks += 1;
  if (days.length === 0 || days[days.length - 1].day !== day) {
    const now = new Date();
    days.push({ day, at: two(now.getHours()) + ":" + two(now.getMinutes()) });
  }
});
const end = start + hours * 3600 * 1000;
let landed = landing === null;
while (next !== null && next.at <= end) {
  if (!landed && next.at > start + landing * 3600 * 1000) {
    process.env.TZ = zone;
    landed = true;
  }
  clock = next.at;
  const { ring } = next;
  next = null;
  ring();
}
process.stdout.write(
  JSON.stringify({
    january: new RealDate(2026, 0, 15, 12).getTimezoneOffset(),
    looks,
    days,
  }),
);
`;

type Lived = { january: number; looks: number; days: { day: string; at: string }[] };

let folder = "";

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), "muw-day-clock-"));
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
});

afterAll(() => {
  if (folder !== "") {
    rmSync(folder, { recursive: true, force: true });
  }
});

/** The page open for `hours` from a moment of `zone`; `landing`: after how
 * many hours the phone takes the clock of the zone `to`. */
function live(
  zone: string,
  from: number[],
  hours: number,
  landing: number | null = null,
  to: string | null = null,
): Lived {
  const out = execFileSync(
    process.execPath,
    [join(folder, "probe.js"), JSON.stringify([from, hours, landing, to])],
    { env: { ...process.env, TZ: zone }, encoding: "utf8" },
  );
  return JSON.parse(out) as Lived;
}

test("the page looks at midnight, and every quarter of an hour before it", () => {
  expect(nextLookIn(new Date(2026, 11, 23, 12, 0))).toBe(LOOK_EVERY_MS);
  expect(nextLookIn(new Date(2026, 11, 23, 23, 50))).toBe(10 * 60 * 1000);
  // A timer that rings just before midnight waits a second, not a moment.
  expect(nextLookIn(new Date(2026, 11, 23, 23, 59, 59, 999))).toBe(1000);
});

test("the night the clocks go forward, the day turns at midnight (23 hours)", () => {
  const { january, days } = live("Europe/Rome", [2026, 2, 28, 22, 7], 27);
  expect(january).toBe(-60);
  expect(days).toEqual([
    { day: "2026-03-28", at: "22:07" },
    { day: "2026-03-29", at: "00:00" },
    { day: "2026-03-30", at: "00:00" },
  ]);
  // Opened at the end of the short day: counted as 24 hours it would be late.
  expect(live("Europe/Rome", [2026, 2, 29, 23, 52], 1).days).toEqual([
    { day: "2026-03-29", at: "23:52" },
    { day: "2026-03-30", at: "00:00" },
  ]);
});

test("the night they go back, the day turns at midnight (25 hours)", () => {
  const { days } = live("Europe/Rome", [2026, 9, 24, 22, 7], 28);
  expect(days).toEqual([
    { day: "2026-10-24", at: "22:07" },
    { day: "2026-10-25", at: "00:00" },
    { day: "2026-10-26", at: "00:00" },
  ]);
  // Opened at the end of the long day: counted as 24 hours, midnight would
  // be gone already and the page would look every second.
  const late = live("Europe/Rome", [2026, 9, 25, 23, 52], 1);
  expect(late.days).toEqual([
    { day: "2026-10-25", at: "23:52" },
    { day: "2026-10-26", at: "00:00" },
  ]);
  expect(late.looks).toBe(5);
});

test("where the clocks change at midnight, the new day begins at one", () => {
  // Chile, 6 September 2026: from 23:59 to 01:00.
  const { days } = live("America/Santiago", [2026, 8, 5, 22, 0], 4);
  expect(days).toEqual([
    { day: "2026-09-05", at: "22:00" },
    { day: "2026-09-06", at: "01:00" },
  ]);
});

test("landed in the east after midnight there, the page is on that day in a quarter of an hour", () => {
  // 18:00 in Rome; the phone takes Tokyo's clock at 19:05, there 03:05.
  const { days } = live("Europe/Rome", [2026, 11, 23, 18, 0], 3, 13 / 12, "Asia/Tokyo");
  expect(days).toEqual([
    { day: "2026-12-23", at: "18:00" },
    { day: "2026-12-24", at: "03:15" },
  ]);
});

test("landed in the west before midnight there, the page goes back to that day", () => {
  // 01:00 in Rome; the phone takes New York's clock at 02:05, there 20:05.
  const { days } = live(
    "Europe/Rome",
    [2026, 11, 24, 1, 0],
    6,
    13 / 12,
    "America/New_York",
  );
  expect(days).toEqual([
    { day: "2026-12-24", at: "01:00" },
    { day: "2026-12-23", at: "20:15" },
    { day: "2026-12-24", at: "00:00" },
  ]);
});

test("a whole day open is about a hundred looks, not a clock that never rests", () => {
  const { looks } = live("Europe/Rome", [2026, 11, 23, 8, 0], 24);
  expect(looks).toBeLessThanOrEqual(24 * 4 + 1);
});
