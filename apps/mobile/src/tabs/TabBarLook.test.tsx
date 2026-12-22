/**
 * The tab bar in the black-and-yellow look (TASK-666 part F1, ADR-0485):
 * the capsule behind the tab on screen is the yellow and the sign over it
 * the dark that reads on it. Only the colours change: the capsule's place
 * and size, the tabs, their roles and what a touch does are today's. The
 * sign follows the capsule, so a dark sign never stands on the dark bar.
 * Off, the bar is as it was: `TabBarGlass`, `TabBarMotion`, `TabBarStill`
 * and `TabFacesBright` hold.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Animated, Dimensions, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { color, glass, motion, type Palette, paletteIn } from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { runAnimationsOnJs } from "../ui/animationsOnJs.testing";
import { contrastOf } from "../ui/tint";
import { type GlassMode, useGlassMode } from "../ui/useGlassMode";
import { useReduceMotion } from "../ui/useReduceMotion";
import {
  type BarTab,
  TAB_BAR_INSET,
  TAB_CAPSULE_HEIGHT,
  TAB_CAPSULE_WIDTH,
  TAB_ICON_SIZE,
  TabBar,
  tabCapsuleX,
} from "./TabBar";
import {
  TAB_LOOK,
  tabCoverRange,
  tabLookColours,
  useTabSign,
  useTabSignLit,
} from "./tabLook";

// The look on when the file is read, so the tokens are the look's; a test
// turns it off for what asks the switch while it draws.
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
jest.mock("../haptics/haptics", () => ({ selectionFeel: jest.fn() }));
jest.mock("../ui/useReduceMotion");
jest.mock("../ui/useGlassMode", () => ({
  ...jest.requireActual("../ui/useGlassMode"),
  useGlassMode: jest.fn(),
}));

const { turnLook } = jest.requireMock<{ turnLook: (on: boolean) => void }>(
  "../theme/blackYellow",
);
const reduceMotion = jest.mocked(useReduceMotion);
const glassMode = jest.mocked(useGlassMode);

/** A face of its own, as the profile's picture and the modes' icons are:
 * it shows what its bar tells it. */
function Probe({ selected, bright = false }: { selected: boolean; bright?: boolean }) {
  const ring = useTabSignLit();
  const sign = useTabSign(selected, bright);
  return (
    <View
      testID={`probe-${selected ? "on" : "off"}`}
      style={{ borderColor: ring, backgroundColor: sign }}
    />
  );
}

const FIVE: BarTab[] = [
  { title: "Feed", label: "Feed", icon: "house" },
  { title: "Draw", label: "Draw", icon: "pencil" },
  { title: "Messages", label: "Messages", icon: "send", count: 3 },
  { title: "Explore", label: "Explore", icon: "search" },
  { title: "Me", label: "Me", face: (selected) => <Probe selected={selected} /> },
];
/** The training mode's bar has four (ADR-0398). */
const FOUR = FIVE.slice(0, 4);
const ICONS = ["Feed", "Draw", "Messages", "Explore"] as const;

const WIDTH = Dimensions.get("window").width;
const FRAME = 16;
/** What a shape needs to be found, and what a sign needs to be read. */
const SHAPE = 3;
const WORDS = 4.5;

const slotOf = (count: number) => (WIDTH - 2 * TAB_BAR_INSET) / count;

/**
 * How much of the capsule is under a sign `tabs` tabs away from it, by
 * where their edges are: all of it while the sign is inside the capsule,
 * none once the capsule's edge has left it.
 */
function covered(tabs: number, count: number): number {
  const slot = slotOf(count);
  const full = (TAB_CAPSULE_WIDTH - TAB_ICON_SIZE) / 2 / slot;
  const none = (TAB_CAPSULE_WIDTH + TAB_ICON_SIZE) / 2 / slot;
  return Math.min(1, Math.max(0, (none - Math.abs(tabs)) / (none - full)));
}

type Look = {
  opacity: number;
  transform: Record<string, number>[];
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  tintColor?: string;
  width?: number;
  height?: number;
};

function look(testID: string): Look {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style) as Look;
}
function capsuleX(): number {
  return look("tab-capsule").transform[0].translateX;
}
/** The capsule's tab, as a number, read from where it is drawn. */
function capsuleAt(count: number): number {
  return (capsuleX() - tabCapsuleX(0, WIDTH, count)) / slotOf(count);
}

