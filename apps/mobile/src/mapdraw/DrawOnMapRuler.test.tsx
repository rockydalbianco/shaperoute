import type { LatLon } from "@shaperoute/shared-types";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react-native";

import type { CanvasMode } from "../map/messages";
import { DrawOnMap } from "./DrawOnMap";
import { useMapCanvas } from "./useMapCanvas";

// «Measure» on «Draw on the map» (TASK-347 part E4): the fifth tool, two
// taps and the distance as the crow flies on the map; the drawing and
// «Undo» stay as they were.

jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { JPEG: "jpeg" },
  ImageManipulator: { manipulate: jest.fn() },
}));
jest.mock("../api/imageOutlines", () => ({ requestImageOutline: jest.fn() }));

function panel(mode: CanvasMode, onMode: (mode: CanvasMode) => void = jest.fn()) {
  return (
    <DrawOnMap
      mode={mode}
      onMode={onMode}
      placed={null}
      onPick={jest.fn()}
      onSample={jest.fn()}
      photo={{ status: "none" }}
      onPhoto={jest.fn()}
      onUndo={jest.fn()}
      canUndo={false}
      onRedo={jest.fn()}
      canRedo={false}
      onClear={jest.fn()}
      distanceM={5000}
      problem={null}
      onDraw={null}
    />
  );
}

test("«Measure» is the fifth tool, after «Move»", async () => {
  const onMode = jest.fn();
  await render(panel("draw", onMode));
  const tools = ["Draw", "Line", "Erase", "Move", "Measure"].map((name) =>
    screen.getByRole("button", { name }),
  );
  expect(tools).toHaveLength(5);
  await fireEvent.press(screen.getByRole("button", { name: "Measure" }));
  expect(onMode).toHaveBeenCalledWith("measure");
});

test("with «Measure», the note says how the ruler works", async () => {
  await render(panel("measure"));
  expect(screen.getByRole("button", { name: "Measure" })).toBeSelected();
  expect(
    screen.getByText(
      "Tap two points to measure the distance as the crow flies. Tap again to start over.",
    ),
  ).toBeTruthy();
});

const TRENTO: LatLon = [46.07, 11.12];
const NORTH: LatLon = [46.08, 11.12];

async function canvasHook() {
  return renderHook(() =>
    useMapCanvas({
      apiUrl: "http://api.test",
      penUp: true,
      activity: "running",
      limitsM: [1000, 21_000],
      distanceM: 5000,
      start: TRENTO,
    }),
  );
}

const tap = (point: LatLon) => ({ type: "tapped" as const, point, metresPerPx: 2 });

test("two taps with «Measure»: the line on the map with its distance", async () => {
  const { result } = await canvasHook();
  await act(async () => result.current.setMode("measure"));
  expect(result.current.canvas.mode).toBe("measure");
  expect(result.current.canvas.ruler).toBeUndefined();
  await act(async () => result.current.onCanvas(tap(TRENTO)));
  expect(result.current.canvas.ruler).toEqual({ points: [TRENTO], label: null });
  await act(async () => result.current.onCanvas(tap(NORTH)));
  expect(result.current.canvas.ruler).toEqual({
    points: [TRENTO, NORTH],
    label: "1.1 km",
  });
  // The drawing and «Undo» are as they were.
  expect(result.current.placed).toBeNull();
  expect(result.current.canUndo).toBe(false);
});

test("another tool takes the ruler off; «Measure» again starts it afresh", async () => {
  const { result } = await canvasHook();
  await act(async () => result.current.setMode("measure"));
  await act(async () => result.current.onCanvas(tap(TRENTO)));
  await act(async () => result.current.onCanvas(tap(NORTH)));
  await act(async () => result.current.setMode("draw"));
  expect(result.current.canvas.ruler).toBeUndefined();
  await act(async () => result.current.setMode("measure"));
  expect(result.current.canvas.ruler).toBeUndefined();
});

test("a tap with another tool is no end of a ruler", async () => {
  const { result } = await canvasHook();
  await act(async () => result.current.setMode("move"));
  await act(async () => result.current.onCanvas(tap(TRENTO)));
  expect(result.current.canvas.ruler).toBeUndefined();
});
