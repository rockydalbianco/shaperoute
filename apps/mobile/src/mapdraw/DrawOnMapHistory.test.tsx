import type { LatLon } from "@shaperoute/shared-types";
import { act, render, renderHook, screen } from "@testing-library/react-native";

import { DrawOnMap } from "./DrawOnMap";
import type { HistoryState } from "./history";
import { fromPlane } from "./plane";
import { useMapCanvas } from "./useMapCanvas";

// «History» on «Draw on the map» (TASK-347 part E5): the steps of «Undo»
// with their tools, and «go back to» one, by «Redo».

jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { JPEG: "jpeg" },
  ImageManipulator: { manipulate: jest.fn() },
}));
jest.mock("../api/imageOutlines", () => ({ requestImageOutline: jest.fn() }));

const TRENTO: LatLon = [46.0671, 11.1214];
const MIDDLE: LatLon = [46.07, 11.13];

function panel(history?: HistoryState) {
  return (
    <DrawOnMap
      mode="draw"
      onMode={jest.fn()}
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
      distanceM={null}
      problem={null}
      onDraw={null}
      history={history}
    />
  );
}

test("«History» is by «Undo» and «Redo», faint with no step yet", async () => {
  const goTo = jest.fn();
  const { rerender } = await render(
    panel({ rows: [{ at: 0, tool: null, done: true, here: true }], goTo }),
  );
  expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "History" })).toBeDisabled();
  await rerender(
    panel({
      rows: [
        { at: 0, tool: null, done: true, here: false },
        { at: 1, tool: "draw", done: true, here: true },
      ],
      goTo,
    }),
  );
  expect(screen.getByRole("button", { name: "History" })).toBeEnabled();
});

test("without a history, no «History»", async () => {
  await render(panel());
  expect(screen.queryByRole("button", { name: "History" })).toBeNull();
});

/** A round line about `radius` metres wide around the middle of the map. */
function roundLine(radius: number): LatLon[] {
  return Array.from({ length: 120 }, (_, i) => {
    const a = (2 * Math.PI * 0.97 * i) / 119;
    return fromPlane(MIDDLE, [radius * Math.cos(a), radius * Math.sin(a)]);
  });
}

async function threeSteps() {
  const hook = await renderHook(() =>
    useMapCanvas({
      apiUrl: "http://api.test",
      penUp: true,
      activity: "running",
      limitsM: [1000, 21_000],
      distanceM: 5000,
      start: TRENTO,
    }),
  );
  const { result } = hook;
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: roundLine(800), metresPerPx: 2 }),
  );
  const drawing = result.current.placed;
  await act(async () => result.current.pick("heart"));
  const heart = result.current.placed;
  await act(async () => result.current.turnBy(15));
  return { ...hook, drawing, heart, turned: result.current.placed };
}

test("each step has the tool that made it", async () => {
  const { result } = await threeSteps();
  expect(result.current.history.rows.map((row) => row.tool)).toEqual([
    null,
    "draw",
    "shape",
    "turn",
  ]);
  expect(result.current.history.rows.map((row) => row.here)).toEqual([
    false,
    false,
    false,
    true,
  ]);
});

test("back to the first step, then forward to the last again", async () => {
  const { result, drawing, turned } = await threeSteps();
  await act(async () => result.current.history.goTo(1));
  expect(result.current.placed).toEqual(drawing);
  expect(result.current.canUndo).toBe(true);
  expect(result.current.canRedo).toBe(true);
  expect(result.current.history.rows.map((row) => row.done)).toEqual([
    true,
    true,
    false,
    false,
  ]);
  await act(async () => result.current.history.goTo(3));
  expect(result.current.placed).toEqual(turned);
  expect(result.current.canRedo).toBe(false);
});

test("going back is as many «Undo»; «Redo» goes forward from there", async () => {
  const { result, heart } = await threeSteps();
  await act(async () => result.current.history.goTo(0));
  expect(result.current.placed).toBeNull();
  expect(result.current.canUndo).toBe(false);
  await act(async () => result.current.redo());
  await act(async () => result.current.redo());
  expect(result.current.placed).toEqual(heart);
  await act(async () => result.current.undo());
  expect(result.current.history.rows.find((row) => row.here)?.at).toBe(1);
});

test("a new change after going back forgets the steps after it", async () => {
  const { result } = await threeSteps();
  await act(async () => result.current.history.goTo(1));
  await act(async () => result.current.clear());
  expect(result.current.placed).toBeNull();
  expect(result.current.canRedo).toBe(false);
  expect(result.current.history.rows.map((row) => row.tool)).toEqual([
    null,
    "draw",
    "clear",
  ]);
});
