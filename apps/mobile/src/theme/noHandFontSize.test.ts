/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";

/**
 * Text sizes come from the theme (TASK-540, O23): `font.title` for a page's
 * title, `fontSize.*` and `font.*` for the rest, as colours come from
 * `tokens.ts`. A size written by hand (`fontSize: 28`) made the titles of
 * the app four sizes. This test reads the app's code: no file outside
 * `theme/` writes a new one. The files that still do, and how many, are
 * listed here; the list may only shrink.
 */

const SRC = join(__dirname, "..");

/** Where a size is still written by hand (2026-12-04), and how many times. */
const STILL_BY_HAND: Record<string, number> = {
  // The flight screen's instruments: big numbers read in the air (TASK-479).
  "air/AirspaceAlertLine.tsx": 2,
  "air/AirspaceOptions.tsx": 1,
  "air/FlightEditor.tsx": 7,
  "air/FlightMap.tsx": 2,
  "air/FlightScreen.tsx": 6,
  "air/FlightWidget.tsx": 3,
  "air/MapPointSheet.tsx": 2,
  "air/TaskShare.tsx": 2,
  "air/VarioSoundOptions.tsx": 1,
  "air/WaypointOptions.tsx": 1,
  // The gym's numbers and steppers.
  "gym/GymIntroSheet.tsx": 2,
  "gym/GymPlanWizard.tsx": 6,
  "gym/GymPlans.tsx": 4,
  "gym/RunDayEditor.tsx": 3,
  "gym/RunnerStep.tsx": 4,
};

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function byHand(): Record<string, number> {
  const found: Record<string, number> = {};
  for (const path of sourceFiles(SRC)) {
    const where = relative(SRC, path).split(sep).join("/");
    if (where.startsWith("theme/")) {
      continue;
    }
    const count = (readFileSync(path, "utf8").match(/fontSize:\s*\d/g) ?? []).length;
    if (count > 0) {
      found[where] = count;
    }
  }
  return found;
}

test("no new text size is written by hand outside the theme", () => {
  const found = byHand();
  const more = Object.entries(found).filter(
    ([where, count]) => count > (STILL_BY_HAND[where] ?? 0),
  );
  expect(more).toEqual([]);
});

test("the list of the sizes still by hand only shrinks: a file cleaned leaves it", () => {
  const found = byHand();
  const stale = Object.entries(STILL_BY_HAND).filter(
    ([where, count]) => (found[where] ?? 0) < count,
  );
  expect(stale).toEqual([]);
});
