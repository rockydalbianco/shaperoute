/**
 * A track of pages in the black-and-yellow look (TASK-666 part G2,
 * ADR-0485, the user's choice 9): where the entries open the pages of a
 * section («Diary / My plan / Recipes») the one on screen is the yellow
 * pill with dark words, as the selector of «Profile»; the choices of a
 * form keep the grey pill. Off, or without `pageTabs`, the track is as it
 * was: `Segmented.test.tsx` and its sisters hold.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, type TextStyle, type ViewStyle } from "react-native";

import { color, glass, paletteIn, space } from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { runAnimationsOnJs } from "../ui/animationsOnJs.testing";
import { PILL_EDGE_CONTRAST, pillColours } from "../ui/PillButton";
import { contrastOf } from "../ui/tint";
import { useGlassMode } from "../ui/useGlassMode";
import { useReduceMotion } from "../ui/useReduceMotion";
import {
  ONE_LINE_MIN_SCALE,
  PAGE_PILL_EDGE_CONTRAST,
  Segmented,
  segmentCoverRange,
  segmentPagePillFace,
  segmentPillFace,
  segmentWidth,
  segmentX,
} from "./Segmented";

jest.mock("../ui/useReduceMotion");
jest.mock("../ui/useGlassMode", () => ({
  ...jest.requireActual("../ui/useGlassMode"),
  useGlassMode: jest.fn(),
}));
// The look on when the file is read; a test turns it off for what asks the
// switch while it draws.
jest.mock("../theme/blackYellow", () => {
  const look = { on: true };
  return {
    get BLACK_YELLOW_ON() {
      return look.on;
    },
    turnLook(on: boolean) {
      look.on = on;
    },
  };
});

const { turnLook } = jest.requireMock<{ turnLook: (on: boolean) => void }>(
  "../theme/blackYellow",
);
const reduceMotion = jest.mocked(useReduceMotion);
const glassMode = jest.mocked(useGlassMode);

const OPTIONS = [
  { value: "diary", label: "Diary" },
  { value: "plan", label: "My plan" },
  { value: "recipes", label: "Recipes" },
] as const;
type Page = (typeof OPTIONS)[number]["value"];
const PAGES = OPTIONS.map((option) => option.value);

const WIDTH = 330;
const FRAME = 16;
const STEP = segmentWidth(3, WIDTH) + space.xs;
const HIDDEN = { includeHiddenElements: true };
/** What words need on their ground: 4.5:1. */
const WORDS = 4.5;

/** The yellow pill of the kit, in the tone the tests run in. */
const YELLOW = pillColours("primary", color);

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);
/** The look's colours in every tone, at every step of its brightness. */
const EVERY = TONES.flatMap((shown) =>
  STEPS.map(
    (step) =>
      [
        shown,
        step,
        paletteIn({ ...DEFAULT_TONE, tone: shown, [shown]: step }, true),
      ] as const,
  ),
);

type Options = { pageTabs?: boolean; oneLine?: boolean };

function pages(
  value: Page,
  onChange: (value: Page) => void = jest.fn(),
  { pageTabs = true, oneLine = false }: Options = {},
) {
  return (
    <Segmented
      options={OPTIONS}
      value={value}
      onChange={onChange}
      pageTabs={pageTabs}
      oneLine={oneLine}
    />
  );
}

/** The track measured by the layout, as the phone does after the first frame. */
async function measure(width = WIDTH) {
  const track = screen.getByTestId("segmented");
  await act(async () => {
    fireEvent(track, "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width, height: 52 } },
    });
  });
}

type Pill = ViewStyle & { opacity: number; transform: { translateX: number }[] };
type Words = TextStyle & { opacity: number };

function pill(): Pill {
  return StyleSheet.flatten(screen.getByTestId("segment-pill").props.style) as Pill;
}

const pillX = () => pill().transform[0].translateX;

/** The words of `page` in the yellow's ink, over the pill. */
function ink(page: Page): Words {
  const words = screen.getByTestId(`segment-ink-${page}`, HIDDEN);
  return StyleSheet.flatten(words.props.style) as Words;
}

/** The words of `page` in the text's colour, on the track. */
function bare(page: Page): Words {
  const words = screen.getByTestId(`segment-ink-${page}-bare`, HIDDEN);
  return StyleSheet.flatten(words.props.style) as Words;
}

/** How much of the entry `index` a pill at `x` covers. */
function coveredAt(index: number, x: number): number {
  return Math.max(0, 1 - Math.abs(x - segmentX(index, 3, WIDTH)) / STEP);
}

async function frames(count: number, each?: () => void) {
  for (let i = 0; i < count; i += 1) {
    await act(() => jest.advanceTimersByTimeAsync(FRAME));
    each?.();
  }
}

