/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

// The one way into «My cycle» (TASK-673 part A2): its row in «Settings»,
// which is not there while CYCLE_ON is off. The app has no routes by name:
// a page opens only where a screen draws it, so a page nobody else draws
// cannot be reached. The source is read, so a second door added later is
// seen here, and comes with its own proof that it stays shut while off.

const SRC = join(__dirname, "..");

function sources(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      return sources(path);
    }
    return /\.tsx?$/.test(name) && !/\.(test|testing)\.tsx?$/.test(name) ? [path] : [];
  });
}

const FILES = sources(SRC).map((path) => ({
  file: relative(SRC, path).split("\\").join("/"),
  text: readFileSync(path, "utf8"),
}));

/** The files, outside the section's own folder, that import `module`. */
function importers(module: RegExp): string[] {
  return FILES.filter(({ file }) => !file.startsWith("cycle/"))
    .filter(({ text }) =>
      [...text.matchAll(/from\s+"([^"]+)"/g)].some((match) => module.test(match[1])),
    )
    .map(({ file }) => file)
    .sort();
}

test("the app's code is read", () => {
  expect(FILES.length).toBeGreaterThan(500);
  expect(FILES.map(({ file }) => file)).toEqual(
    expect.arrayContaining([
      "cycle/CyclePage.tsx",
      "settings/CycleSetting.tsx",
      "profile/SettingsPage.tsx",
    ]),
  );
});

test("only the row in «Settings» opens the page", () => {
  expect(importers(/\/cycle\/CyclePage$/)).toEqual(["settings/CycleSetting.tsx"]);
  expect(importers(/\/CycleSetting$/)).toEqual(["profile/SettingsPage.tsx"]);
});

test("nothing outside the section draws its calendar, its sheet or its first screen", () => {
  expect(importers(/\/cycle\/(CycleCalendar|DayLogSheet|CycleFirstTime)$/)).toEqual([]);
});

test("outside its folder, only the account's clean-up and the row touch the section", () => {
  // `account/phoneOwners.ts` deletes the files with the account (part A1).
  expect(importers(/\/cycle\//)).toEqual([
    "account/phoneOwners.ts",
    "settings/CycleSetting.tsx",
  ]);
});

test("the row shows nothing while its switch is off, before any hook reads the phone", () => {
  const row =
    FILES.find(({ file }) => file === "settings/CycleSetting.tsx")?.text ?? "";
  expect(row).toMatch(/enabled = CYCLE_ON/);
  expect(row).toMatch(/return enabled \? <Row \/> : null;/);
});
