import type { LatLon } from "@shaperoute/shared-types";
import { act, renderHook } from "@testing-library/react-native";

import { metresBetween } from "../map/coordinates";
import type { Drawing } from "./edit";
import { onMap } from "./figure";
import { fromPlane } from "./plane";
import { isTapped } from "./tapped";
import { type MapCanvasOptions, useMapCanvas } from "./useMapCanvas";

/** «Draw on the map» with a line tapped point by point (TASK-347 part E2):
 * the map page is told which lines move a corner alone, and a corner held
 * and dragged leaves the line tapped. */

jest.mock("../api/imageOutlines", () => ({ requestImageOutline: jest.fn() }));
jest.mock("../api/strokeMatches", () => ({
  ...jest.requireActual<typeof import("../api/strokeMatches")>("../api/strokeMatches"),
  strokeMatchesOnServer: jest.fn(async () => true),
}));
jest.mock("../engine/matchOnPhone", () => ({
  ...jest.requireActual<typeof import("../engine/matchOnPhone")>(
    "../engine/matchOnPhone",
  ),
  matchStroke: jest.fn(async () => ({ kind: "none" })),
}));

const TRENTO: LatLon = [46.0671, 11.1214];
const MIDDLE: LatLon = [46.07, 11.13];
const PX_M = 2;
const TAPS: LatLon[] = [
  fromPlane(MIDDLE, [0, 0]),
  fromPlane(MIDDLE, [500, 0]),
  fromPlane(MIDDLE, [500, 500]),
];

function setUp(options: Partial<MapCanvasOptions> = {}) {
  return renderHook(() =>
    useMapCanvas({
      apiUrl: "http://api.test",
      penUp: true,
      activity: "running",
      limitsM: [1000, 21_000],
      distanceM: 5000,
      start: TRENTO,
      ...options,
    }),
  );
}

async function tapL() {
  const view = await setUp();
  await act(async () => view.result.current.setMode("line"));
  for (const tap of TAPS) {
    await act(async () =>
      view.result.current.onCanvas({ type: "drawn", line: [tap], metresPerPx: PX_M }),
    );
  }
  await act(async () => view.result.current.setMode("move"));
  return view;
}

test("a tapped line is told to the page as cornered; the ring of an open line is not", async () => {
  const { result } = await tapL();
  expect(result.current.canvas.bendable).toEqual([1]);
  expect(result.current.canvas.cornered).toEqual([1]);
});

test("its corner held and dragged moves alone, and the line stays tapped", async () => {
  const { result } = await tapL();
  const to = fromPlane(MIDDLE, [560, -40]);
  await act(async () =>
    result.current.onCanvas({ type: "bent", from: TAPS[1], to, metresPerPx: PX_M }),
  );
  const placed = result.current.placed;
  if (placed === null) throw new Error("no figure");
  const [line] = (placed.figure as Drawing).details;
  expect(isTapped(line)).toBe(true);
  const [first, corner, last] = line.map((point) => onMap(placed, point));
  expect(metresBetween(corner, to)).toBeLessThan(1);
  expect(metresBetween(first, TAPS[0])).toBeLessThan(1);
  expect(metresBetween(last, TAPS[2])).toBeLessThan(1);
  expect(result.current.canvas.cornered).toEqual([1]);
});

test("a finger's line is bendable, never cornered", async () => {
  const { result } = await setUp();
  const line = Array.from({ length: 60 }, (_, i) => fromPlane(MIDDLE, [i * 10, 0]));
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line, metresPerPx: PX_M }),
  );
  await act(async () => result.current.setMode("move"));
  expect(result.current.canvas.bendable.length).toBeGreaterThan(0);
  expect(result.current.canvas.cornered).toEqual([]);
});
