/**
 * The guide's figure over the whole screen (TASK-636 part A): two fingers
 * enlarge it, one moves it once enlarged, two quick touches enlarge it or
 * put it back; «Pause» and «Slow motion» reach the figure; with «Reduce
 * Motion» only the zoom is left.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import {
  clampOffset,
  clampZoom,
  DOUBLE_TAP_MS,
  DOUBLE_TAP_ZOOM,
  FigureZoom,
  MAX_ZOOM,
  SLOW_SPEED,
  ZoomGesture,
} from "./FigureZoom";
import { centreShift } from "./figureBounds";
import { MOVES } from "./moves";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The figure's own clock is `ExerciseFigure`'s to test: here, what it is told.
jest.mock("./ExerciseFigure", () => {
  const { View: Box } = jest.requireActual("react-native");
  return {
    ExerciseFigure: (props: Record<string, unknown>) => (
      <Box testID={props.testID} figure={props} />
    ),
  };
});

afterEach(() => jest.restoreAllMocks());

function reduceMotion(on: boolean) {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(on);
}

const SIDE = 300;
/** The middle of the figure on the screen. */
const MID = { x: 200, y: 400 };

function at(x: number, y: number) {
  return { pageX: MID.x + x, pageY: MID.y + y };
}

/** A gesture on a figure of `SIDE`, nothing sprung: where it is told to go,
 * it is. */
function gestureAtRest(): ZoomGesture {
  const gesture = new ZoomGesture();
  gesture.place(SIDE, MID, true);
  return gesture;
}

function doubleTap(gesture: ZoomGesture, x: number, y: number, time: number) {
  gesture.touch([at(x, y)], time);
  gesture.release(time + 50);
  gesture.touch([at(x, y)], time + 150);
  gesture.release(time + 200);
}

test("the zoom stays between the figure's size and the most", () => {
  expect(clampZoom(0.4)).toBe(1);
  expect(clampZoom(2.5)).toBe(2.5);
  expect(clampZoom(9)).toBe(MAX_ZOOM);
});

test("an enlarged figure moves until its edge is the edge it had", () => {
  expect(clampOffset(50, 1, SIDE)).toBe(0);
  expect(clampOffset(50, 2, SIDE)).toBe(50);
  expect(clampOffset(400, 2, SIDE)).toBe(150);
  expect(clampOffset(-400, 2, SIDE)).toBe(-150);
});

test("two fingers apart enlarge the figure about its middle", () => {
  const gesture = gestureAtRest();
  gesture.touch([at(-50, 0), at(50, 0)], 0);
  gesture.touch([at(-100, 0), at(100, 0)], 16);
  expect(gesture.view).toEqual({ scale: 2, x: 0, y: 0 });
  // Further than the most: it stops there.
  gesture.touch([at(-400, 0), at(400, 0)], 32);
  expect(gesture.view.scale).toBe(MAX_ZOOM);
  // Together again, past its size: never smaller than at rest.
  gesture.touch([at(-5, 0), at(5, 0)], 48);
  expect(gesture.view).toEqual({ scale: 1, x: 0, y: 0 });
});

test("what is between the fingers stays between them", () => {
  const gesture = gestureAtRest();
  // Around a point 60 right of the middle, 30 under it.
  gesture.touch([at(40, 30), at(80, 30)], 0);
  gesture.touch([at(20, 30), at(100, 30)], 16);
  expect(gesture.view).toEqual({ scale: 2, x: -60, y: -30 });
});

test("one finger moves an enlarged figure, not one at rest", () => {
  const gesture = gestureAtRest();
  gesture.touch([at(0, 0)], 0);
  gesture.touch([at(80, 40)], 16);
  expect(gesture.view).toEqual({ scale: 1, x: 0, y: 0 });
  gesture.release(32);

  gesture.touch([at(-50, 0), at(50, 0)], 100);
  gesture.touch([at(-100, 0), at(100, 0)], 116);
  // One finger lifts: the other carries the figure from where it is.
  gesture.touch([at(100, 0)], 132);
  expect(gesture.view).toEqual({ scale: 2, x: 0, y: 0 });
  gesture.touch([at(140, -20)], 148);
  expect(gesture.view).toEqual({ scale: 2, x: 40, y: -20 });
  // No further than its edge.
  gesture.touch([at(900, -20)], 164);
  expect(gesture.view).toEqual({ scale: 2, x: 150, y: -20 });
});

