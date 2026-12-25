import { render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { REACH } from "../stretch/poses";
import { figureColour } from "../theme/figureColours";
import { BodyFigure, unitIn } from "./BodyFigure";
import { bellySide } from "./BodyParts";
import { FOOTWORK } from "./footwork";
import { MOMENTS, type Motion, tracksOf } from "./motion";
import { ROLL_UP } from "./rollUp";
import { SIDE_KICK } from "./sideKick";
import { SINGLE_LEG_CIRCLES } from "./singleLegCircles";
import { SWIMMING } from "./swimming";

const ALL: readonly [string, Motion][] = [ROLL_UP, SIDE_KICK, FOOTWORK].map((m) => [
  m.id,
  m,
]);
// The figure is hidden from the screen readers: its words say the exercise.
const HIDDEN = { includeHiddenElements: true };
const HEIGHT = 300;

type Host = { props: { style?: unknown }; children: readonly (Host | string)[] };
type Style = Record<string, unknown>;

/** Every view under `node`, in the order they are drawn. */
function views(node: Host | string): Style[] {
  if (typeof node === "string") {
    return [];
  }
  return [
    (StyleSheet.flatten(node.props.style as object) ?? {}) as Style,
    ...node.children.flatMap(views),
  ];
}
const figure = () => screen.getByTestId("f", HIDDEN) as unknown as Host;
const isFilled = (style: Style, fill: string) =>
  style.backgroundColor === fill || style.borderLeftColor === fill;

test.each(ALL)(
  "%s takes the frame it is given and no empty view",
  async (_, motion) => {
    await render(<BodyFigure pose={motion} height={HEIGHT} testID="f" />);
    const [stage, canvas, ...parts] = views(figure());
    expect(stage).toMatchObject({ height: HEIGHT, alignSelf: "stretch" });
    expect(canvas.height).toBeLessThanOrEqual(HEIGHT + 1e-6);
    expect(canvas.width).toBeLessThanOrEqual(2 * REACH * HEIGHT + 1e-6);
    expect(parts.length).toBeGreaterThan(60);
    for (const part of parts) {
      if (part.position === "absolute" && part.width !== undefined) {
        expect(part.width).toBeGreaterThan(0);
        expect(part.height).toBeGreaterThan(0);
      }
    }
    expect(screen.queryByTestId("f")).toBeNull();
  },
);

test("the yellow is on the belly in Roll-up and on one thigh in the other two", async () => {
  for (const [, motion] of ALL) {
    const { unmount } = await render(
      <BodyFigure pose={motion} height={HEIGHT} testID="f" />,
    );
    const belly = screen.queryAllByTestId("figure-work-belly", HIDDEN);
    const thigh = screen.queryAllByTestId("figure-work-thigh", HIDDEN);
    expect([belly.length, thigh.length]).toEqual(motion === ROLL_UP ? [1, 0] : [0, 1]);
    // No yellow anywhere else, and none without its dark edge.
    const yellow = (node: Host) =>
      views(node).filter((s) => isFilled(s, figureColour.work)).length;
    const working = [...belly, ...thigh][0] as unknown as Host;
    expect(yellow(figure())).toBe(yellow(working));
    expect(views(working).some((s) => isFilled(s, figureColour.workEdge))).toBe(true);
    await unmount();
  }
});

test("the belly's yellow is on the front of the back, at every step", () => {
  const { back } = tracksOf(ROLL_UP);
  const middle = back[Math.floor(back.length / 2)];
  MOMENTS.forEach((_, i) => {
    // «Down» in the frame of a bone turned by `turn`, in the figure's plane.
    const turn = (middle.turn[i] * Math.PI) / 180;
    const side = bellySide(ROLL_UP.facing);
    const front = { x: side * Math.sin(turn), y: -side * Math.cos(turn) };
    // Lying, the front is up; sitting, it is towards the legs.
    expect(Math.max(front.x, front.y)).toBeGreaterThan(0.7);
  });
});

test("the back's yellow is on the other side from the belly's", async () => {
  await render(<BodyFigure pose={SWIMMING} height={HEIGHT} testID="f" />);
  expect(screen.queryByTestId("figure-work-belly", HIDDEN)).toBeNull();
  const back = screen.getByTestId("figure-work-back", HIDDEN) as unknown as Host;
  expect(views(back).some((s) => isFilled(s, figureColour.work))).toBe(true);
  expect(views(back).some((s) => isFilled(s, figureColour.workEdge))).toBe(true);
  // Face down, the back is up: above its bone, on a screen whose y goes down.
  const { turn } = tracksOf(SWIMMING).back[5];
  const side = -bellySide(SWIMMING.facing);
  expect(-side * Math.cos((turn[0] * Math.PI) / 180)).toBeGreaterThan(0.7);
});

test("only a leg that comes towards who looks is seen shorter", () => {
  const { legNear, legFar, armNear } = tracksOf(SINGLE_LEG_CIRCLES);
  expect(Math.min(...(legNear.thigh.long ?? []))).toBeGreaterThan(0.8);
  expect(Math.max(...(legNear.thigh.long ?? []))).toBeCloseTo(1);
  expect(legFar?.thigh.long).toBeUndefined();
  expect(armNear.upper.long).toBeUndefined();
});

test("the reformer is behind the whole body, and only where there is one", async () => {
  await render(<BodyFigure pose={FOOTWORK} height={HEIGHT} testID="f" />);
  const all = views(figure());
  const last = (fill: string) => all.map((s) => isFilled(s, fill)).lastIndexOf(true);
  const first = (fill: string) => all.findIndex((s) => isFilled(s, fill));
  expect(last(figureColour.metal)).toBeLessThan(first(figureColour.skinFar));
  expect(last(figureColour.mat)).toBeLessThan(first(figureColour.neck));
  await screen.unmount();
  await render(<BodyFigure pose={ROLL_UP} height={HEIGHT} testID="f" />);
  expect(screen.queryByTestId("figure-carriage", HIDDEN)).toBeNull();
  expect(
    within(screen.getByTestId("f", HIDDEN)).getByTestId("figure-mat", HIDDEN),
  ).toBeTruthy();
});

test("a pause, another pace or the other side does not draw it again", async () => {
  const drawn = jest.spyOn(jest.requireActual("./motion"), "tracksOf");
  const { rerender } = await render(
    <BodyFigure pose={ROLL_UP} height={HEIGHT} breathing testID="f" />,
  );
  const before = drawn.mock.calls.length;
  await rerender(<BodyFigure pose={ROLL_UP} height={HEIGHT} testID="f" />);
  await rerender(
    <BodyFigure pose={ROLL_UP} height={HEIGHT} breathing breathMs={5000} testID="f" />,
  );
  await rerender(<BodyFigure pose={ROLL_UP} height={HEIGHT} mirrored testID="f" />);
  expect(drawn.mock.calls.length).toBe(before);
  expect(views(figure())[1].transform).toEqual([{ scaleX: -1 }]);
  await rerender(<BodyFigure pose={SIDE_KICK} height={HEIGHT} testID="f" />);
  expect(drawn.mock.calls.length).toBeGreaterThan(before);
});

test("a tall box is held by the height, a wide one by the width", () => {
  expect(unitIn(300, { left: 0, right: 0.5, top: 2, bottom: 0 })).toBe(150);
  expect(unitIn(300, { left: 0, right: 2 * REACH * 2, top: 0.5, bottom: 0 })).toBe(150);
});
