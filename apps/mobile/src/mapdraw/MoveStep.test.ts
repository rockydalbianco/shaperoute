import type { LatLon } from "@shaperoute/shared-types";
import { act, renderHook } from "@testing-library/react-native";

import { fromPlane } from "./plane";
import { useMapCanvas } from "./useMapCanvas";

// Moving or sizing one figure on «Draw on the map» is a step of «Undo»
// (TASK-347 part E5, the user's choice): one for the gesture, given when
// the finger lifts, and «History» shows it as «Move».

jest.mock("../api/imageOutlines", () => ({ requestImageOutline: jest.fn() }));

const TRENTO: LatLon = [46.0671, 11.1214];
const MIDDLE: LatLon = [46.07, 11.13];

async function aHeart() {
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
  await act(async () =>
    hook.result.current.onCanvas({ type: "centre", point: MIDDLE }),
  );
  await act(async () => hook.result.current.pick("heart"));
  return hook;
}

const tools = (rows: { tool: string | null }[]) => rows.map((row) => row.tool);

test("a gesture moving and sizing the figure is one step, given when the finger lifts", async () => {
  const { result } = await aHeart();
  const heart = result.current.placed!;
  const to = fromPlane(MIDDLE, [800, 0]);
  // While the finger moves: nothing kept, no step.
  for (const factor of [1.2, 1.4, 1.5]) {
    await act(async () =>
      result.current.onCanvas({ type: "figure", centre: to, factor, done: false }),
    );
  }
  expect(result.current.placed).toBe(heart);
  expect(tools(result.current.history.rows)).toEqual([null, "shape"]);
  // The finger lifts: one step, «Move».
  await act(async () =>
    result.current.onCanvas({ type: "figure", centre: to, factor: 1.5, done: true }),
  );
  expect(result.current.placed?.centre).toEqual(to);
  expect(result.current.placed?.unitM).toBeCloseTo(heart.unitM * 1.5);
  expect(result.current.distanceM).toBeCloseTo(7500);
  expect(tools(result.current.history.rows)).toEqual([null, "shape", "move"]);
  expect(result.current.history.rows.at(-1)?.here).toBe(true);

  // «Undo» puts it back where and as big as it was; «Redo» moves it again.
  await act(async () => result.current.undo());
  expect(result.current.placed).toEqual(heart);
  expect(result.current.distanceM).toBeCloseTo(5000);
  await act(async () => result.current.redo());
  expect(result.current.placed?.centre).toEqual(to);
  expect(result.current.distanceM).toBeCloseTo(7500);
});

test("a gesture that leaves the figure where and as it was is no step", async () => {
  const { result } = await aHeart();
  const heart = result.current.placed!;
  await act(async () =>
    result.current.onCanvas({
      type: "figure",
      centre: heart.centre,
      factor: 1,
      done: true,
    }),
  );
  expect(result.current.placed).toBe(heart);
  expect(tools(result.current.history.rows)).toEqual([null, "shape"]);
});

test("two gestures are two steps, each taken back by «Undo»", async () => {
  const { result } = await aHeart();
  const heart = result.current.placed!;
  const east = fromPlane(MIDDLE, [500, 0]);
  await act(async () =>
    result.current.onCanvas({ type: "figure", centre: east, factor: 1, done: true }),
  );
  const moved = result.current.placed;
  await act(async () =>
    result.current.onCanvas({ type: "figure", centre: east, factor: 0.5, done: true }),
  );
  expect(result.current.distanceM).toBeCloseTo(2500);
  expect(tools(result.current.history.rows)).toEqual([null, "shape", "move", "move"]);
  await act(async () => result.current.undo());
  expect(result.current.placed).toEqual(moved);
  await act(async () => result.current.undo());
  expect(result.current.placed).toEqual(heart);
});
