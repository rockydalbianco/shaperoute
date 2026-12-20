import type { LatLon, Stretch, Walk } from "@shaperoute/shared-types";

import { onFootLines } from "../route/onFoot";
import { piecesOf, walksOf } from "../route/walks";
import { type LngLat, metresBetween, toLngLat } from "./coordinates";
import type { MapCover } from "./mapCover";
import type { MapKind } from "./mapKind";
import type { SkiLabel } from "../skimode/skiDayLabels";
import type { RouteSplit } from "./routeSplit";

/**
 * A route that begins farther than this from the requested start gets a
 * "Start here" marker: the engine moved it where the shape fits (ADR-0025,
 * ADR-0040). Closer, it begins on the nearest road.
 */
export const START_HERE_M = 50;

/** From the app to the map page, delivered by `pageScript`. */
export type ToPage =
  | { type: "setPosition"; lngLat: LngLat }
  | {
      type: "showRoute";
      coordinates: LngLat[];
      startHere: LngLat | null;
      /** A word with the pen up (TASK-198): the letters, drawn as the
       * route, and the walks between them, dashed. Absent otherwise. */
      letters?: LngLat[][];
      walks?: LngLat[][];
      /** A bike route (TASK-206): the stretches with the bike on foot,
       * marked over the route. Absent otherwise. */
      onFoot?: LngLat[][];
      /** A route whose shape is turned (TASK-232): the bearing the map
       * takes so the drawing is upright. Absent with north up. */
      bearing?: number;
    }
  | { type: "clearRoute" }
  | {
      /** While running the route (TASK-224): the part run, solid, and the
       * part left, dashed; with `blink`, the dashes blink. */
      type: "showProgress";
      done: LngLat[][];
      ahead: LngLat[][];
      blink: boolean;
    }
  | { type: "clearProgress" }
  | { type: "showOthers"; lines: LngLat[][] }
  | { type: "showGhost"; lines: LngLat[][] }
  | {
      type: "showPeople";
      lines: { coordinates: LngLat[]; colour: string; face: PersonFace | null }[];
      frame: LngLat[][];
    }
  /** What lies over the top of the map (TASK-443), or null for nothing
   * told: the route is framed clear of it. */
  | { type: "setCover"; cover: MapCover | null }
  /** `frame`: the map is framed on the line (TASK-478), at the end of a
   * run without a route; never while following the runner. */
  | { type: "showTrack"; coordinates: LngLat[]; frame?: true }
  | { type: "extendTrack"; coordinates: LngLat[] }
  | { type: "clearTrack" }
  | {
      type: "showLifts";
      skied: LngLat[][];
      lifts: LngLat[][];
      /** As `showTrack`'s (TASK-478). */
      frame?: true;
      /** The numbers on the lines (TASK-429 part B); none from an app before. */
      labels?: { point: LngLat; text: string; kind: "lift" | "descent" }[];
    }
  | { type: "clearLifts" }
  /** A race on foot and in the air (TASK-305 part R6c): white on foot,
   * yellow in the air. */
  | { type: "showFlight"; foot: LngLat[][]; air: LngLat[][]; frame?: true }
  | { type: "clearFlight" }
  /** New points at the end of the last line of one layer of a day of
   * skiing or a race, the rest as the page holds it (TASK-496 part D). */
  | { type: "extendPiece"; layer: PieceLayer; coordinates: LngLat[] }
  | { type: "follow"; lngLat: LngLat; heading: number | null }
  /** Where the phone points on «Compass» (TASK-431), or null off it. */
  | { type: "face"; heading: number | null }
  | { type: "stopFollow" }
  | { type: "showStops"; stops: StopFeature[] }
  | { type: "clearStops" }
  /** A place of a themed route tapped under the map (TASK-329): the map
   * goes there, as close as a street. */
  | { type: "focus"; lngLat: LngLat }
  /** With `on`, a double tap is told to the app and no longer zooms the
   * map (TASK-119); two fingers still do. */
  | { type: "setDoubleTap"; on: boolean }
  /** With `on`, one finger drags the route and no longer the map
   * (TASK-238); lifted, the page tells the app by how much (`moved`). */
  | { type: "setMove"; on: boolean }
  /** The north arrow (TASK-232): the map turns to `bearing`, in degrees
   * clockwise from north; 0 is north up. */
  | { type: "turn"; bearing: number }
  /** The map's kind (TASK-264): standard, the aerial photos, or 3D. */
  | { type: "setKind"; kind: MapKind }
  /** «Draw on the map» (TASK-281): what fingers do on the map, and the
   * figure on it (`setCanvas`). */
  | ({ type: "setCanvas" } & CanvasOnPage)
  | { type: "clearCanvas" }
  /** A drawing anchored to the roads (TASK-347 part C), apart from the
   * figure so it never clears the ink of a line being drawn: the figure a
   * ghost under the route of its strokes, and the stretches of it where the
   * roads went far from the finger. */
  | { type: "setAnchored"; ghost: boolean; snapped: LngLat[][]; far: LngLat[][] }
  /** Choosing the start on the map (TASK-292): with `on`, the start's pin
   * stays in the middle of the map, which moves under it, and the page
   * tells where the middle is (`centre`). */
  | { type: "setPick"; on: boolean }
  /** Off the route (TASK-303): a dotted line from the runner to where the
   * route goes on, `showRejoin`; none after. */
  | { type: "showRejoin"; line: LngLat[] }
  | { type: "clearRejoin" }
  /** The guide of «Draw on the map» (TASK-347 part E3): a photo under the
   * figure, see-through; none takes it away. */
  | { type: "setGuide"; guide: GuideOnPage | null }
  /** The ruler of «Draw on the map» (TASK-347 part E4): its points, a
   * dashed line between two, and the distance written by it as the app
   * wrote it; none takes it away. */
  | { type: "setRuler"; ruler: RulerOnPage | null };

