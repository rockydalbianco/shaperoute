import type { ImageRouteRequest, LatLon, RouteRequest } from "@shaperoute/shared-types";
import shapeAnchored from "@shaperoute/shared-types/fixtures/route-request-shape-anchored.json";

import { isImageRequest } from "../api/routes";
import { metresBetween } from "../map/coordinates";
import { SAMPLE_PICTURES } from "../route/samplePictures";
import { anchorable, canvasRequest, piecesRequest } from "./canvasRequest";
import { newDrawing } from "./drawing";
import { type Figure, type Placed, placeAt } from "./figure";
import { fromPlane } from "./plane";
import { figureOf } from "./resultFigure";

/** «Draw route» for the figures of part D (TASK-347, ADR-0300): a shape of
 * the catalogue, a ready-made picture and pieces of them, asked anchored
 * where they are on the map; a photo stays free until part E. */

const TRENTO: LatLon = [46.0671, 11.1214];

function placement(request: unknown): unknown {
  return (request as { placement?: unknown }).placement;
}

function asImage(request: ReturnType<typeof canvasRequest>): ImageRouteRequest {
  if (!isImageRequest(request) || request.pen_up) {
    throw new Error("not an image request");
  }
  return request;
}

function asShape(request: ReturnType<typeof canvasRequest>): RouteRequest {
  if (isImageRequest(request)) {
    throw new Error("an image request");
  }
  return request;
}

const PHOTO: Figure = {
  kind: "picture",
  outline: [
    [-1, -0.8],
    [1, -0.8],
    [0, 1],
    [-1, -0.8],
  ],
  strokes: [],
};

function drawn(middle: LatLon): Placed {
  const line = Array.from({ length: 120 }, (_, i) => {
    const a = (2 * Math.PI * 0.97 * i) / 119;
    return fromPlane(middle, [400 * Math.cos(a), 400 * Math.sin(a)]);
  });
  const made = newDrawing(line);
  if (made === null || !("placed" in made)) {
    throw new Error("no drawing");
  }
  return made.placed;
}

test("drawings, shapes and ready-made pictures may be anchored, a photo not yet", () => {
  const sample = figureOf({ kind: "picture", sample: SAMPLE_PICTURES[0] });
  expect(anchorable(sample)).toBe(true);
  expect(anchorable({ kind: "shape", shape: "heart" })).toBe(true);
  expect(anchorable(drawn(TRENTO).figure)).toBe(true);
  expect(anchorable(PHOTO)).toBe(false);
});

test("a shape of the catalogue is asked by its name, anchored where it is", () => {
  const heart = placeAt({ kind: "shape", shape: "heart" }, TRENTO, 5000);
  const free = asShape(canvasRequest(heart, false, "running", "km"));
  const anchored = asShape(canvasRequest(heart, false, "running", "km", true));
  // Only where it goes changes: the same name, start and distance, no magnet.
  expect(anchored).toEqual({ ...free, placement: "anchored" });
  expect("fit" in anchored).toBe(false);
  // The body the API is shown to take as it is (test_anchored_shapes_from_the_map.py).
  expect(Object.keys(anchored).sort()).toEqual(Object.keys(shapeAnchored).sort());
  expect({ ...anchored, start: shapeAnchored.start }).toEqual(shapeAnchored);
  expect(metresBetween(anchored.start, shapeAnchored.start as LatLon)).toBeLessThan(1);
});

test("a shape drawn with the pen up is anchored with it", () => {
  const cat = placeAt({ kind: "shape", shape: "cat" }, TRENTO, 6000);
  const anchored = asShape(canvasRequest(cat, true, "running", "km", true));
  expect(anchored).toMatchObject({ shape: "cat", pen_up: true, placement: "anchored" });
});

test("a shape turned on the map is asked by its outline, anchored too", () => {
  const heart: Placed = {
    ...placeAt({ kind: "shape", shape: "heart" }, TRENTO, 5000),
    turnDeg: 30,
  };
  const anchored = asImage(canvasRequest(heart, false, "running", "km", true));
  expect(anchored.placement).toBe("anchored");
  expect("placement" in canvasRequest(heart, false, "running", "km")).toBe(false);
});

test("a ready-made picture is anchored, a photo's outline stays free", () => {
  const sample = placeAt(
    figureOf({ kind: "picture", sample: SAMPLE_PICTURES[0] }),
    TRENTO,
    6000,
  );
  expect(placement(canvasRequest(sample, false, "running", "km", true))).toBe(
    "anchored",
  );
  const photo = placeAt(PHOTO, TRENTO, 6000);
  expect(placement(canvasRequest(photo, false, "running", "km", true))).toBeUndefined();
});

test("pieces are anchored together, unless one of them is a photo", () => {
  const heart = placeAt({ kind: "shape", shape: "heart" }, TRENTO, 3000);
  const hand = drawn(fromPlane(TRENTO, [1500, 0]));
  const both = asImage(piecesRequest([heart, hand], false, "running", "km", true));
  expect(both.placement).toBe("anchored");
  expect(
    placement(piecesRequest([heart, hand], false, "running", "km")),
  ).toBeUndefined();
  const photo = placeAt(PHOTO, fromPlane(TRENTO, [0, 1500]), 3000);
  expect(
    placement(piecesRequest([heart, photo], false, "running", "km", true)),
  ).toBeUndefined();
});
