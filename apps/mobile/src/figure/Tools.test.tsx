import { render, screen } from "@testing-library/react-native";
import { StyleSheet, type ViewStyle } from "react-native";

import { figureColour, figureColoursOf } from "../theme/figureColours";
import { DEFAULT_TONE } from "../theme/tone";
import { BodyFigure } from "./BodyFigure";
import { BRIDGE_BALL } from "./bridgeBall";
import { BRIDGE_RING } from "./bridgeRing";
import { FOOTWORK } from "./footwork";
import { LEG_CIRCLES_STRAPS } from "./legCirclesStraps";
import { type Motion, tracksOf } from "./motion";
import { ROLL_UP } from "./rollUp";
import { SEATED_ROW } from "./seatedRow";

// TASK-676 part C3: the ring, the ball and the band, one View each.

const HIDDEN = { includeHiddenElements: true };
const styleOf = (id: string): ViewStyle =>
  StyleSheet.flatten(screen.getByTestId(id, HIDDEN).props.style as ViewStyle);

test("a ring is a line round nothing, a ball is full, a band is a thin line", async () => {
  await render(<BodyFigure pose={BRIDGE_RING} height={360} />);
  expect(styleOf("figure-ring").borderColor).toBe(figureColour.tool);
  expect(styleOf("figure-ring").backgroundColor).toBeUndefined();
  await screen.unmount();
  await render(<BodyFigure pose={BRIDGE_BALL} height={360} />);
  expect(styleOf("figure-ball").backgroundColor).toBe(figureColour.tool);
  await screen.unmount();
  await render(<BodyFigure pose={SEATED_ROW} height={360} />);
  const band = styleOf("figure-band");
  expect(band.backgroundColor).toBe(figureColour.tool);
  expect(Number(band.width)).toBeGreaterThan(10 * Number(band.height));
});

test("without a tool there is none", async () => {
  await render(<BodyFigure pose={ROLL_UP} height={360} />);
  for (const id of ["figure-ring", "figure-ball", "figure-band"]) {
    expect(screen.queryByTestId(id, HIDDEN)).toBeNull();
  }
});

test("a tool is never the yellow of what works, in light and in dark", () => {
  for (const tone of ["light", "dark"] as const) {
    const colours = figureColoursOf({ ...DEFAULT_TONE, tone });
    expect(colours.tool).not.toBe(colours.work);
    expect(colours.tool).not.toBe(colours.mat);
  }
});

test("the straps are two, one for each foot, and only with their post", async () => {
  await render(<BodyFigure pose={LEG_CIRCLES_STRAPS} height={360} />);
  expect(screen.getAllByTestId("figure-band", HIDDEN)).toHaveLength(2);
  const held = (motion: Motion) => tracksOf(motion).bands.length > 0;
  expect(held(LEG_CIRCLES_STRAPS)).toBe(LEG_CIRCLES_STRAPS.straps);
  expect(FOOTWORK.straps).toBeUndefined();
  expect(held(FOOTWORK)).toBe(false);
});