/** The ruler on the page (TASK-347 part E4): one point, or the two ends
 * and what is written by the line between them. */
export type RulerOnPage = { points: LngLat[]; label: string | null };

/** The photo to trace on the map of «Draw on the map» (TASK-347 part E3):
 * a data URI, its corners (top left, top right, bottom right, bottom
 * left), how much of it shows, and whether the fingers move and size it —
 * one drags it, two size it, as with «Move»; told back as `guide`. */
export type GuideOnPage = {
  url: string;
  corners: LngLat[];
  opacity: number;
  adjusting: boolean;
};

/** What fingers do on the map of «Draw on the map» (TASK-281): «Draw», one
 * finger draws, and two move and zoom the map (TASK-331); «Line» (TASK-331
 * part B), a finger taps the points of a straight line, told as a line
 * drawn, a band from the last point following it; «Erase», a finger rubs
 * lines out, told as a line drawn; «Move», one finger moves the figure, or
 * the map away from it, or bends a line held still first (`bent`), and two
 * fingers size the figure, or zoom the map away from it. With «Line» and
 * «Erase» too, two fingers move and zoom the map. «Measure» (TASK-347
 * part E4): one finger moves the map, a tap is told (`tapped`) for the
 * ruler, and two fingers move and zoom the map. */
export type CanvasMode = "draw" | "line" | "erase" | "move" | "measure";

/** The figure on the map of «Draw on the map», as the page draws it. */
export type CanvasOnPage = {
  mode: CanvasMode;
  /** The figure's lines; none without a figure. */
  lines: LngLat[][];
  /** Line by line, whether its first side is a link, drawn dashed
   * (TASK-331 part B). */
  links: boolean[];
  /** The lines a finger may bend with «Move», by their index. */
  bendable: number[];
  /** Of those, the lines tapped point by point: held, only the corner
   * moves, and they do not bend (TASK-347 part E2). None when left out. */
  cornered?: number[];
  /** The points of a straight line being tapped, the first to close it. */
  marks: LngLat[];
  /** The middle of the figure's frame, told back moved or sized. */
  centre: LngLat | null;
  /** How much two fingers may shrink and grow the figure: beyond, it stays
   * as big as the distances of «Draw» allow. */
  shrink: number;
  grow: number;
  /** With pieces (TASK-402 part B): whether a tap with «Move» is told
   * (`tapped`) to choose one; the lines of the piece chosen, which alone
   * one finger drags and two size and turn, the others faint; and the box
   * round it, closed. None chosen: all the lines move, and no box. */
  choosing?: boolean;
  chosen?: number[];
  box?: LngLat[];
  /** Frame the map on the figure, or on the start without one: as the
   * screen opens and as a figure is put on it. */
  frame: boolean;
  /** Where the route of the figure starts, a dot; none on the water
   * (TASK-426, ADR-0354). With «Move» a finger on it drags it along
   * `startLine`, or only to its two ends (`startEnds`), and the page tells
   * where it was left (`started`); with no line, it stays. */
  start?: LngLat | null;
  startLine?: LngLat[];
  startEnds?: boolean;
};

