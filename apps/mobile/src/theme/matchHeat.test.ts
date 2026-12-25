/// <reference types="node" />

/**
 * Where a match was played keeps its orange in the black-and-yellow look
 * (TASK-666 part G1, ADR-0485): the look turns `hue.orange` into the
 * yellow, and the pitch on the map would then be the colour of a route.
 */
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

import { contrastOf } from "../ui/tint";
import { matchHeatOf } from "./matchHeat";
import { paletteIn } from "./tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, type ToneChoice, TONES } from "./tone";

const CHOICES: (readonly [string, ToneChoice])[] = TONES.flatMap((tone) =>
  Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => {
    const choice: ToneChoice = { ...DEFAULT_TONE, tone, [tone]: step };
    return [`${tone}-${step}`, choice] as const;
  }),
);

type Loaded = {
  color: typeof import("./tokens").color;
  matchHeat: string;
};

/** The app's colours and its heat, as they load with the look on or off. */
function loadedWith(look: boolean): Loaded {
  let loaded: Loaded | null = null;
  jest.isolateModules(() => {
    jest.doMock("./blackYellow", () => ({ BLACK_YELLOW_ON: look }));
    const tokens = jest.requireActual<typeof import("./tokens")>("./tokens");
    const heat = jest.requireActual<typeof import("./matchHeat")>("./matchHeat");
    loaded = { color: tokens.color, matchHeat: heat.matchHeat };
  });
  jest.dontMock("./blackYellow");
  return loaded!;
}

const MATCH = join(__dirname, "..", "match");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

test.each(CHOICES)("%s: the heat is the orange of the look off", (_, choice) => {
  expect(matchHeatOf(choice)).toBe(paletteIn(choice, false).hue.orange);
});

test.each(CHOICES)("%s: on, the heat is not the look's yellow", (_, choice) => {
  const on = paletteIn(choice, true);
  expect(on.hue.orange).toBe(on.section.draw);
  expect(matchHeatOf(choice)).not.toBe(on.hue.orange);
  expect(matchHeatOf(choice)).not.toBe(on.accent);
});

test.each(CHOICES)("%s: on, the heat still stands on its grounds", (_, choice) => {
  const on = paletteIn(choice, true);
  for (const ground of [on.background, on.surface, on.surfaceRaised]) {
    expect(contrastOf(matchHeatOf(choice), ground)).toBeGreaterThanOrEqual(3);
  }
});

test("off, the app shows the heat it showed: `hue.orange`", () => {
  const { color, matchHeat } = loadedWith(false);
  expect(matchHeat).toBe(color.hue.orange);
});

test("on, the app's heat stays orange while `hue.orange` turns yellow", () => {
  const off = loadedWith(false);
  const on = loadedWith(true);
  expect(on.matchHeat).toBe(off.matchHeat);
  expect(on.color.hue.orange).toBe(on.color.section.draw);
  expect(on.matchHeat).not.toBe(on.color.hue.orange);
});

test("no file of the match takes a hue the look turns yellow", () => {
  const taking = sourceFiles(MATCH)
    .filter((path) => /\bhue\.(orange|blue)\b/.test(readFileSync(path, "utf8")))
    .map((path) => relative(MATCH, path));
  expect(taking).toEqual([]);
});
