/**
 * The group shapes (TASK-602, ADR-0468, docs/API.md «Group shapes»): a
 * group draws one big shape together, the real route cut into pieces of
 * equal length, one member a piece. Cooperative: no ranking anywhere.
 * Mirrors services/api/shaperoute_api/group_shapes.py and
 * group_shape_rules.py.
 */

import type { LatLon, Person, RunActivity } from "./index.ts";

/** How many pieces: from 2 to as many as the group has members, 20 at most. */
export const GROUP_SHAPE_PIECES_MIN = 2;
export const GROUP_SHAPE_PIECES_MAX = 20;
/** How many days: from 1 to 30, 7 by default (the user's choice 3). */
export const GROUP_SHAPE_DAYS_MIN = 1;
export const GROUP_SHAPE_DAYS_MAX = 30;
export const GROUP_SHAPE_DAYS_DEFAULT = 7;
export const GROUP_SHAPE_TITLE_MAX = 60;
/** How much of a piece a run must cover to draw it. */
export const GROUP_SHAPE_PIECE_COVERED = 0.8;

export type GroupShapeStatus = "going" | "done" | "over" | "cancelled";
export type GroupShapePieceState = "free" | "held" | "done";

/**
 * POST /groups/{group_id}/shapes (201 `GroupShape`): the route as a
 * favorite keeps it (`FavoriteRequest`), made by the engine before, never
 * with the pen up (422); its title; how many pieces and days. Only a
 * member starts one, one going in a group at a time (409).
 * fixtures/group-shape-request.json.
 */
export interface GroupShapeRequest {
  city?: string;
  shape?: string | null;
  word?: string | null;
  style?: "round" | "block" | null;
  title: string;
  distance_m: number;
  route_m: number;
  similarity: number;
  points: LatLon[];
  on_foot?: [number, number][];
  activity?: RunActivity;
  rotation_deg?: number | null;
  pieces: number;
  days?: number;
}

/** A piece: its planned line, who holds or drew it. Never a run's track. */
export interface GroupShapePiece {
  /** From 1, along the line. */
  n: number;
  points: LatLon[];
  length_m: number;
  state: GroupShapePieceState;
  /** Null when free, when the account is gone, when who did it left the
   * group, or when a block stands between it and the viewer. */
  person: Person | null;
  mine: boolean;
  /** Done by who is no longer a member of the group (TASK-602 part A2):
   * shown as «a former member», never with a name or a picture. Absent
   * from a server before part A2. */
  former_member?: boolean;
}

/** GET /group-shapes/{id}, and the answer of every change:
 * fixtures/group-shape.json. For the group's members only (404). */
export interface GroupShape {
  id: string;
  group_id: string;
  title: string;
  activity: RunActivity;
  city: string;
  shape: string | null;
  word: string | null;
  style: "round" | "block" | null;
  distance_m: number;
  route_m: number;
  similarity: number;
  points: LatLon[];
  on_foot: [number, number][];
  rotation_deg: number | null;
  starts_at: string;
  ends_at: string;
  status: GroupShapeStatus;
  done_at: string | null;
  pieces: GroupShapePiece[];
  pieces_done: number;
  started_by: Person | null;
  can_cancel: boolean;
}

/** A shape in the group's list, without its line. */
export interface GroupShapeCard {
  id: string;
  title: string;
  activity: RunActivity;
  shape: string | null;
  word: string | null;
  distance_m: number;
  pieces: number;
  pieces_done: number;
  starts_at: string;
  ends_at: string;
  status: GroupShapeStatus;
}

/** GET /groups/{group_id}/shapes: fixtures/group-shapes.json. */
export interface GroupShapes {
  shapes: GroupShapeCard[];
}

/** POST /group-shapes/{id}/pieces/{n}/run: the key the app saved the
 * activity with. fixtures/group-shape-piece-run-request.json. */
export interface GroupShapePieceRunRequest {
  key: string;
}

/** Its answer: how much of the piece it covered, whether that drew it, and
 * the shape now. fixtures/group-shape-piece-run.json. */
export interface GroupShapePieceRun {
  done: boolean;
  covered: number;
  shape: GroupShape;
}

/** The pushes of a group shape; their `data` is `GroupShapePushData`. */
export type GroupShapePushKind =
  | "group_shape_new"
  | "group_shape_piece_done"
  | "group_shape_done"
  | "group_shape_ending";

export interface GroupShapePushData {
  kind: GroupShapePushKind;
  group_shape_id: string;
  group_id: string;
}

// --- The cut, the same as the API's (group_shape_rules.pieces_of) ---

const EARTH_RADIUS_M = 6_371_000;
const POINT_DECIMALS = 6;
// Python's math.radians: the degrees times pi/180.
const RADIANS = Math.PI / 180;

/** Python's `round(x, 6)` on a double; the two differ only on an exact tie
 * at the seventh decimal. */
function rounded(value: number): number {
  return Number(value.toFixed(POINT_DECIMALS));
}

/** The metres from the first point to each, on the plane tangent at the
 * first point (route_engine.geo.latlon_to_local). */
function along(points: readonly LatLon[]): number[] {
  const east = EARTH_RADIUS_M * Math.cos(points[0][0] * RADIANS);
  const out = [0];
  for (let i = 1; i < points.length; i += 1) {
    const dx = (points[i][1] - points[i - 1][1]) * RADIANS * east;
    const dy = (points[i][0] - points[i - 1][0]) * RADIANS * EARTH_RADIUS_M;
    out.push(out[i - 1] + Math.sqrt(dx * dx + dy * dy));
  }
  return out;
}

/** `bisect.bisect_right`: the first index whose value is above `value`. */
function bisectRight(values: readonly number[], value: number): number {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (value < values[mid]) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  return low;
}

function pointAt(
  points: readonly LatLon[],
  metres: readonly number[],
  at: number,
): LatLon {
  if (at <= 0) {
    return points[0];
  }
  if (at >= metres[metres.length - 1]) {
    return points[points.length - 1];
  }
  const i = bisectRight(metres, at) - 1;
  const side = metres[i + 1] - metres[i];
  const share = side > 0 ? (at - metres[i]) / side : 0;
  const [latA, lonA] = points[i];
  const [latB, lonB] = points[i + 1];
  return [latA + (latB - latA) * share, lonA + (lonB - lonA) * share];
}

/**
 * The route cut into `n` pieces of equal length along it, in metres: piece
 * k (from 0) runs from k·L/n to (k+1)·L/n; its ends rounded to 6 decimals,
 * the route's points between them as they are. The API's cut, the same.
 */
export function groupShapePiecesOf(points: readonly LatLon[], n: number): LatLon[][] {
  if (n < 1) {
    throw new RangeError("a route is cut into at least one piece");
  }
  if (points.length < 2) {
    throw new RangeError("a route has two points at least");
  }
  const metres = along(points);
  const length = metres[metres.length - 1];
  const pieces: LatLon[][] = [];
  for (let k = 0; k < n; k += 1) {
    const start = (length * k) / n;
    const end = k === n - 1 ? length : (length * (k + 1)) / n;
    const [startLat, startLon] = pointAt(points, metres, start);
    const [endLat, endLon] = pointAt(points, metres, end);
    const piece: LatLon[] = [[rounded(startLat), rounded(startLon)]];
    points.forEach((point, i) => {
      if (start < metres[i] && metres[i] < end) {
        piece.push(point);
      }
    });
    piece.push([rounded(endLat), rounded(endLon)]);
    pieces.push(piece);
  }
  return pieces;
}