/** A place of a themed route on the map (TASK-129). */
export type StopFeature = { name: string; lngLat: LngLat; passed: boolean };

/** From the map page to the app, through `window.ReactNativeWebView`. */
export type FromPage =
  | { type: "ready" }
  /** The first tiles are drawn: the map has finished loading (TASK-058). */
  | { type: "loaded" }
  /** A double tap on the map, while the app asked for them (TASK-119). */
  | { type: "doubleTap" }
  /** The route was dragged and left, while the app asked (TASK-238): by
   * how many degrees of longitude and of latitude. */
  | { type: "moved"; by: LngLat }
  /** The map turned, by the app or by two fingers (TASK-232): its bearing
   * now, in whole degrees clockwise from north. */
  | { type: "turned"; bearing: number }
  /** «Draw on the map» (TASK-281): a line drawn with one finger, lifted;
   * and how many metres a pixel of the map is then, so the app knows a
   * finger's reach (TASK-331 part B). */
  | { type: "drawn"; line: LngLat[]; metresPerPx: number }
  /** A line held and dragged with «Move» (TASK-331 part B): from the point
   * held to where the finger left it. */
  | { type: "bent"; from: LngLat; to: LngLat; metresPerPx: number }
  /** The figure moved or sized by the fingers: the middle of its frame
   * now, and how many times bigger; `turn`, how many degrees two fingers
   * turned it, clockwise (TASK-402), none as 0. While two fingers still
   * size it `done` is false, for the distance on screen. */
  | { type: "figure"; centre: LngLat; factor: number; done: boolean; turn?: number }
  /** The middle of the map, where a figure is put (TASK-281), or the
   * point chosen as the start (TASK-292). */
  | { type: "centre"; lngLat: LngLat }
  /** A tap with «Move» where pieces are chosen (TASK-402 part B), or any
   * tap with «Measure» (TASK-347 part E4): where, and how many metres a
   * pixel is, for a finger's reach. */
  | { type: "tapped"; lngLat: LngLat; metresPerPx: number }
  /** The start dot dragged with «Move» and left (TASK-426): where on its
   * line, and how many metres a pixel is, for a finger's reach. */
  | { type: "started"; lngLat: LngLat; metresPerPx: number }
  /** The guide moved and sized by the fingers (TASK-347 part E3): by how
   * many degrees of longitude and of latitude, and how many times wider. */
  | { type: "guide"; by: LngLat; factor: number }
  | { type: "error"; message: string };

export function setPosition(point: LatLon): ToPage {
  return { type: "setPosition", lngLat: toLngLat(point) };
}

/**
 * Draws the route and frames the map on it. When it begins away from
 * `requested`, the start the user asked for, it marks where to go. With the
 * walks of a word with the pen up (TASK-198) the letters are the route and
 * the walks are dashed; without, the message is the one of before. With the
 * stretches of a bike route walked with the bike on foot (TASK-206) they
 * are marked over the route. With the `bearing` of a turned shape
 * (TASK-232, `bearingOf`) the map turns so the drawing is upright.
 */
export function showRoute(
  points: LatLon[],
  requested: LatLon | null = null,
  walks: readonly Walk[] | null = null,
  onFoot: readonly Stretch[] | null = null,
  bearing: number = 0,
): ToPage {
  const moved =
    requested !== null && metresBetween(requested, points[0]) > START_HERE_M;
  const lines = onFootLines(points, onFoot, walks);
  const shown = {
    type: "showRoute" as const,
    coordinates: points.map(toLngLat),
    startHere: moved ? toLngLat(points[0]) : null,
    ...(lines.length > 0 ? { onFoot: lines.map((line) => line.map(toLngLat)) } : {}),
    ...(bearing !== 0 ? { bearing } : {}),
  };
  const walked = walksOf(points, walks);
  if (walked.length === 0) {
    return shown;
  }
  const pieces = piecesOf(points, walked);
  return {
    ...shown,
    letters: pieces.letters.map((line) => line.map(toLngLat)),
    walks: pieces.walks.map((line) => line.map(toLngLat)),
  };
}

