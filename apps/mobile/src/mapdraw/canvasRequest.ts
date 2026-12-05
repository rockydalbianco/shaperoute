import type {
  Activity,
  ImageRouteRequest,
  OutlinePoint,
  RouteRequest,
} from "@shaperoute/shared-types";

import type { AnyRouteRequest } from "../api/routes";
import { shapeAsked } from "../route/penUpShapes";
import { nearestTenths, tenthsToM } from "../units/distanceInput";
import { appUnits, type Units } from "../units/units";
import { distanceOf, type Figure, type Placed, placedStart } from "./figure";
import { boxOf } from "./geometry";
import { joinedPieces } from "./pieces";
import { sentOutline } from "./sentOutline";
import { shownFigure, turnedLines, turnOf } from "./turn";

/**
 * «Draw route» on the map (TASK-281, ADR-0245): the request for the figure
 * where it is and as big as it is, without a new field in the contract. The
 * engine starts from the figure's first point, sizes the route by the
 * figure's distance, and may move it to find the roads: the very place is
 * TASK-282.
 */

/** A ten-thousandth of the frame, as the engine's outlines are written. */
const DECIMALS = 4;

/** Whether `figure` is asked with the pen up, as «Draw» would ask it. */
export function figureApart(
  figure: Figure,
  penUp: boolean,
  activity: Activity,
): boolean {
  return (
    figure.kind === "shape" && "pen_up" in shapeAsked(figure.shape, penUp, activity)
  );
}

function rounded(value: number): number {
  const kept = Math.round(value * 10 ** DECIMALS) / 10 ** DECIMALS;
  // −0 reads as 0 in JSON anyway; kept within the frame the API checks.
  return Math.min(1, Math.max(-1, kept)) || 0;
}

/**
 * The outline and the details of a drawing or a picture as an
 * `ImageOutline.points` and its `strokes`: centred and scaled together into
 * [-1, 1], y up. Scaling leaves the shape and its proportions as they are:
 * the size goes with `distance_m`. The outline is checked as it is sent
 * (TASK-382): where rounding makes two of its sides meet, the corners
 * between them are left out (`sentOutline`).
 */
export function framed(
  outline: readonly OutlinePoint[],
  strokes: readonly (readonly OutlinePoint[])[],
): { outline: OutlinePoint[]; strokes: OutlinePoint[][] } {
  const { size, middle } = boxOf([outline, ...strokes]);
  const half = size / 2;
  const to = ([x, y]: OutlinePoint): OutlinePoint => [
    rounded((x - middle[0]) / half),
    rounded((y - middle[1]) / half),
  ];
  const details = strokes.map((stroke) => stroke.map(to));
  return { outline: sentOutline(outline.map(to), details), strokes: details };
}

/** The framed outline of each figure at each angle, made once: the
 * requests for the same figure, moved or sized, share its arrays, and the
 * app knows a request by them (`sameRequest`). */
const FRAMED = new WeakMap<Figure, Map<number, ReturnType<typeof framed>>>();

/** The outlines of drawings asked for: a route of one is a «Drawing»,
 * where a photo's is an «Image» (TASK-320, TASK-331). */
const DRAWN = new WeakSet<OutlinePoint[]>();

/** Framed as it is on the map, turned `turnDeg` (TASK-402): the engine
 * starts from that angle. */
function framedOf(figure: Extract<Figure, { outline: unknown }>, turnDeg: number) {
  let angles = FRAMED.get(figure);
  if (angles === undefined) {
    angles = new Map();
    FRAMED.set(figure, angles);
  }
  let made = angles.get(turnDeg);
  if (made === undefined) {
    const details = figure.kind === "drawing" ? figure.details : figure.strokes;
    const [outline, ...strokes] = turnedLines([figure.outline, ...details], turnDeg);
    made = framed(outline, strokes);
    if (figure.kind === "drawing") {
      DRAWN.add(made.outline);
    }
    angles.set(turnDeg, made);
  }
  return made;
}

/** Whether `outline` is one of a drawing on the map: its route is a
 * «Drawing». */
export function isDrawnOutline(outline: OutlinePoint[]): boolean {
  return DRAWN.has(outline);
}

/**
 * Whether `figure` is asked anchored where it is on the map (TASK-347,
 * ADR-0300): a drawing (part C3), a shape of the catalogue and a ready-made
 * picture of «Draw» (part D). A photo's outline stays free until part E.
 */
export function anchorable(figure: Figure): boolean {
  switch (figure.kind) {
    case "drawing":
    case "shape":
      return true;
    case "picture":
      return figure.sample !== undefined;
  }
}

/**
 * The request for `placed`: a shape of the catalogue by its name
 * (`POST /route-jobs`), a drawing or a picture by its outline
 * (`POST /image-route-jobs`). `start` is where the figure starts on the map,
 * `distance_m` its distance in whole metres, to the tenth of a km or of a
 * mile as a distance typed in «Draw»: the route says «target 5.7 km».
 *
 * With `anchored` (TASK-347 parts C3 and D, ADR-0300), a figure that is
 * `anchorable` is asked `placement: "anchored"`: the route stays where and
 * as it is on the map, never turned, moved or rescaled. Only for a server
 * that answered the probe (GET /stroke-matches): an older one refuses the
 * field. A shape turned on the map is asked by its outline, anchored too.
 * Anchored, it carries the magnet's `fit` when there is one (part E1); the
 * engine refuses `fit` on a free request, so a free one never has it.
 */
export function canvasRequest(
  placed: Placed,
  penUp: boolean,
  activity: Activity,
  units: Units = appUnits(),
  anchored = false,
  fit?: number,
): AnyRouteRequest {
  // A shape of the catalogue turned is asked by its outline (ADR-0336).
  const figure = shownFigure(placed);
  const placement =
    anchored && anchorable(placed.figure)
      ? { placement: "anchored" as const, ...(fit === undefined ? {} : { fit }) }
      : {};
  const apart = figureApart(figure, penUp, activity);
  const shown = { ...placed, figure };
  const common = {
    start: placedStart(shown, apart),
    distance_m: tenthsToM(nearestTenths(distanceOf(shown, apart), units), units),
    activity,
  };
  if (figure.kind === "shape") {
    const request: RouteRequest = {
      ...common,
      ...shapeAsked(figure.shape, penUp, activity),
      ...placement,
    };
    return request;
  }
  const { outline, strokes } = framedOf(figure, turnOf(placed));
  const request: ImageRouteRequest = {
    ...common,
    outline,
    ...(strokes.length > 0 ? { strokes } : {}),
    ...placement,
  };
  return request;
}

/**
 * The request for the pieces on the map (TASK-402 part B, ADR-0336): of one
 * piece, the request of today; of more, the drawing they make together, by
 * its outline and its details. With `anchored`, the pieces are anchored
 * together as one drawing when each of them may be (TASK-347 part D).
 */
export function piecesRequest(
  pieces: readonly Placed[],
  penUp: boolean,
  activity: Activity,
  units: Units = appUnits(),
  anchored = false,
  fit?: number,
): AnyRouteRequest {
  const placed = pieces.length === 1 ? pieces[0] : joinedPieces(pieces).placed;
  const all = anchored && pieces.every((piece) => anchorable(piece.figure));
  return canvasRequest(placed, penUp, activity, units, all, fit);
}