function bar(
  tabs: readonly BarTab[],
  page: number,
  onTab: (index: number) => void = jest.fn(),
  drag?: Animated.Value,
) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <TabBar tabs={tabs} page={page} onTab={onTab} drag={drag} />
    </SafeAreaProvider>
  );
}

async function frames(count: number, each?: () => void) {
  for (let i = 0; i < count; i += 1) {
    await act(() => jest.advanceTimersByTimeAsync(FRAME));
    each?.();
  }
}

/** Every sign of the bar is as dark as the capsule is under it. */
function signsFollowTheCapsule() {
  const at = capsuleAt(FIVE.length);
  ICONS.forEach((title, index) => {
    const under = covered(at - index, FIVE.length);
    expect(look(`tab-icon-on-${title}`).opacity).toBeCloseTo(under, 3);
    expect(look(`tab-icon-off-${title}`).opacity).toBeCloseTo(1 - under, 3);
  });
}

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

beforeEach(() => {
  turnLook(true);
  jest.useFakeTimers();
  runAnimationsOnJs();
  reduceMotion.mockReturnValue(false);
  glassMode.mockReturnValue("solid");
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test.each<GlassMode>(["solid", "contrast", "glass"])(
  "in %s the capsule behind the open tab is the yellow, in today's place and size",
  async (mode) => {
    glassMode.mockReturnValue(mode);
    await render(bar(FIVE, 1));
    const capsule = look("tab-capsule");
    expect(capsule.backgroundColor).toBe(TAB_LOOK.capsule);
    expect(capsule.borderColor).toBe(TAB_LOOK.edge);
    expect(capsule.borderWidth).toBe(1);
    // Only its colour changed.
    expect(capsule.width).toBe(TAB_CAPSULE_WIDTH);
    expect(capsule.height).toBe(TAB_CAPSULE_HEIGHT);
    expect(capsuleX()).toBeCloseTo(tabCapsuleX(1, WIDTH, FIVE.length), 3);
  },
);

test("with four tabs, as in the training mode, the capsule stands where it stood", async () => {
  await render(bar(FOUR, 2));
  expect(look("tab-capsule").backgroundColor).toBe(TAB_LOOK.capsule);
  expect(capsuleX()).toBeCloseTo(tabCapsuleX(2, WIDTH, FOUR.length), 3);
  expect(look("tab-icon-on-Messages").opacity).toBeCloseTo(1, 3);
  expect(look("tab-icon-on-Feed").opacity).toBeCloseTo(0, 3);
});

test("the sign of the open tab is the dark that reads on the yellow; the others are as they were", async () => {
  await render(bar(FIVE, 1));
  expect(look("tab-icon-on-Draw").tintColor).toBe(TAB_LOOK.sign);
  expect(look("tab-icon-on-Draw").opacity).toBeCloseTo(1, 3);
  expect(look("tab-icon-off-Draw").opacity).toBeCloseTo(0, 3);
  for (const title of ["Feed", "Messages", "Explore"]) {
    expect(look(`tab-icon-off-${title}`).tintColor).toBe(color.textMuted);
    expect(look(`tab-icon-off-${title}`).opacity).toBeCloseTo(1, 3);
    expect(look(`tab-icon-on-${title}`).opacity).toBeCloseTo(0, 3);
  }
});

test("the tabs, their roles and what a touch does are today's", async () => {
  const onTab = jest.fn();
  await render(bar(FIVE, 1, onTab));
  expect(screen.getAllByRole("tab")).toHaveLength(FIVE.length);
  expect(screen.getByRole("tab", { name: "Draw", selected: true })).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Feed", selected: false })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("tab", { name: "Explore" }));
  await frames(2);
  expect(onTab).toHaveBeenCalledWith(3);
  // The number that waits in a tab is still over its icon.
  expect(screen.getByText("3")).toBeOnTheScreen();
});

test("while the capsule glides, each sign is as dark as the yellow is under it", async () => {
  const { rerender } = await render(bar(FIVE, 0));
  signsFollowTheCapsule();

  // The page is the fourth at once; the capsule sets off from the first.
  await rerender(bar(FIVE, 3));
  const explore: number[] = [];
  await frames(60, () => {
    signsFollowTheCapsule();
    explore.push(look("tab-icon-on-Explore").opacity);
  });
  // The sign it goes to stayed light until the yellow came: never a dark
  // sign on the dark bar.
  expect(explore[0]).toBeCloseTo(0, 3);
  expect(explore[explore.length - 1]).toBeCloseTo(1, 3);
  expect(capsuleX()).toBeCloseTo(tabCapsuleX(3, WIDTH, FIVE.length), 3);
  expect(look("tab-icon-on-Feed").opacity).toBeCloseTo(0, 3);
});

test("under a finger sliding the pages the signs follow the capsule too", async () => {
  const drag = new Animated.Value(0);
  await render(bar(FIVE, 1, jest.fn(), drag));
  for (const slid of [0.05, 0.15, 0.3, 0.5, 0.75, 0.9, 1]) {
    await act(() => drag.setValue(slid));
    expect(capsuleAt(FIVE.length)).toBeCloseTo(1 + slid, 3);
    signsFollowTheCapsule();
  }
  // A whole page on: the next sign is the dark one, the one it left is not.
  expect(look("tab-icon-on-Messages").opacity).toBeCloseTo(1, 3);
  expect(look("tab-icon-on-Draw").opacity).toBeCloseTo(0, 3);
});

test("with «Reduce Motion» nothing slides: the sign turns dark with the capsule's fade", async () => {
  reduceMotion.mockReturnValue(true);
  const { rerender } = await render(bar(FIVE, 0));
  await rerender(bar(FIVE, 3));

  // The capsule is there at once and not shown yet: neither is the dark sign.
  expect(capsuleX()).toBeCloseTo(tabCapsuleX(3, WIDTH, FIVE.length), 3);
  expect(look("tab-capsule").opacity).toBe(0);
  expect(look("tab-icon-on-Explore").opacity).toBeCloseTo(0, 3);
  expect(look("tab-icon-off-Explore").opacity).toBeCloseTo(1, 3);
  // The tab it left has its light sign back at once.
  expect(look("tab-icon-on-Feed").opacity).toBeCloseTo(0, 3);

  await frames(Math.ceil(motion.pressMs / FRAME) + 2, () => {
    expect(look("tab-icon-on-Explore").opacity).toBeCloseTo(
      look("tab-capsule").opacity,
      3,
    );
  });
  expect(look("tab-capsule").opacity).toBe(1);
  expect(look("tab-icon-on-Explore").opacity).toBeCloseTo(1, 3);
});

test("a tab's own face is drawn off and on, and the one on is told the dark sign", async () => {
  const { rerender } = await render(bar(FIVE, 4));
  expect(look("tab-face-Me-on").opacity).toBeCloseTo(1, 3);
  expect(look("tab-face-Me-off").opacity).toBeCloseTo(0, 3);
  expect(look("probe-on").backgroundColor).toBe(TAB_LOOK.sign);
  expect(look("probe-on").borderColor).toBe(TAB_LOOK.sign);
  // The one off is as it was.
  expect(look("probe-off").backgroundColor).toBe(color.textFaint);

  await rerender(bar(FIVE, 0));
  await frames(60);
  expect(look("tab-face-Me-on").opacity).toBeCloseTo(0, 3);
  expect(look("tab-face-Me-off").opacity).toBeCloseTo(1, 3);
});

test("out of the look's bar a face keeps the text's colour for its sign", async () => {
  await render(
    <>
      <Probe selected />
      <Probe selected={false} />
    </>,
  );
  expect(look("probe-on").backgroundColor).toBe(color.text);
  expect(look("probe-on").borderColor).toBe(color.text);
  expect(look("probe-off").backgroundColor).toBe(color.textFaint);
});

test("off the screen, on the phone's real glass, a face's sign is the full text colour", async () => {
  await render(<Probe selected={false} bright />);
  expect(look("probe-off").backgroundColor).toBe(color.text);
});

/** `tabCoverRange` as `Animated` reads it, at `where`. */
function coverAt(where: number, index: number, count: number): number {
  const node = new Animated.Value(where).interpolate(
    tabCoverRange(index, count, 0.2, 0.6),
  );
  return (node as unknown as { __getValue: () => number }).__getValue();
}

test("the cover of a tab: all of it near, none far, and again a whole bar away", () => {
  // Inside the capsule.
  expect(coverAt(2, 2, 5)).toBe(1);
  expect(coverAt(2.2, 2, 5)).toBeCloseTo(1, 6);
  expect(coverAt(1.8, 2, 5)).toBeCloseTo(1, 6);
  // The capsule's edge is half way across the sign.
  expect(coverAt(2.4, 2, 5)).toBeCloseTo(0.5, 6);
  expect(coverAt(1.6, 2, 5)).toBeCloseTo(0.5, 6);
  // It has left it.
  expect(coverAt(2.6, 2, 5)).toBeCloseTo(0, 6);
  expect(coverAt(3, 2, 5)).toBe(0);
  expect(coverAt(0, 2, 5)).toBe(0);
  // Round the bar: the first tab from past the last, the last from before
  // the first.
  expect(coverAt(5, 0, 5)).toBe(1);
  expect(coverAt(-1, 4, 5)).toBe(1);
  expect(coverAt(4.6, 0, 5)).toBeCloseTo(0.5, 6);
});

test("the ranges go onwards, as `Animated` asks, and a bar of one tab is always under it", () => {
  for (const count of [2, 3, 4, 5]) {
    for (let index = 0; index < count; index += 1) {
      const { inputRange, outputRange } = tabCoverRange(index, count, 0.2, 0.6);
      expect(outputRange).toHaveLength(inputRange.length);
      for (let i = 1; i < inputRange.length; i += 1) {
        expect(inputRange[i]).toBeGreaterThanOrEqual(inputRange[i - 1]);
      }
    }
  }
  expect(tabCoverRange(0, 1, 0.2, 0.6).outputRange).toEqual([1, 1]);
  // A capsule wider than half the bar: no room to tell near from far.
  expect(tabCoverRange(0, 2, 0.4, 1.2).outputRange).toEqual([1, 1]);
});

test.each(EVERY)(
  "%s at step %i: the capsule is found on the bar and its sign is read",
  (_shown, _step, c: Palette) => {
    const { capsule, edge, sign } = tabLookColours(c);
    expect(contrastOf(sign, capsule)).toBeGreaterThanOrEqual(WORDS);
    // By its yellow where that stands out, by its dark edge where it does not.
    for (const under of [c.background, c.surface]) {
      expect(
        Math.max(contrastOf(capsule, under), contrastOf(edge, under)),
      ).toBeGreaterThanOrEqual(SHAPE);
    }
  },
);

test.each(EVERY)(
  "%s at step %i: the red number that waits in a tab is still found and read over the yellow",
  (_shown, _step, c: Palette) => {
    const { capsule } = tabLookColours(c);
    // The red itself stands out of the yellow; its ring, the page's colour,
    // adds to it in the dark tone.
    expect(contrastOf(c.badge, capsule)).toBeGreaterThanOrEqual(SHAPE);
    expect(contrastOf(c.onBadge, c.badge)).toBeGreaterThanOrEqual(WORDS);
  },
);

test("the text's colour would not read on the yellow in the dark tone: why every sign turns dark", () => {
  const dark = paletteIn({ ...DEFAULT_TONE, tone: "dark" }, true);
  expect(contrastOf(dark.text, tabLookColours(dark).capsule)).toBeLessThan(SHAPE);
});

test.each<[GlassMode, string]>([
  ["solid", color.surfaceRaised],
  ["glass", glass.selected],
])("with the look off, in %s the bar is as it was", async (mode, capsule) => {
  turnLook(false);
  glassMode.mockReturnValue(mode);
  await render(bar(FIVE, 4));
  expect(look("tab-capsule").backgroundColor).toBe(capsule);
  expect(look("tab-capsule").borderWidth).toBeUndefined();
  expect(look("tab-icon-on-Feed").tintColor).toBe(color.text);
  // A face is drawn once, as its tab is.
  expect(screen.queryByTestId("tab-face-Me-on")).toBeNull();
  expect(screen.queryByTestId("probe-off")).toBeNull();
  expect(look("probe-on").backgroundColor).toBe(color.text);
});
