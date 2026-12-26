/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";

/**
 * A mode draws the icons of its own tabs (`*TabIcon.tsx`, the bar's
 * `face`). In the black-and-yellow look the tab on screen stands on a
 * yellow capsule, where the text's colour is 1.3:1 in the dark tone: each
 * of those icons takes its colour from its bar (`useTabSign`,
 * `tabs/tabLook.tsx`), which says the dark sign there (TASK-666 part F2,
 * ADR-0485). This test reads the app's code and finds them by itself, so
 * the icon of the next mode is not left light on the yellow.
 */

const SRC = join(__dirname, "..");

function tabIcons(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return tabIcons(path);
    }
    return /TabIcon\.tsx$/.test(name) ? [relative(SRC, path).split(sep).join("/")] : [];
  });
}

const FOUND = tabIcons(SRC).sort();

test("the modes' tab icons are found, the ten of today among them", () => {
  expect(FOUND).toEqual(
    expect.arrayContaining([
      "golf/GolfTabIcon.tsx",
      "match/MatchesTabIcon.tsx",
      "pilates/PilatesTabIcon.tsx",
      "skimode/SkiTabIcon.tsx",
      "sportmode/FlightTabIcon.tsx",
      "sportmode/SportTabIcon.tsx",
      "spots/SpotsTabIcon.tsx",
      "stretch/StretchTabIcon.tsx",
      "trainingmode/TrainingTabIcon.tsx",
      "yoga/YogaTabIcon.tsx",
    ]),
  );
});

test.each(FOUND)("%s takes its icon's colour from its bar", (where) => {
  const code = readFileSync(join(SRC, where), "utf8");
  expect(code).toMatch(/\buseTabSign\(/);
  // Not a colour of its own choosing for the tab on screen.
  expect(code).not.toMatch(/tintColor:[^}\n]*color\./);
});