test("two quick touches enlarge the figure there, two more put it back", () => {
  const gesture = gestureAtRest();
  doubleTap(gesture, 60, -40, 0);
  expect(gesture.view).toEqual({ scale: DOUBLE_TAP_ZOOM, x: -60, y: 40 });
  doubleTap(gesture, 0, 0, 1000);
  expect(gesture.view).toEqual({ scale: 1, x: 0, y: 0 });
});

test("two slow touches, a held one or a drag are not a double touch", () => {
  const gesture = gestureAtRest();
  gesture.touch([at(0, 0)], 0);
  gesture.release(50);
  gesture.touch([at(0, 0)], 50 + DOUBLE_TAP_MS + 100);
  gesture.release(50 + DOUBLE_TAP_MS + 150);
  expect(gesture.view.scale).toBe(1);

  const held = gestureAtRest();
  held.touch([at(0, 0)], 0);
  held.release(DOUBLE_TAP_MS + 1);
  held.touch([at(0, 0)], DOUBLE_TAP_MS + 100);
  held.release(DOUBLE_TAP_MS + 150);
  expect(held.view.scale).toBe(1);

  const dragged = gestureAtRest();
  dragged.touch([at(0, 0)], 0);
  dragged.touch([at(40, 0)], 16);
  dragged.release(50);
  dragged.touch([at(0, 0)], 150);
  dragged.release(200);
  expect(dragged.view.scale).toBe(1);
});

/** What the figure was last told. */
function figure(): Record<string, unknown> {
  return screen.getByTestId("figure-zoom-figure").props.figure;
}

async function open(onClose = jest.fn()) {
  await render(<FigureZoom move={MOVES.squat} title="Squat" onClose={onClose} />);
  await act(async () => {});
  await fireEvent(screen.getByTestId("figure-zoom-stage"), "layout", {
    nativeEvent: { layout: { x: 16, y: 100, width: 360, height: 500 } },
  });
  return onClose;
}

test("the figure fills the stage, under the exercise's name", async () => {
  reduceMotion(false);
  await open();
  expect(screen.getByRole("header", { name: "Squat" })).toBeOnTheScreen();
  expect(figure()).toMatchObject({
    move: MOVES.squat,
    size: 360,
    paused: false,
    speed: 1,
  });
});

test("what the move draws is in the middle of the stage, not its box", async () => {
  reduceMotion(false);
  await open();
  const [x, y] = centreShift(MOVES.squat, 360);
  expect(screen.getByTestId("figure-zoom-centre")).toHaveStyle({
    transform: [{ translateX: x }, { translateY: y }],
  });
});

test("«Pause» stops the figure and becomes «Resume»", async () => {
  reduceMotion(false);
  await open();
  await fireEvent.press(screen.getByLabelText("Pause"));
  expect(figure().paused).toBe(true);
  expect(screen.queryByLabelText("Pause")).toBeNull();
  await fireEvent.press(screen.getByLabelText("Resume"));
  expect(figure().paused).toBe(false);
});

test("«Slow motion» is a switch that halves the pace", async () => {
  reduceMotion(false);
  await open();
  const slow = screen.getByRole("switch", { name: "Slow motion" });
  expect(slow).not.toBeChecked();
  await fireEvent.press(slow);
  expect(figure().speed).toBe(SLOW_SPEED);
  expect(screen.getByRole("switch", { name: "Slow motion" })).toBeChecked();
  await fireEvent.press(screen.getByRole("switch", { name: "Slow motion" }));
  expect(figure().speed).toBe(1);
});

test("«Close» and Android's back close it", async () => {
  reduceMotion(false);
  const onClose = await open();
  await fireEvent.press(screen.getByLabelText("Close"));
  expect(onClose).toHaveBeenCalledTimes(1);
  await fireEvent(screen.getByTestId("figure-zoom"), "requestClose");
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("with «Reduce Motion» there is nothing to pause or slow down", async () => {
  reduceMotion(true);
  await open();
  expect(screen.getByTestId("figure-zoom-figure")).toBeOnTheScreen();
  expect(screen.queryByTestId("figure-zoom-pause")).toBeNull();
  expect(screen.queryByTestId("figure-zoom-slow")).toBeNull();
  expect(screen.getByLabelText("Close")).toBeOnTheScreen();
});

test("the stage tells the fingers to the gesture", async () => {
  reduceMotion(false);
  await open();
  const stage = screen.getByTestId("figure-zoom-stage");
  // The stage takes the touch, and keeps it from a scroll or a page under it.
  expect(stage.props.onStartShouldSetResponder({ nativeEvent: {} })).toBe(true);
  expect(stage.props.onResponderTerminationRequest({ nativeEvent: {} })).toBe(false);
});