/**
 * Moves the position marker and keeps the map on it, close up, without
 * framing the route again: navigation (TASK-049). With `heading`, degrees
 * clockwise from north, the marker is an arrow turned that way (TASK-164).
 */
export function follow(point: LatLon, heading: number | null = null): ToPage {
  return {
    type: "follow",
    lngLat: toLngLat(point),
    heading: heading === null ? null : Math.round(heading) % 360,
  };
}

/**
 * Where the phone points while «Compass» is open (TASK-431, ADR-0359),
 * degrees clockwise from north: the runner's arrow turns there, standing
 * still too, and opens its cone. Null off that page: the cone closes.
 */
export function face(heading: number | null): ToPage {
  return {
    type: "face",
    heading: heading === null ? null : Math.round(heading) % 360,
  };
}

/** The run is over: the arrow goes back to being the position marker. */
export function stopFollow(): ToPage {
  return { type: "stopFollow" };
}

/** Draws the run over the route, without moving the map (TASK-113). */
export function showTrack(points: LatLon[]): ToPage {
  return { type: "showTrack", coordinates: points.map(toLngLat) };
}

/** The track, and the map framed on it (TASK-478): a run without a route
 * that ended, or one opened again. */
export function showTrackFramed(points: LatLon[]): ToPage {
  return { type: "showTrack", coordinates: points.map(toLngLat), frame: true };
}

/** The run's new fixes, after the line the page was told with `showTrack`
 * (TASK-496): the page keeps the line, and a fix sends its own point, not
 * the whole run again. */
export function extendTrack(points: LatLon[]): ToPage {
  return { type: "extendTrack", coordinates: points.map(toLngLat) };
}

/** The layers a day of skiing or a race is drawn on: the track (what was
 * skied, or on foot), the lifts, the flights. */
export type PieceLayer = "track" | "lifts" | "air";

/** The new points of a day of skiing or a race recorded (TASK-496 part D):
 * they go at the end of the last line of `layer`, which the page was told
 * with `showLifts` or `showFlight`; the cut into pieces is the same. */
export function extendPiece(layer: PieceLayer, points: LatLon[]): ToPage {
  return { type: "extendPiece", layer, coordinates: points.map(toLngLat) };
}

export function clearTrack(): ToPage {
  return { type: "clearTrack" };
}

/** A day of skiing (TASK-375 part C2): the track as what was skied, solid
 * as a run's, and the lifts dashed. In the colours of the ski mode, with
 * the numbers of the descents and the lifts on them (TASK-429 part B,
 * ADR-0357). */
export function showLifts(
  skied: LatLon[][],
  lifts: LatLon[][],
  labels: readonly SkiLabel[] = [],
  frame = false,
): ToPage {
  return {
    type: "showLifts",
    ...(frame ? { frame: true as const } : {}),
    skied: skied.map((line) => line.map(toLngLat)),
    lifts: lifts.map((line) => line.map(toLngLat)),
    labels: labels.map((label) => ({
      point: toLngLat(label.point),
      text: label.text,
      kind: label.kind,
    })),
  };
}

export function clearLifts(): ToPage {
  return { type: "clearLifts" };
}

/** A race on foot and in the air (TASK-305 part R6c, the user's words of
 * 2026-11-12, «White: on foot. Yellow: in the air.»): the track white where
 * the pilot went on foot, the flights yellow over it. */
export function showFlight(foot: LatLon[][], air: LatLon[][], frame = false): ToPage {
  return {
    type: "showFlight",
    ...(frame ? { frame: true as const } : {}),
    foot: foot.map((line) => line.map(toLngLat)),
    air: air.map((line) => line.map(toLngLat)),
  };
}

export function clearFlight(): ToPage {
  return { type: "clearFlight" };
}

