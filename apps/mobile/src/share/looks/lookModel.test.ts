/**
 * The measures of the ready looks (TASK-699, ADR-0508): the words clear of
 * what Instagram lays over a Story, nothing over anything else, and colours
 * that read on any map or photo.
 */
import type { LatLon } from "@shaperoute/shared-types";

import { contrastOf } from "../../theme/tokens";
import { tintOver } from "../../ui/tint";
import type { PostRun } from "../postRun";
import {
  hasLooks,
  LOOK_COLOURS,
  LOOK_LINE,
  LOOK_RATIO,
  LOOK_SIZE,
  type LookFormat,
  lookFrame,
  lookLine,
  lookNumbers,
  SHARE_LOOKS,
  type ShareLook,
  splitUnit,
  STORY_CLEAR,
} from "./lookModel";
import { SHARE_LOOKS_ON } from "./shareLooksOn";

jest.mock("expo-file-system");

const WIDTHS = [216, 300, 361.5, 1080];
const FORMATS: readonly LookFormat[] = ["story", "post"];
const EACH: [ShareLook, LookFormat][] = SHARE_LOOKS.flatMap((look) =>
  FORMATS.map((format): [ShareLook, LookFormat] => [look, format]),
);

const TRACK: LatLon[] = [
  [46.06, 11.12],
  [46.07, 11.12],
  [46.07, 11.13],
];
const RUN: PostRun = {
  key: "run-1",
  title: "A heart over Trento",
  track: TRACK,
  distanceM: 5300,
  durationMs: 32 * 60_000,
};

test("the looks are off", () => {
  expect(SHARE_LOOKS_ON).toBe(false);
});

test("a Story is 9:16 and a post 4:5", () => {
  expect(LOOK_RATIO.story).toBeCloseTo(16 / 9);
  expect(LOOK_RATIO.post).toBeCloseTo(5 / 4);
});

/** The foot of the last words before the credit, as the picture lays them. */
function numbersEnd(look: ShareLook, width: number, top: number): number {
  switch (look) {
    case "night":
    case "yellow":
      return top + (LOOK_SIZE.label + LOOK_SIZE.value) * LOOK_LINE * width;
    case "photo":
      return top + LOOK_SIZE.distance * 1.05 * width;
    case "print":
      return top + (0.018 + 3 * LOOK_SIZE.caption * LOOK_LINE) * width;
  }
}

test.each(EACH)("%s as a %s: every part in its own place", (look, format) => {
  for (const width of WIDTHS) {
    const frame = lookFrame(look, format, width);
    const { drawing } = frame;
    const headEnd = frame.headTop + LOOK_SIZE.mark * width;
    const titleSize = look === "print" ? LOOK_SIZE.printTitle : LOOK_SIZE.title;
    // Two lines of title end over the drawing; the photo has none.
    const wordsEnd =
      look === "photo" ? headEnd : frame.titleTop + 2 * titleSize * LOOK_LINE * width;
    if (look === "night" || look === "yellow") {
      expect(headEnd).toBeLessThanOrEqual(frame.titleTop + 1);
    }
    expect(wordsEnd).toBeLessThanOrEqual(drawing.top + 1);
    expect(drawing.top + drawing.height).toBeLessThan(frame.numbersTop);
    const last =
      look === "photo"
        ? numbersEnd(look, width, frame.numbersTop)
        : frame.creditTop + LOOK_SIZE.credit * LOOK_LINE * width;
    if (look !== "photo") {
      expect(numbersEnd(look, width, frame.numbersTop)).toBeLessThanOrEqual(
        frame.creditTop + 1,
      );
    }
    // Clear of Instagram's own words, a point of rounding aside.
    const clear = format === "story" ? STORY_CLEAR : { top: 0.04, bottom: 0.03 };
    const first = look === "print" ? frame.titleTop : frame.headTop;
    expect(first).toBeGreaterThanOrEqual(frame.height * clear.top - 1);
    expect(last).toBeLessThanOrEqual(frame.height * (1 - clear.bottom) + 1);
  }
});

test.each(EACH)("%s as a %s: the veils cover the words, whole", (look, format) => {
  for (const width of WIDTHS) {
    const { top, bottom, numbersTop, headTop, height } = lookFrame(look, format, width);
    expect(top.whole.height).toBeGreaterThanOrEqual(
      headTop + LOOK_SIZE.mark * width - 1,
    );
    expect(top.fade.top).toBe(top.whole.top + top.whole.height);
    expect(bottom.whole.top).toBeLessThanOrEqual(numbersTop);
    expect(bottom.whole.top + bottom.whole.height).toBe(height);
    expect(bottom.fade.top + bottom.fade.height).toBe(bottom.whole.top);
  }
});

test.each(SHARE_LOOKS)("%s: words and line read on whatever is under", (look) => {
  const { ground, ink, muted, line, edge, veil } = LOOK_COLOURS[look];
  // The yellow has nothing under it, so no veil: its words are on the ground.
  const under = look === "yellow" ? 1 : veil;
  // The worst a map or a photo can be: as light or as dark as the words.
  const worst = tintOver(
    ground,
    contrastOf(ink, "#000000") > 10 ? "#FFFFFF" : "#000000",
    under,
  );
  // The mark, «@name», the title and the distance are large words.
  expect(contrastOf(ink, worst)).toBeGreaterThanOrEqual(4.5);
  // The small ones on the ground of the map's own look.
  expect(contrastOf(muted, ground)).toBeGreaterThanOrEqual(4.5);
  expect(contrastOf(line, edge)).toBeGreaterThanOrEqual(3);
});

test("only an activity with a line has the looks", () => {
  expect(hasLooks(RUN)).toBe(true);
  expect(lookLine(RUN)).toEqual(TRACK);
  expect(hasLooks({ ...RUN, activity: "gym" })).toBe(false);
  expect(hasLooks({ ...RUN, track: [[46, 11]] })).toBe(false);
});

test("the numbers are those chosen, in the post's order", () => {
  expect(lookNumbers(RUN).map(({ key }) => key)).toEqual(["distance", "time", "pace"]);
  expect(lookNumbers(RUN, ["time", "distance"]).map(({ key }) => key)).toEqual([
    "distance",
    "time",
  ]);
  expect(lookNumbers({ ...RUN, climbM: 84 }).map(({ key }) => key)).toContain("climb");
});

test("the large distance has its unit apart", () => {
  expect(splitUnit("5.30 km")).toEqual({ number: "5.30", unit: "km" });
  expect(splitUnit("32:10")).toEqual({ number: "32:10", unit: "" });
});
