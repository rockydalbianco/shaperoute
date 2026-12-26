/**
 * The black-and-yellow look sits behind a switch (TASK-666, ADR-0485): on in
 * the testers' preview only, off on the stores' build and where no update
 * comes at all (`../updates/previewOnly.test.ts`). Off, every value
 * `tokens.ts` gives is the one it gave before the look was written, entry by
 * entry; on, the sections are the yellow and the titles are bold, and
 * nothing else moves.
 *
 * `blackYellowBefore.json` is what `tokens.ts` gave on `main` at fb6b331f,
 * written by the same walk as below before the file was touched: every
 * export that is not a function, and what the functions give for every tone
 * at every step.
 */
import { BLACK_YELLOW_ON } from "./blackYellow";
import before from "./blackYellowBefore.json";
import {
  BRIGHTNESS_STEPS,
  DEFAULT_TONE,
  type Tone,
  type ToneChoice,
  TONES,
} from "./tone";
import * as tokens from "./tokens";

/** What the look adds to `tokens.ts`. Nothing else may appear or go. */
const ADDED_VALUES = ["sectionYellow"];
const ADDED_FUNCTIONS = ["fontOf", "paletteIn"];

/** The colours the look changes; every other one stays. */
const YELLOWED = [
  "section.draw",
  "section.profile",
  "section.explore",
  "section.feed",
  "section.messages",
  "hue.orange",
  "hue.blue",
];

type Leaves = Record<string, unknown>;

/** Every entry of `value` under its path: `section.feed` → "#E3C596". */
function leaves(value: unknown, path = "", into: Leaves = {}): Leaves {
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      into[path] = Array.isArray(value) ? "[]" : "{}";
    }
    for (const [key, child] of entries) {
      leaves(child, path === "" ? key : `${path}.${key}`, into);
    }
  } else {
    into[path] = value;
  }
  return into;
}

/** As the fixture was written: what JSON keeps of a value. */
function written(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}

const WAS = before as unknown as {
  values: Record<string, unknown>;
  functions: string[];
  byChoice: Record<string, { palette: unknown; glass: unknown }>;
  routeCasing: Record<string, unknown>;
  runTileFaces: Record<string, unknown>;
};

const NOW = tokens as unknown as Record<string, unknown>;

const CHOICES: (readonly [string, ToneChoice, Tone, number])[] = TONES.flatMap((tone) =>
  Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => {
    const choice: ToneChoice = { ...DEFAULT_TONE, tone, [tone]: step };
    return [`${tone}-${step}`, choice, tone, step] as const;
  }),
);

test("the look is off here: the tests see the app as it showed before", () => {
  // jest-expo's expo-updates reports the channel "mock": not the preview.
  expect(BLACK_YELLOW_ON).toBe(false);
});

describe.each<[string | null, boolean]>([
  ["preview", true],
  ["production", false],
  [null, false],
])("on the channel %s", (channel, on) => {
  afterEach(() => {
    jest.dontMock("expo-updates");
  });

  test(`the app's colours and text styles have the look ${on ? "on" : "off"}`, () => {
    jest.isolateModules(() => {
      jest.doMock("expo-updates", () => ({ channel }));
      const loaded = jest.requireActual<typeof import("./tokens")>("./tokens");
      expect(loaded.color).toEqual(loaded.paletteIn(loaded.tone, on));
      expect(loaded.font).toBe(loaded.fontOf(on));
      // What the eye sees first: a section in the yellow, a title in bold.
      expect(loaded.color.section.feed === loaded.color.accent).toBe(on);
      expect(loaded.font.title.fontWeight === loaded.fontWeight.bold).toBe(on);
    });
  });
});

test("tokens.ts gives what it gave, plus the look's own names", () => {
  const names = Object.keys(NOW);
  const functions = names.filter((name) => typeof NOW[name] === "function").sort();
  const values = names.filter((name) => typeof NOW[name] !== "function").sort();
  expect(functions).toEqual([...WAS.functions, ...ADDED_FUNCTIONS].sort());
  expect(values).toEqual([...Object.keys(WAS.values), ...ADDED_VALUES].sort());
});

test.each(Object.keys(WAS.values))("off, %s is as it was, entry by entry", (name) => {
  expect(leaves(written(NOW[name]))).toEqual(leaves(WAS.values[name]));
});

test.each(CHOICES)(
  "off, %s: every colour and the glass are as they were",
  (key, choice) => {
    const was = WAS.byChoice[key];
    expect(leaves(written(tokens.paletteIn(choice, false)))).toEqual(
      leaves(was.palette),
    );
    expect(leaves(written(tokens.paletteOf(choice)))).toEqual(leaves(was.palette));
    expect(leaves(written(tokens.glassOf(choice)))).toEqual(leaves(was.glass));
  },
);

test("off, the route's edge and the run tiles are as they were", () => {
  for (const tone of TONES) {
    expect(written(tokens.routeCasingOf(tone))).toEqual(WAS.routeCasing[tone]);
  }
  const swatches = Object.keys(tokens.runTileSwatch) as tokens.RunTileSwatch[];
  expect(swatches).toEqual(Object.keys(WAS.runTileFaces));
  for (const swatch of swatches) {
    expect(leaves(written(tokens.runTileFaceOf(swatch)))).toEqual(
      leaves(WAS.runTileFaces[swatch]),
    );
  }
});

test("off, the text styles are the ones the app had", () => {
  expect(tokens.fontOf(false)).toBe(tokens.font);
  expect(leaves(written(tokens.fontOf(false)))).toEqual(leaves(WAS.values.font));
});

test.each(CHOICES)(
  "on, %s: the sections and two hues are the yellow, the rest stays",
  (_key, choice, tone, step) => {
    const off = leaves(tokens.paletteIn(choice, false));
    const on = leaves(tokens.paletteIn(choice, true));
    expect(Object.keys(on)).toEqual(Object.keys(off));
    const yellow = on["section.feed"];
    for (const path of Object.keys(off)) {
      expect([path, on[path]]).toEqual([
        path,
        YELLOWED.includes(path) ? yellow : off[path],
      ]);
    }
    if (tone === "dark") {
      // The brand yellow itself, at every step.
      expect(yellow).toBe(tokens.color.accent);
    } else {
      const { darkest, brightest } = tokens.sectionYellow.light;
      if (step === 0) {
        expect(yellow).toBe(darkest);
      }
      if (step === BRIGHTNESS_STEPS - 1) {
        expect(yellow).toBe(brightest);
      }
      // An ochre: the brand yellow does not read on a light page.
      expect(yellow).not.toBe(tokens.color.accent);
    }
  },
);

test("on, titles and numbers are bold and nothing moves on the page", () => {
  const off = leaves(tokens.fontOf(false));
  const on = leaves(tokens.fontOf(true));
  const bolder: Leaves = {
    "display.fontWeight": tokens.fontWeight.bold,
    "title.fontWeight": tokens.fontWeight.bold,
    "heading.fontWeight": tokens.fontWeight.bold,
    "cardTitle.fontWeight": tokens.fontWeight.semibold,
  };
  expect(on).toEqual({ ...off, ...bolder });
  for (const path of Object.keys(bolder)) {
    // Each one heavier than it was.
    expect(Number(on[path])).toBeGreaterThan(Number(off[path]));
  }
});
