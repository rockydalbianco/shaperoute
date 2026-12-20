import type { LatLon } from "@shaperoute/shared-types";
import { act, renderHook } from "@testing-library/react-native";

import { measuredWith, rulerLabel, rulerMetres, rulerOnMap, useRuler } from "./ruler";

// The ruler of «Draw on the map» (TASK-347 part E4): two taps, the distance
// between them as the crow flies, a third tap starts again.

const TRENTO: LatLon = [46.07, 11.12];
/** 0.01° of latitude north of Trento: about 1112 m. */
const NORTH: LatLon = [46.08, 11.12];
const FAR: LatLon = [46.17, 11.12];

test("two taps are the two ends, a third starts again", () => {
  const one = measuredWith([], TRENTO);
  expect(one).toEqual([TRENTO]);
  const two = measuredWith(one, NORTH);
  expect(two).toEqual([TRENTO, NORTH]);
  expect(measuredWith(two, FAR)).toEqual([FAR]);
});

test("the distance as the crow flies, only with both ends", () => {
  expect(rulerMetres([])).toBeNull();
  expect(rulerMetres([TRENTO])).toBeNull();
  expect(rulerMetres([TRENTO, NORTH])).toBeCloseTo(1112, -1);
});

test("two decimals under one unit, one from there, in the app's units", () => {
  expect(rulerLabel(350, "km")).toBe("0.35 km");
  expect(rulerLabel(4237, "km")).toBe("4.2 km");
  expect(rulerLabel(20_278, "mi")).toBe("12.6 mi");
  expect(rulerLabel(800, "mi")).toBe("0.50 mi");
});

test("on the map: the first point alone, then the line with its distance", () => {
  expect(rulerOnMap([], "km")).toBeNull();
  expect(rulerOnMap([TRENTO], "km")).toEqual({ points: [TRENTO], label: null });
  expect(rulerOnMap([TRENTO, NORTH], "km")).toEqual({
    points: [TRENTO, NORTH],
    label: "1.1 km",
  });
});

test("the hook keeps the taps and clears them", async () => {
  const { result } = await renderHook(() => useRuler());
  expect(result.current.points).toEqual([]);
  await act(async () => result.current.tap(TRENTO));
  await act(async () => result.current.tap(NORTH));
  expect(result.current.points).toEqual([TRENTO, NORTH]);
  await act(async () => result.current.tap(FAR));
  expect(result.current.points).toEqual([FAR]);
  await act(async () => result.current.clear());
  expect(result.current.points).toEqual([]);
});