beforeEach(() => {
  jest.useFakeTimers();
  runAnimationsOnJs();
  turnLook(true);
  reduceMotion.mockReturnValue(false);
  glassMode.mockReturnValue("solid");
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("the pill's edge follows the rule of the kit's yellow pill", () => {
  expect(PAGE_PILL_EDGE_CONTRAST).toBe(PILL_EDGE_CONTRAST);
});

test.each(EVERY)(
  "in %s at step %i the pill is the kit's yellow pill, its words readable",
  (_shown, _step, palette) => {
    const kit = pillColours("primary", palette);
    const face = segmentPagePillFace("solid", glass, palette);
    expect(face.backgroundColor).toBe(kit.fill);
    expect(face.borderColor).toBe(kit.edge);
    expect(face.borderWidth).toBe(1);
    // Dark words on the yellow, the text's colour on the page around it.
    expect(contrastOf(palette.onAccent, palette.accent)).toBeGreaterThanOrEqual(WORDS);
    expect(contrastOf(palette.text, palette.background)).toBeGreaterThanOrEqual(WORDS);
    // Its shape is found on the page and on a card: by the yellow, or by
    // the dark edge where the yellow is lost.
    for (const under of [palette.background, palette.surface]) {
      expect(contrastOf(String(face.borderColor), under)).toBeGreaterThanOrEqual(
        PILL_EDGE_CONTRAST,
      );
    }
  },
);

test("on glass the yellow pill stands out of the track as the grey one does", () => {
  const yellow = segmentPagePillFace("glass") as ViewStyle & { boxShadow?: unknown };
  const grey = segmentPillFace("glass") as ViewStyle & { boxShadow?: unknown };
  expect(yellow.backgroundColor).toBe(color.accent);
  expect(yellow.boxShadow).toEqual(grey.boxShadow);
  expect(segmentPagePillFace("solid")).not.toHaveProperty("boxShadow");
});

test("the cover of an entry is whole under the pill and none one entry away", () => {
  const range = segmentCoverRange(1, 3, WIDTH);
  const under = segmentX(1, 3, WIDTH);
  expect(range).toEqual({
    inputRange: [under - STEP, under, under + STEP],
    outputRange: [0, 1, 0],
    extrapolate: "clamp",
  });
  expect(segmentX(0, 3, WIDTH)).toBeCloseTo(under - STEP, 5);
  expect(segmentX(2, 3, WIDTH)).toBeCloseTo(under + STEP, 5);
  // A track too narrow for its entries has no cover to follow.
  expect(segmentCoverRange(0, 3, 0)).toBeNull();
});

test("before the track is measured the entry on screen wears the yellow itself, its words dark", async () => {
  await render(pages("plan"));
  expect(screen.queryByTestId("segment-pill")).toBeNull();
  expect(screen.getByRole("button", { name: "My plan", selected: true })).toHaveStyle({
    backgroundColor: YELLOW.fill ?? undefined,
    borderColor: YELLOW.edge,
  });
  expect(ink("plan")).toMatchObject({ opacity: 1, color: YELLOW.ink });
  expect(bare("plan").opacity).toBe(0);
  for (const other of ["diary", "recipes"] as const) {
    expect(ink(other).opacity).toBe(0);
    expect(bare(other)).toMatchObject({ opacity: 1, color: color.text });
  }
});

test("measured, the yellow pill stands under the entry on screen and only its words are dark", async () => {
  await render(pages("plan"));
  await measure();
  expect(pillX()).toBeCloseTo(segmentX(1, 3, WIDTH), 3);
  expect(pill().backgroundColor).toBe(color.accent);
  expect(pill().borderColor).toBe(YELLOW.edge);
  // The entry itself no longer draws it: one pill only.
  expect(screen.getByRole("button", { name: "My plan" })).not.toHaveStyle({
    backgroundColor: color.accent,
  });
  expect(ink("plan").opacity).toBeCloseTo(1, 3);
  expect(ink("plan").color).toBe(color.onAccent);
  expect(bare("plan").opacity).toBeCloseTo(0, 3);
  for (const other of ["diary", "recipes"] as const) {
    expect(ink(other).opacity).toBeCloseTo(0, 3);
    expect(bare(other).opacity).toBeCloseTo(1, 3);
    expect(bare(other).color).toBe(color.text);
  }
  // The entry on screen is the bolder one, in both writings.
  expect(ink("plan").fontWeight).toBe(bare("plan").fontWeight);
  expect(ink("plan").fontWeight).not.toBe(bare("diary").fontWeight);
});

test("while the pill glides the words change ink with it: readable all the way", async () => {
  const { rerender } = await render(pages("diary"));
  await measure();
  await act(async () => rerender(pages("recipes")));
  let travelled = false;
  await frames(60, () => {
    const x = pillX();
    PAGES.forEach((page, index) => {
      // Dark as far as the yellow is under the words, and no further.
      expect(ink(page).opacity).toBeCloseTo(coveredAt(index, x), 3);
      expect(ink(page).opacity + bare(page).opacity).toBeCloseTo(1, 3);
    });
    if (x > segmentX(0, 3, WIDTH) + 1 && x < segmentX(2, 3, WIDTH) - 1) {
      travelled = true;
    }
  });
  expect(travelled).toBe(true);
  expect(pillX()).toBeCloseTo(segmentX(2, 3, WIDTH), 1);
  expect(ink("recipes").opacity).toBeCloseTo(1, 2);
  expect(ink("diary").opacity).toBeCloseTo(0, 2);
  expect(bare("diary").opacity).toBeCloseTo(1, 2);
});

test("with «Reduce Motion» the words darken as the pill fades in where it goes", async () => {
  reduceMotion.mockReturnValue(true);
  const { rerender } = await render(pages("diary"));
  await measure();
  await act(async () => rerender(pages("plan")));
  expect(pillX()).toBeCloseTo(segmentX(1, 3, WIDTH), 3);
  await frames(2);
  const shown = pill().opacity;
  expect(shown).toBeGreaterThan(0);
  expect(shown).toBeLessThan(1);
  expect(ink("plan").opacity).toBeCloseTo(shown, 3);
  expect(bare("plan").opacity).toBeCloseTo(1 - shown, 3);
  // The entry it left is on the bare track at once.
  expect(ink("diary").opacity).toBeCloseTo(0, 3);
  await frames(60);
  expect(pill().opacity).toBeCloseTo(1, 2);
  expect(ink("plan").opacity).toBeCloseTo(1, 2);
});

test("each entry is said once, and touching one tells it, the open one too", async () => {
  const onChange = jest.fn();
  await render(pages("diary", onChange));
  await measure();
  expect(screen.getAllByRole("button")).toHaveLength(3);
  for (const { label } of OPTIONS) {
    expect(screen.getAllByText(label, { includeHiddenElements: false })).toHaveLength(
      1,
    );
    expect(screen.getAllByText(label, HIDDEN)).toHaveLength(2);
  }
  expect(
    screen.getByTestId("segment-ink-diary", HIDDEN).props.accessibilityElementsHidden,
  ).toBe(true);
  expect(
    screen.getByTestId("segment-ink-diary", HIDDEN).props.importantForAccessibility,
  ).toBe("no-hide-descendants");
  expect(
    screen.getByRole("button", { name: "Diary" }).props.accessibilityState,
  ).toMatchObject({ selected: true });
  await fireEvent.press(screen.getByRole("button", { name: "Recipes" }));
  await fireEvent.press(screen.getByRole("button", { name: "Diary" }));
  expect(onChange.mock.calls).toEqual([["recipes"], ["diary"]]);
});

test("on one line both writings shrink alike, as wide as their entry", async () => {
  await render(pages("diary", jest.fn(), { oneLine: true }));
  await measure();
  for (const page of PAGES) {
    for (const id of [`segment-ink-${page}`, `segment-ink-${page}-bare`]) {
      expect(screen.getByTestId(id, HIDDEN).props).toMatchObject({
        numberOfLines: 1,
        adjustsFontSizeToFit: true,
        minimumFontScale: ONE_LINE_MIN_SCALE,
      });
    }
    expect(ink(page).paddingHorizontal).toBe(bare(page).paddingHorizontal);
  }
});

test("a choice in a form keeps the grey pill in the look: the yellow is for pages", async () => {
  await render(pages("plan", jest.fn(), { pageTabs: false }));
  await measure();
  expect(pill().backgroundColor).toBe(color.surfaceRaised);
  expect(pill().borderColor).toBe(color.borderStrong);
  expect(screen.queryByTestId("segment-ink-plan", HIDDEN)).toBeNull();
  expect(screen.getByText("My plan")).toHaveStyle({ color: color.text });
});

test("off, a track of pages is drawn exactly as every other track", async () => {
  turnLook(false);
  const asked = await render(pages("plan"));
  await measure();
  expect(pill().backgroundColor).toBe(color.surfaceRaised);
  expect(pill().borderColor).toBe(color.borderStrong);
  expect(screen.queryByTestId("segment-ink-plan", HIDDEN)).toBeNull();
  const withProp = JSON.stringify(screen.toJSON());
  await asked.unmount();

  await render(pages("plan", jest.fn(), { pageTabs: false }));
  await measure();
  expect(JSON.stringify(screen.toJSON())).toBe(withProp);
});