/** Marks the places of a themed route, named when the route passes by. */
export function showStops(
  stops: { name: string; point: LatLon; passed: boolean }[],
): ToPage {
  return {
    type: "showStops",
    stops: stops.map((s) => ({
      name: s.name,
      lngLat: toLngLat(s.point),
      passed: s.passed,
    })),
  };
}

export function clearStops(): ToPage {
  return { type: "clearStops" };
}

/** Takes the map to `point`, a place of a themed route (TASK-329). */
export function focus(point: LatLon): ToPage {
  return { type: "focus", lngLat: toLngLat(point) };
}

export function clearRoute(): ToPage {
  return { type: "clearRoute" };
}

/**
 * Draws the route as the runner has got along it (TASK-224): the part run
 * solid yellow, the part left dashed, blinking unless `blink` is false
 * (pocket mode). The route of `showRoute` is kept, and comes back whole
 * with `clearProgress`.
 */
export function showProgress(split: RouteSplit, blink: boolean): ToPage {
  return {
    type: "showProgress",
    done: split.done.map((line) => line.map(toLngLat)),
    ahead: split.ahead.map((line) => line.map(toLngLat)),
    blink,
  };
}

/** The run is over: the route is drawn whole again, and nothing blinks. */
export function clearProgress(): ToPage {
  return { type: "clearProgress" };
}

/** Off the route (TASK-303): the dotted line from the runner, `from`, to
 * the point of the route to get back to, `to`, in a straight line. */
export function showRejoin(from: LatLon, to: LatLon): ToPage {
  return showRejoinLine([from, to]);
}

/** Off the route, the dotted line along the way back on the streets
 * (TASK-314): from the runner, its first point, to the route, its last. */
export function showRejoinLine(line: LatLon[]): ToPage {
  return { type: "showRejoin", line: line.map(toLngLat) };
}

/** Back on the route, or the run over: no dotted line. */
export function clearRejoin(): ToPage {
  return { type: "clearRejoin" };
}

/** Draws the other routes to choose from under the route, without moving
 * the map (TASK-093); none clears them. */
export function showOthers(routes: LatLon[][]): ToPage {
  return { type: "showOthers", lines: routes.map((points) => points.map(toLngLat)) };
}

/** One person's line on a group outing's map, in their colour (TASK-612). */
/** The face at the end of a line of «Who was there» (TASK-612 part B, the
 * user's choice 2026-12-21): the profile photo as a `data:image/` address,
 * or null for the initial in its place. */
export type PersonFace = { photo: string | null; initial: string };

export type PersonLine = { line: LatLon[]; colour: string; face?: PersonFace };

/** Only a picture the app read itself goes into the page: no address the
 * page would fetch on its own. */
function pageFace(face: PersonFace | undefined): PersonFace | null {
  if (face === undefined) {
    return null;
  }
  const photo =
    face.photo !== null && face.photo.startsWith("data:image/") ? face.photo : null;
  return { photo, initial: face.initial.slice(0, 1) };
}

/** Draws who was there at a group outing (TASK-612 part B, ADR-0476): each
 * one's line in its colour, over the route, with their face at its end, and
 * frames the map on them and
 * on `alsoFramed` (the planned route, the meeting point); none clears them
 * without moving the map. */
export function showPeople(
  lines: readonly PersonLine[],
  alsoFramed: readonly LatLon[][] = [],
): ToPage {
  return {
    type: "showPeople",
    lines: lines.map((one) => ({
      coordinates: one.line.map(toLngLat),
      colour: one.colour,
      face: pageFace(one.face),
    })),
    frame:
      lines.length === 0
        ? []
        : [...lines.map((one) => one.line), ...alsoFramed].map((line) =>
            line.map(toLngLat),
          ),
  };
}

/** Draws the shape asked for as the search placed it, faint under the
 * route and the other routes, without moving the map (TASK-442): the
 * `placed_outline` of a result; none clears it. */
export function showGhost(lines: LatLon[][]): ToPage {
  return { type: "showGhost", lines: lines.map((points) => points.map(toLngLat)) };
}

/**
 * Tells the map what lies over its top (TASK-443): the status bar and the
 * buttons. A route is framed under the first and clear of the others, and
 * «Start here» is written clear of both; a map still framed on its route
 * frames it again. Null: nothing told, framed as a map never told.
 */
export function setCover(cover: MapCover | null): ToPage {
  return { type: "setCover", cover };
}

