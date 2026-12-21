import type { ImageRouteRequest, LatLon, RouteRequest } from "@shaperoute/shared-types";

import shapeAnchored from "@shaperoute/shared-types/fixtures/route-request-shape-anchored.json";

import { canvasRequest, piecesRequest } from "./canvasRequest";
import type { Placed } from "./figure";
import { DEFAULT_MAGNET, fitOf, MAGNETS } from "./magnet";

/** The magnet of «Draw on the map» (TASK-347 part E1, ADR-0300): three
 * positions, each a `fit` for the engine; «Roads», the one a drawing
 * starts with, asks as before. */

const TRENTO: LatLon = [46.0671, 11.1214];
const HEART: Placed = {
  figure: { kind: "shape", shape: "heart" },
  centre: TRENTO,
  unitM: 500,
};
const OUTLINE: [number, number][] = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [0.5, 0.5],
  [-0.5, 0.5],
  [-0.5, -0.5],
];
const SQUARE: Placed = {
  figure: { kind: "drawing", outline: OUTLINE, details: [] },
  centre: TRENTO,
  unitM: 400,
};

test("three positions, from tight to the wide band of before", () => {
  expect(MAGNETS).toEqual(["faithful", "normal", "roads"]);
  expect(DEFAULT_MAGNET).toBe("roads");
  expect(fitOf("faithful")).toBe(0.3);
  expect(fitOf("normal")).toBe(0.6);
  // The engine's default: nothing sent, the request as before.
  expect(fitOf("roads")).toBeUndefined();
});

test("an anchored figure carries the magnet; a free one never does", () => {
  const anchored = canvasRequest(SQUARE, true, "running", "km", true, 0.3);
  expect(anchored).toMatchObject({ placement: "anchored", fit: 0.3 });
  const free = canvasRequest(SQUARE, true, "running", "km", false, 0.3);
  expect((free as ImageRouteRequest).placement).toBeUndefined();
  expect("fit" in free).toBe(false);
  // A photo stays free whatever the magnet (the user's choice, part E).
  const photo: Placed = {
    ...SQUARE,
    figure: { kind: "picture", outline: OUTLINE, strokes: [] },
  };
  expect("fit" in canvasRequest(photo, true, "running", "km", true, 0.6)).toBe(false);
});

test("with «Roads» a shape asks exactly as before part E1", () => {
  const heart = canvasRequest(
    HEART,
    false,
    "running",
    "km",
    true,
    fitOf("roads"),
  ) as RouteRequest;
  expect("fit" in heart).toBe(false);
  expect(heart.placement).toBe(shapeAnchored.placement);
  const tight = canvasRequest(HEART, false, "running", "km", true, fitOf("faithful"));
  expect({ ...tight, fit: undefined }).toEqual({ ...heart, fit: undefined });
  expect((tight as RouteRequest).fit).toBe(0.3);
});

test("pieces anchored together carry the magnet too", () => {
  const two = piecesRequest([SQUARE, HEART], true, "running", "km", true, 0.6);
  expect(two).toMatchObject({ placement: "anchored", fit: 0.6 });
});
