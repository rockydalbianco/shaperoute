import {
  POST_GROUNDS,
  POST_INK_CONTRAST,
  POST_LINE_CONTRAST,
  groundHex,
  inkOf,
  lineHex,
  linesOn,
} from "../share/postStyle";
import { DAY, NIGHT } from "../share/videoStyle";
import {
  color,
  contrastOf,
  shareColour,
  shareDay,
  shareNight,
  videoLine,
} from "./tokens";

// The colours of a shared post (TASK-529, ADR-0425): the picture is seen
// on any phone, in the sun too. The words keep 4.5:1 on every ground; every
// line a ground offers keeps 3:1 on it.

test.each(POST_GROUNDS)("on «%s» the words read at 4.5:1", (ground) => {
  expect(contrastOf(inkOf(ground), groundHex(ground))).toBeGreaterThanOrEqual(
    POST_INK_CONTRAST,
  );
});

test.each(POST_GROUNDS)("on «%s» every line offered is seen at 3:1", (ground) => {
  const lines = linesOn(ground);
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) {
    expect(contrastOf(lineHex(line, ground), groundHex(ground))).toBeGreaterThanOrEqual(
      POST_LINE_CONTRAST,
    );
  }
});

test("on «Night» and on «Day» every colour of the line can be chosen", () => {
  expect(linesOn("night")).toEqual([
    "yellow",
    "orange",
    "pink",
    "purple",
    "blue",
    "lightBlue",
    "green",
    "white",
  ]);
  expect(linesOn("day")).toEqual([
    "yellow",
    "orange",
    "pink",
    "purple",
    "blue",
    "lightBlue",
    "green",
    "black",
  ]);
});

test("the yellow is the brand's, and «Night» and «Day» are the video's grounds", () => {
  expect(shareColour.yellow.vivid).toBe(color.accent);
  expect(shareNight).toEqual({ ground: NIGHT.background, ink: NIGHT.text });
  expect(shareDay).toEqual({ ground: DAY.background, ink: DAY.text });
});

test("the video's line colours are the post's", () => {
  expect(videoLine).toEqual({
    lightBlue: shareColour.lightBlue.vivid,
    pink: shareColour.pink.vivid,
    green: shareColour.green.vivid,
    white: shareColour.white.vivid,
  });
});