/**
 * Asks the map for its double taps, in place of its zoom on a double tap
 * (TASK-119): on a drawing they are the super like. `false` gives the zoom
 * back.
 */
export function setDoubleTap(on: boolean): ToPage {
  return { type: "setDoubleTap", on };
}

/**
 * Lets one finger drag the route in place of the map (TASK-238): the shape
 * of a route on the water, moved by the user. The page draws the route
 * under the finger and, when it is lifted, tells the app by how much
 * (`moved`); the engine then places the shape near there. `false` gives
 * the map its drag back.
 */
export function setMove(on: boolean): ToPage {
  return { type: "setMove", on };
}

/**
 * Turns the map to `bearing`, in degrees clockwise from north (TASK-232):
 * a tap on the north arrow. Still framed on its route, the map frames it
 * again as turned; otherwise it turns where it is.
 */
export function turn(bearing: number): ToPage {
  return { type: "turn", bearing };
}

/**
 * Shows the map as `kind` (TASK-264): the photos with the names over them,
 * or the 3D map leaning, with its hills and buildings. The route, the
 * camera and the marks stay as they are.
 */
export function setKind(kind: MapKind): ToPage {
  return { type: "setKind", kind };
}

/**
 * «Draw on the map» (TASK-281): the figure drawn on the map, and what
 * fingers do there. The page tells the app of lines drawn (`drawn`), of
 * lines bent (`bent`), of the figure moved or sized (`figure`), of a tap
 * that chooses a piece (`tapped`) and of where the map is (`centre`).
 */
export function setCanvas(canvas: {
  mode: CanvasMode;
  lines: LatLon[][];
  links: boolean[];
  bendable: number[];
  cornered?: number[];
  marks: LatLon[];
  centre: LatLon | null;
  shrink: number;
  grow: number;
  choosing?: boolean;
  chosen?: number[];
  box?: LatLon[];
  frame: boolean;
  start?: LatLon | null;
  startLine?: LatLon[];
  startEnds?: boolean;
}): ToPage {
  return {
    type: "setCanvas",
    ...canvas,
    lines: canvas.lines.map((line) => line.map(toLngLat)),
    marks: canvas.marks.map(toLngLat),
    centre: canvas.centre === null ? null : toLngLat(canvas.centre),
    ...(canvas.box === undefined ? {} : { box: canvas.box.map(toLngLat) }),
    ...(canvas.start === undefined
      ? {}
      : { start: canvas.start === null ? null : toLngLat(canvas.start) }),
    ...(canvas.startLine === undefined
      ? {}
      : { startLine: canvas.startLine.map(toLngLat) }),
  };
}

/** The photo to trace under the figure (TASK-347 part E3), or none. */
export function setGuide(
  guide: { url: string; corners: LatLon[]; opacity: number; adjusting: boolean } | null,
): ToPage {
  return {
    type: "setGuide",
    guide: guide === null ? null : { ...guide, corners: guide.corners.map(toLngLat) },
  };
}

/** The ruler of «Draw on the map» (TASK-347 part E4), or none. */
export function setRuler(
  ruler: { points: LatLon[]; label: string | null } | null,
): ToPage {
  return {
    type: "setRuler",
    ruler: ruler === null ? null : { ...ruler, points: ruler.points.map(toLngLat) },
  };
}

/** The map is the map again: fingers move it, and no figure is on it. */
export function clearCanvas(): ToPage {
  return { type: "clearCanvas" };
}

/** The drawing on the map anchored to the roads (TASK-347 part C). */
export function setAnchored(anchored: {
  ghost: boolean;
  snapped: LatLon[][];
  far: LatLon[][];
}): ToPage {
  return {
    type: "setAnchored",
    ghost: anchored.ghost,
    snapped: anchored.snapped.map((line) => line.map(toLngLat)),
    far: anchored.far.map((line) => line.map(toLngLat)),
  };
}

/**
 * Choosing the start on the map (TASK-292): the map is framed on the start,
 * north up, and the start's pin stays in its middle while fingers move the
 * map under it; the page tells the app where the middle is each time the
 * map stops (`centre`). `false` puts the pin back on the start.
 */
export function setPick(on: boolean): ToPage {
  return { type: "setPick", on };
}

