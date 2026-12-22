/**
 * The tabs of «Feed» in the black-and-yellow look (TASK-666 part C2,
 * ADR-0485): the names on the page, the open one bold with a yellow line
 * under it. Off, the tabs are the app's `Segmented`, as `FeedTabs.test.tsx`
 * holds.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { saveLanguageChoice } from "../i18n/language";
import {
  font,
  fontWeight,
  MIN_TAP_SIZE,
  type Palette,
  paletteIn,
  tone,
} from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, type Tone, TONES } from "../theme/tone";
import { GLOW_SHARE } from "../ui/Glow";
import { contrastOf, tintOver } from "../ui/tint";
import { FeedTabs } from "./FeedTabs";
import { FeedTabsLine, TAB_LINE, tabLineColours } from "./FeedTabsLine";

// The look on, for this file: the tokens, and the pieces that ask the switch.
jest.mock("../theme/blackYellow", () => ({ BLACK_YELLOW_ON: true }));

afterEach(() => saveLanguageChoice("en"));

const OPTIONS = [
  { value: "all", label: "All" },
  { value: "following", label: "Following" },
  { value: "style", label: "Style" },
] as const;

type Choice = (typeof OPTIONS)[number]["value"];

/** The look's colours in the tone the tests run in. */
const LOOK = tabLineColours(paletteIn(tone, true));

function at(shown: Tone, step: number): Palette {
  return paletteIn({ ...DEFAULT_TONE, tone: shown, [shown]: step }, true);
}

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);
const EVERY = TONES.flatMap((shown) =>
  STEPS.map((step) => [shown, step, at(shown, step)] as const),
);
const DARK = EVERY.filter(([shown]) => shown === "dark");

const look = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style);

async function tabs(value: Choice, onChange: (value: Choice) => void = () => {}) {
  await render(<FeedTabsLine options={OPTIONS} value={value} onChange={onChange} />);
}

test("each tab is a button, the open one said to the screen reader", async () => {
  await tabs("following");
  // The roles and the names of the app's `Segmented`, which these replace.
  expect(
    screen.getByRole("button", { name: "Following", selected: true }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "All", selected: false }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "Style", selected: false }),
  ).toBeOnTheScreen();
  expect(screen.getAllByRole("button")).toHaveLength(OPTIONS.length);
});

test("a tab chooses itself, and the open one touched again still answers", async () => {
  const onChange = jest.fn();
  await tabs("all", onChange);
  await fireEvent.press(screen.getByText("Following"));
  expect(onChange).toHaveBeenLastCalledWith("following");
  await fireEvent.press(screen.getByText("All"));
  expect(onChange).toHaveBeenLastCalledWith("all");
  expect(onChange).toHaveBeenCalledTimes(2);
});

test("the open tab is bold with the yellow line under it, the others quiet", async () => {
  await tabs("all");
  expect(screen.getByText("All")).toHaveStyle({
    fontSize: font.body.fontSize,
    fontWeight: fontWeight.bold,
    color: LOOK.open,
  });
  expect(look("feed-tab-all-line")).toMatchObject({
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: TAB_LINE,
    backgroundColor: LOOK.line,
  });
  for (const other of ["Following", "Style"]) {
    expect(screen.getByText(other)).toHaveStyle({
      fontWeight: fontWeight.medium,
      color: LOOK.other,
    });
  }
  expect(screen.queryByTestId("feed-tab-following-line")).toBeNull();
  expect(screen.queryByTestId("feed-tab-style-line")).toBeNull();
});

test("the line moves with the choice: one line, under the open tab", async () => {
  await tabs("following");
  expect(screen.getByTestId("feed-tab-following-line")).toBeOnTheScreen();
  expect(screen.queryByTestId("feed-tab-all-line")).toBeNull();
});

test("no track and no pill: the names stand on the page", async () => {
  await tabs("all");
  expect(screen.queryByTestId("segmented")).toBeNull();
  expect(screen.queryByTestId("segment-pill")).toBeNull();
  expect(look("feed-tabs-line").backgroundColor).toBeUndefined();
  for (const option of OPTIONS) {
    expect(look(`feed-tab-${option.value}`).backgroundColor).toBeUndefined();
  }
});

test("a tab is as wide and as high as a finger needs, its name on one line", async () => {
  await tabs("all");
  for (const option of OPTIONS) {
    expect(look(`feed-tab-${option.value}`)).toMatchObject({
      minWidth: MIN_TAP_SIZE,
      minHeight: MIN_TAP_SIZE,
    });
    expect(screen.getByText(option.label).props.numberOfLines).toBe(1);
  }
});

test("the row takes the bar's width, as the track did: «+» stays at the end", async () => {
  await tabs("all");
  expect(look("feed-tabs-line")).toMatchObject({ flex: 1, flexDirection: "row" });
});

test.each(DARK)("%s at step %i: the line is the brand yellow", (_shown, _step, c) => {
  expect(tabLineColours(c).line).toBe(c.accent);
});

test.each(EVERY)(
  "%s at step %i: the names read and the line is found, on the page and on its glow",
  (_shown, _step, c) => {
    const { open, other, line } = tabLineColours(c);
    // The Feed's glow at its strongest is behind the tabs (`ui/Glow`).
    const glow = tintOver(c.section.feed, c.background, GLOW_SHARE);
    for (const under of [c.background, glow]) {
      expect(contrastOf(open, under)).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(other, under)).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(line, under)).toBeGreaterThanOrEqual(3);
    }
  },
);

// Through the Feed's own tabs, with the look on.

test("with the look on the tabs of «Feed» are these, with their names", async () => {
  const onChoose = jest.fn();
  await render(<FeedTabs tab="following" onChoose={onChoose} />);
  expect(screen.getByTestId("feed-tabs-line")).toBeOnTheScreen();
  expect(screen.queryByTestId("segmented")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Following", selected: true }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "All", selected: false }),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("feed-tab-following-line")).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("All"));
  expect(onChoose).toHaveBeenCalledWith("all");
});

test("the tabs shown are the ones the page asks for, in its language", async () => {
  saveLanguageChoice("it");
  await render(<FeedTabs tab="all" onChoose={() => {}} style />);
  expect(screen.getAllByRole("button")).toHaveLength(3);
  expect(
    screen.getByRole("button", { name: "Tutti", selected: true }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "Seguiti", selected: false }),
  ).toBeOnTheScreen();
});

test("without an account's «Following» there is «All» alone", async () => {
  await render(<FeedTabs tab="all" onChoose={() => {}} following={false} />);
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.getByRole("button", { name: "All", selected: true })).toBeOnTheScreen();
});
