/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";

/**
 * A number with decimals the user reads is written with `decimal()` (or
 * passed as a number to `t()`), so it has the comma of it, de, es and fr
 * and the point of English (ADR-0454, TASK-590 C). `toFixed` always writes
 * a point: it stays only where the text is not read as a number, in the
 * files listed here.
 */

const APP = join(__dirname, "..", "..");

const ALLOWED: Readonly<Record<string, string>> = {
  "src/i18n/translate.ts": "decimalIn itself",
  // Keys, caches and numbers kept as numbers.
  "src/route/previewFrame.ts": "a cache key",
  "src/explore/RouteCard.tsx": "a cache key",
  "src/explore/exampleRoutes.ts": "a key",
  "src/explore/nearbyCities.ts": "a cache key",
  "src/body/weightGoal.ts": "a key",
  "src/mapdraw/matching.ts": "a key",
  "src/air/siteLandings.ts": "a rounded number",
  "src/game/pieceSegments.ts": "a rounded number",
  "src/watch/watchRoute.ts": "coordinates sent to the watch",
  "src/watch/guideTrace.ts": "a rounded number",
  "src/watch/guideScenarios.ts": "a rounded number",
  // Addresses and queries.
  "src/places/photon.ts": "a query",
  "src/api/waterSportSpots.ts": "a query",
  "src/api/skiResorts.ts": "a query",
  "src/api/pitches.ts": "a query",
  "src/api/flyingSites.ts": "a query",
  "src/api/winds.ts": "a query",
  "src/api/surfaceWinds.ts": "a query",
  // Files for other apps.
  "src/air/flightGpx.ts": "GPX",
  "src/social/drawingRoute.ts": "GPX",
  // Coordinates are a format, not a number to read.
  "src/air/MapPointSheet.tsx": "coordinates",
  // A message for the developer only.
  "src/route/exploreCatalogEditCases.ts": "a developer's error",
  // Its knots and speed change move to decimal() after #1798 (TASK-528 B,
  // at the native cut), which edits the same file.
  "src/screens/RunDashboard.tsx": "after #1798",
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

const FILES = [join(APP, "App.tsx"), ...sourceFiles(join(APP, "src"))].map((path) =>
  relative(APP, path).split(sep).join("/"),
);

test("no number the user reads is written with toFixed", () => {
  const found = FILES.filter((where) => !(where in ALLOWED)).flatMap((where) =>
    readFileSync(join(APP, where), "utf8")
      .split("\n")
      .flatMap((line, at) =>
        line.includes(".toFixed(") ? [`${where}:${at + 1}`] : [],
      ),
  );
  expect(found).toEqual([]);
});

test("every file allowed still has a toFixed", () => {
  const stale = Object.keys(ALLOWED).filter(
    (where) =>
      !FILES.includes(where) ||
      !readFileSync(join(APP, where), "utf8").includes(".toFixed("),
  );
  expect(stale).toEqual([]);
});