/** JavaScript that hands a message to the page (see `mapPage.ts`). */
export function pageScript(message: ToPage): string {
  // The trailing `true` is what injectJavaScript expects as a result.
  return `window.shaperoute && window.shaperoute.receive(${JSON.stringify(message)}); true;`;
}

/** A [lng, lat] pair of finite numbers, as the page sends points. */
function isLngLat(value: unknown): value is LngLat {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number" &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

/** Metres a pixel of the map is: a number above nought. */
function isScale(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Reads a message posted by the page; anything unexpected gives null. */
export function parsePageMessage(data: string): FromPage | null {
  let message: unknown;
  try {
    message = JSON.parse(data);
  } catch {
    return null;
  }
  if (typeof message !== "object" || message === null || !("type" in message)) {
    return null;
  }
  if (
    message.type === "ready" ||
    message.type === "loaded" ||
    message.type === "doubleTap"
  ) {
    return { type: message.type };
  }
  if (message.type === "moved" && "by" in message) {
    const by = message.by;
    if (
      Array.isArray(by) &&
      by.length === 2 &&
      typeof by[0] === "number" &&
      typeof by[1] === "number" &&
      Number.isFinite(by[0]) &&
      Number.isFinite(by[1])
    ) {
      return { type: "moved", by: [by[0], by[1]] };
    }
    return null;
  }
  if (message.type === "drawn" && "line" in message && "metresPerPx" in message) {
    const { line, metresPerPx } = message;
    return Array.isArray(line) &&
      line.length > 0 &&
      line.every(isLngLat) &&
      isScale(metresPerPx)
      ? {
          type: "drawn",
          line: line.map(([lng, lat]) => [lng, lat] as LngLat),
          metresPerPx,
        }
      : null;
  }
  if (
    message.type === "bent" &&
    "from" in message &&
    "to" in message &&
    "metresPerPx" in message
  ) {
    const { from, to, metresPerPx } = message;
    return isLngLat(from) && isLngLat(to) && isScale(metresPerPx)
      ? { type: "bent", from: [from[0], from[1]], to: [to[0], to[1]], metresPerPx }
      : null;
  }
  if (
    message.type === "figure" &&
    "centre" in message &&
    "factor" in message &&
    "done" in message
  ) {
    const { centre, factor, done } = message;
    const turn = "turn" in message ? message.turn : 0;
    return isLngLat(centre) &&
      typeof factor === "number" &&
      Number.isFinite(factor) &&
      factor > 0 &&
      typeof done === "boolean" &&
      typeof turn === "number" &&
      Number.isFinite(turn)
      ? {
          type: "figure",
          centre: [centre[0], centre[1]],
          factor,
          done,
          ...(turn !== 0 ? { turn } : {}),
        }
      : null;
  }
  if (message.type === "tapped" && "lngLat" in message && "metresPerPx" in message) {
    const { lngLat, metresPerPx } = message;
    return isLngLat(lngLat) && isScale(metresPerPx)
      ? { type: "tapped", lngLat: [lngLat[0], lngLat[1]], metresPerPx }
      : null;
  }
  if (message.type === "started" && "lngLat" in message && "metresPerPx" in message) {
    const { lngLat, metresPerPx } = message;
    return isLngLat(lngLat) && isScale(metresPerPx)
      ? { type: "started", lngLat: [lngLat[0], lngLat[1]], metresPerPx }
      : null;
  }
  if (message.type === "guide" && "by" in message && "factor" in message) {
    const { by, factor } = message;
    return isLngLat(by) && isScale(factor)
      ? { type: "guide", by: [by[0], by[1]], factor }
      : null;
  }
  if (message.type === "centre" && "lngLat" in message) {
    const lngLat = message.lngLat;
    return isLngLat(lngLat) ? { type: "centre", lngLat: [lngLat[0], lngLat[1]] } : null;
  }
  if (message.type === "turned" && "bearing" in message) {
    const bearing = message.bearing;
    return typeof bearing === "number" && Number.isFinite(bearing)
      ? { type: "turned", bearing }
      : null;
  }
  if (
    message.type === "error" &&
    "message" in message &&
    typeof message.message === "string"
  ) {
    return { type: "error", message: message.message };
  }
  return null;
}
