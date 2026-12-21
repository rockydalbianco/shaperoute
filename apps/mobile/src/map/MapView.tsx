import type { LatLon, Stretch, Walk } from "@shaperoute/shared-types";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  Linking,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { WebView } from "react-native-webview";

import { type Lifts, splitAtLifts } from "../activities/snowLifts";
import { type AirLeg, splitAtAir } from "../air/flightLegs";
import { t } from "../i18n";
import { useLanguage } from "../i18n/useLanguage";
import { useMapCovered } from "../navigation/mapCovered";
import { usePocketOn } from "../navigation/pocketOn";
import { cumulative } from "../navigation/progress";
import { useRunBehind } from "../navigation/runBehind";
import { type WayBackShown, wayLineFrom } from "../navigation/wayBackShown";
import { MapLoadingBar } from "../route/LoadingBar";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { fromLngLat, type LngLat } from "./coordinates";
import { useMapCover } from "./mapCover";
import { type MapKind, useMapKind } from "./mapKind";
import { grownPieces, type Pieces } from "./grownPieces";
import { buildMapPage, isExternalUrl, withMapLibre } from "./mapPage";
import {
  type CanvasMode,
  clearCanvas,
  clearFlight,
  clearLifts,
  clearProgress,
  clearRejoin,
  clearRoute,
  clearStops,
  focus as focusMap,
  clearTrack,
  extendPiece,
  extendTrack,
  face,
  follow,
  pageScript,
  parsePageMessage,
  setAnchored,
  setCanvas,
  setGuide,
  setRuler,
  setCover,
  setDoubleTap,
  setKind,
  setMove,
  setPick,
  setPosition,
  showFlight,
  showLifts,
  showTrackFramed,
  showGhost,
  showOthers,
  showPeople,
  showProgress,
  showRejoinLine,
  showRoute,
  showStops,
  showTrack,
  stopFollow,
  turn as turnMap,
  type PersonLine,
} from "./messages";
import { doneMetres, splitRoute } from "./routeSplit";
import type { Turn } from "./turnedMap";
import type { SkiLabel } from "../skimode/skiDayLabels";

/** One empty list, so the map is not told again and again of no routes. */
const NO_OTHERS: LatLon[][] = [];
const NO_PEOPLE: readonly PersonLine[] = [];
const NO_LABELS: readonly SkiLabel[] = [];
/** No shape under the route. */
const NO_GHOST: LatLon[][] = [];

function samePoint(a: LatLon, b: LatLon): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/**
 * What `track` is to `told`, the line the page holds (TASK-496): "longer",
 * the same line with new fixes at its end, as a run recorded grows;
 * "same", nothing new; "other", any other line. Judged from its ends: a
 * track only ever grows at its end.
 */
function grownFrom(told: LatLon[], track: LatLon[]): "longer" | "same" | "other" {
  if (
    told.length < 2 ||
    track.length < told.length ||
    !samePoint(told[0], track[0]) ||
    !samePoint(told[told.length - 1], track[told.length - 1])
  ) {
    return "other";
  }
  return track.length === told.length ? "same" : "longer";
}

/** The figure of «Draw on the map» as the map shows it (TASK-281). */
export type MapCanvas = {
  mode: CanvasMode;
  lines: LatLon[][];
  /** Line by line, whether its first side is a link, dashed (TASK-331
   * part B); the lines a finger may bend; the points of a straight line
   * being tapped. */
  links: boolean[];
  bendable: number[];
  cornered?: number[];
  marks: LatLon[];
  centre: LatLon | null;
  /** How much two fingers may shrink and grow the figure. */
  shrink: number;
  grow: number;
  /** With pieces (TASK-402 part B): whether a tap with «Move» chooses one;
   * the lines of the piece chosen, which alone the fingers move, the
   * others faint; and the box drawn round it. None for the whole figure. */
  choosing?: boolean;
  chosen?: number[];
  box?: LatLon[];
  /** A new number frames the map on the figure, or on the start without
   * one; the same one does not frame it again. */
  framing: number;
  /** Where the route of the figure starts, a dot, none on the water; the
   * line a finger drags it along with «Move», only to its two ends
   * (`startEnds`); with no line it stays (TASK-426, ADR-0354). */
  start?: LatLon | null;
  startLine?: LatLon[];
  startEnds?: boolean;
  /** The photo to trace under the figure (TASK-347 part E3): its corners
   * (top left, top right, bottom right, bottom left), how much of it shows,
   * and whether the fingers move and size it. None without one. */
  guide?: GuideOnMap | null;
  /** The ruler of «Measure» (TASK-347 part E4): one point, or the two ends
   * and the distance written by the line. None without one. */
  ruler?: RulerOnMap | null;
};

/** The ruler as the map shows it (TASK-347 part E4). */
export type RulerOnMap = { points: LatLon[]; label: string | null };

/** The guide as the map shows it (TASK-347 part E3). */
export type GuideOnMap = {
  url: string;
  corners: LatLon[];
  opacity: number;
  adjusting: boolean;
};

/** A drawing anchored to the roads, as the map draws it (TASK-347 part C). */
export type AnchoredOnMap = { ghost: boolean; snapped: LatLon[][]; far: LatLon[][] };

/** What the page of «Draw on the map» tells the app (TASK-281). */
export type CanvasEvent =
  | { type: "drawn"; line: LatLon[]; metresPerPx: number }
  | { type: "bent"; from: LatLon; to: LatLon; metresPerPx: number }
  | { type: "figure"; centre: LatLon; factor: number; done: boolean; turn?: number }
  | { type: "centre"; point: LatLon }
  /** A tap with «Move», among pieces (TASK-402 part B), or with «Measure»
   * (TASK-347 part E4). */
  | { type: "tapped"; point: LatLon; metresPerPx: number }
  /** The start dot left with «Move» (TASK-426): where on its line. */
  | { type: "started"; point: LatLon; metresPerPx: number }
  /** The guide moved and sized by the fingers (TASK-347 part E3): by how
   * many degrees of latitude and longitude, and how many times wider. */
  | { type: "guide"; by: LatLon; factor: number };

type Props = {
  /** Where the route will start; the map centres on it with a marker. */
  start: LatLon | null;
  /** The route to draw over the roads, or null for none. */
  route: LatLon[] | null;
  /** The route's walks, for a word with the pen up (TASK-198): dashed, the
   * letters alone in the route's colour. None draws the route as before. */
  walks?: Walk[] | null;
  /** A bike route's stretches with the bike on foot (TASK-206): dashed
   * over the route. None draws the route as before. */
  onFoot?: Stretch[] | null;
  /** The other routes to choose from, grey under the route (TASK-093). */
  others?: LatLon[][];
  /** Who was there at a group outing (TASK-612 part B): each one's line in
   * its colour, over the route; the map framed on them, the route and the
   * start. None draws nothing. */
  people?: readonly PersonLine[];
  /** The shape asked for as the search placed it, a result's
   * `placed_outline`: dotted under the route and the others, to compare
   * the route with (TASK-442). None, or no line, draws nothing. */
  ghost?: LatLon[][] | null;
  /** Something shown over the map and under its bar and its error, as the
   * shape while its route is drawn (TASK-442). It takes no part in the
   * map: the page is told nothing of it. */
  over?: ReactNode;
  /** The run to draw over the route, or null for none (TASK-113). */
  track?: LatLon[] | null;
  /** The lifts of a day of skiing, as stretches of `track` (TASK-375 part
   * C2): dashed, the descents solid. None draws the track as a run's. */
  lifts?: Lifts | null;
  /** The numbers of the descents and the lifts on them (TASK-429 part B):
   * none, the lines alone. */
  liftLabels?: readonly SkiLabel[];
  /** A race's flights, as stretches of `track` (TASK-305 part R6c): yellow
   * over the white of the parts on foot. None draws the track as a run's. */
  flightAir?: readonly AirLeg[] | null;
  /** While navigating, the phone's position: the map follows it (TASK-049). */
  following?: LatLon | null;
  /** Where the runner is heading, in degrees clockwise from north: the
   * marker followed is an arrow turned that way (TASK-164). */
  heading?: number | null;
  /** On the run's «Compass» page, where the phone points, in degrees
   * clockwise from north (TASK-431, ADR-0359): the arrow turns there,
   * standing still too, and opens its cone. Null off that page. */
  facing?: number | null;
  /** While running the route, how far along it the runner is (TASK-224):
   * the part run stays solid yellow, the part left is dashed and blinks.
   * None draws the route whole, as before. `points` and `along` are the
   * line `alongM` is measured on, when the navigator gives it: a closed
   * route is run from where the runner joined it (TASK-273), and the line
   * run starts there. Off the route, `rejoin` is where the runner gets back
   * on it, from where they are: the map draws dots there (TASK-303), along
   * `wayBack` when the engine found the way on the streets (TASK-314). */
  progress?: {
    alongM: number;
    arrived: boolean;
    points?: LatLon[];
    along?: number[];
    rejoin?: { from: LatLon; to: LatLon } | null;
    wayBack?: WayBackShown | null;
  } | null;
  /** The places of a themed route (TASK-129), or null for none. */
  stops?: { name: string; point: LatLon; passed: boolean }[] | null;
  /** A place of a themed route tapped under the map (TASK-329): the map
   * goes there. A new one for each tap; the same one is not asked twice. */
  focus?: { point: LatLon } | null;
  /** With it, a double tap on the map calls it and no longer zooms
   * (TASK-119); two fingers still do. Without, the map is as before. */
  onDoubleTap?: () => void;
  /** While true, one finger drags the route and no longer the map
   * (TASK-238): the shape of a route on the water, moved by the user. */
  moving?: boolean;
  /** The route was dragged and left: by how many degrees of longitude and
   * of latitude. The map keeps it there until `route` changes. */
  onMoved?: (by: LngLat) => void;
  /** The bearing that shows the route upright, when its shape is turned
   * (TASK-232, `bearingOf`): the map is framed on the route turned so, and
   * stays so while it is run. 0, north up, without. */
  bearing?: number;
  /** A tap on the north arrow: the map turns there. A new one for each
   * tap; the same one is not asked twice. */
  turn?: Turn | null;
  /** The map turned, by the app or by two fingers: its bearing now, in
   * whole degrees clockwise from north. */
  onTurned?: (bearing: number) => void;
  /** «Draw on the map» (TASK-281): the figure on the map and what fingers
   * do there. None gives the map its own gestures back. */
  canvas?: MapCanvas | null;
  /** A line drawn, the figure moved or sized, the map moved (TASK-281). */
  onCanvas?: (event: CanvasEvent) => void;
  /** The figure anchored to the roads (TASK-347 part C): a ghost under the
   * route of its strokes, and the stretches far from the finger. None, or
   * no canvas, draws the figure as before. */
  anchored?: AnchoredOnMap | null;
  /** Choosing the start on the map (TASK-292): the map framed on `start`,
   * and a pin in its middle that stays there while fingers move the map. */
  picking?: boolean;
  /** While picking: the middle of the map, each time it stops. */
  onCentre?: (point: LatLon) => void;
  /** Called when the map cannot be shown, with a reason for the log; with
   * null once the map loads after that (TASK-256), so the screen's note
   * goes away. The map itself says it could not load and offers «Retry». */
  onError: (reason: string | null) => void;
  style?: StyleProp<ViewStyle>;
};

export function MapView({
  start,
  route,
  walks = null,
  onFoot = null,
  others = NO_OTHERS,
  people = NO_PEOPLE,
  ghost = null,
  over,
  track = null,
  lifts = null,
  liftLabels = NO_LABELS,
  flightAir = null,
  following = null,
  heading = null,
  facing = null,
  progress = null,
  stops = null,
  focus = null,
  onDoubleTap,
  moving = false,
  onMoved,
  bearing = 0,
  turn = null,
  onTurned,
  canvas = null,
  onCanvas,
  anchored = null,
  picking = false,
  onCentre,
  onError,
  style,
}: Props) {
  const webView = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  // The names on the map in the app's language: a new language loads the
  // page again, as «Retry» does, and the map is told everything again.
  const language = useLanguage();
  const page = useMemo(() => withMapLibre(buildMapPage(language)), [language]);
  // A run behind another app has no page (TASK-304, ADR-0264): iOS keeps
  // MuW and its GPS more readily when it asks less. Back in front the page
  // loads again and is told everything again, as after «Retry».
  const behind = useRunBehind();
  if (behind && ready) {
    setReady(false);
  }
  // Until the first tiles are drawn, a bar over the map (TASK-058); an error
  // takes its place.
  const [loading, setLoading] = useState(true);
  // The page said it could not load (TASK-256): in place of the bar, the
  // words and «Retry», until the page loads. `erred` remembers it across the
  // reload, so `onError(null)` follows an error reported, and only that.
  const [failed, setFailed] = useState(false);
  const erred = useRef(false);
  const routeShown = useRef(false);
  const followed = useRef(false);
  const trackShown = useRef(false);
  // The track the page holds as one line, told with `showTrack` and its
  // new fixes after (TASK-496); null when it holds none, or another kind.
  const lineTold = useRef<LatLon[] | null>(null);
  // The pieces of a day of skiing or of a race the page holds, told with
  // `showLifts` or `showFlight` and their new points after (TASK-496 part
  // D): which kind, its groups of lines, and the labels drawn on them.
  const piecesTold = useRef<{
    kind: "lifts" | "flight";
    groups: Pieces;
    labels: string;
  } | null>(null);
  // Whether the page was told to stop blinking, under pocket mode's black
  // screen: nothing more of the progress until the screen is back.
  const stilled = useRef(false);
  // Framed on a track without a route (TASK-478): only when nothing is
  // followed and no route frames the map.
  const framesTrack = following === null && (route === null || route.length === 0);
  const liftsShown = useRef(false);
  const flightShown = useRef(false);
  const stopsShown = useRef(false);
  const othersShown = useRef(false);
  const ghostShown = useRef(false);
  // What lies over the top of the map, as the screen around it says
  // (TASK-443), and whether the page was told.
  const cover = useMapCover();
  const coverTold = useRef(false);
  const progressShown = useRef(false);
  const rejoinShown = useRef(false);
  const doubleTapAsked = useRef(false);
  const moveAsked = useRef(false);
  const turnAsked = useRef<Turn | null>(null);
  const focusAsked = useRef<{ point: LatLon } | null>(null);
  // The figure the page was told of last, and the framing it was asked.
  const canvasShown = useRef(false);
  const framed = useRef<number | null>(null);
  const anchoredShown = useRef(false);
  const guideShown = useRef(false);
  const rulerShown = useRef(false);
  const pickAsked = useRef(false);
  // The map's kind, chosen with its button (TASK-264), and the last one the
  // page was told.
  const kind = useMapKind();
  const kindAsked = useRef<MapKind>("standard");
  const along = useMemo(() => (route ? cumulative(route) : null), [route]);
  // In steps, so the map is not told of every metre.
  const doneM = progress ? doneMetres(progress) : null;
  // The line the progress is measured on, when it is not the route as
  // drawn: the same shape from where the run joined it (TASK-273).
  const runPoints =
    progress?.points !== undefined && progress.points !== route
      ? progress.points
      : null;
  const runAlong = runPoints === null ? null : (progress?.along ?? null);
  // Off the route, the way back to it (TASK-303), on the streets once the
  // engine found it (TASK-314).
  const rejoinFrom = progress?.rejoin?.from ?? null;
  const rejoinTo = progress?.rejoin?.to ?? null;
  const wayBack = progress?.wayBack ?? null;
  // Under the black screen of pocket mode nobody sees the blinking
  // (TASK-224), nor the run on the map (TASK-496): the page is told nothing
  // of the track, the runner, the compass and the progress until the screen
  // is back, and then once how things are.
  const pocket = [usePocketOn(), useMapCovered()].includes(true);

  const fail = (reason: string) => {
    setLoading(false);
    setFailed(true);
    erred.current = true;
    onError(reason);
  };

  const retry = () => {
    setFailed(false);
    setLoading(true);
    webView.current?.reload();
  };

  // Offline when it opened, back with the network on: the map that could
  // not load is loaded again as the app comes to the front (TASK-256).
  useEffect(() => {
    if (!failed) {
      return;
    }
    const watching = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        retry();
      }
    });
    return () => watching.remove();
  }, [failed]);

  // Before the route, so it is framed clear of the status bar and of the
  // buttons at once (TASK-443). None after some: framed as never told.
  useEffect(() => {
    if (!ready) {
      return;
    }
    if (cover !== null || coverTold.current) {
      webView.current?.injectJavaScript(pageScript(setCover(cover)));
      coverTold.current = cover !== null;
    }
  }, [ready, cover]);

  // A new start, even at the same place, centres the map on it again.
  useEffect(() => {
    if (ready && start) {
      webView.current?.injectJavaScript(pageScript(setPosition(start)));
    }
  }, [ready, start]);

  useEffect(() => {
    if (!ready) {
      return;
    }
    // Before the route, which frames the map and is sent last.
    // None after some: the routes of the last result go away.
    if (others.length > 0 || othersShown.current) {
      webView.current?.injectJavaScript(pageScript(showOthers(others)));
      othersShown.current = others.length > 0;
    }
  }, [ready, others]);

  // The shape under the route (TASK-442): it does not move the map either.
  // None after one: the shape of the last result goes away.
  useEffect(() => {
    if (!ready) {
      return;
    }
    const lines = ghost ?? NO_GHOST;
    if (lines.length > 0 || ghostShown.current) {
      webView.current?.injectJavaScript(pageScript(showGhost(lines)));
      ghostShown.current = lines.length > 0;
    }
  }, [ready, ghost]);

  // After the start, so the map frames the route rather than the start.
  useEffect(() => {
    if (!ready) {
      return;
    }
    if (route) {
      webView.current?.injectJavaScript(
        pageScript(showRoute(route, start, walks, onFoot, bearing)),
      );
      routeShown.current = true;
    } else if (routeShown.current) {
      webView.current?.injectJavaScript(pageScript(clearRoute()));
      routeShown.current = false;
    }
  }, [ready, route, start, walks, onFoot, bearing]);

  // After the route, so the map frames who was there with it (TASK-612).
  // None after some: the lines go away.
  const peopleShown = useRef(false);
  useEffect(() => {
    if (!ready) {
      peopleShown.current = false;
      return;
    }
    if (people.length > 0 || peopleShown.current) {
      const framedWith = [...(route ? [route] : []), ...(start ? [[start]] : [])];
      webView.current?.injectJavaScript(pageScript(showPeople(people, framedWith)));
      peopleShown.current = people.length > 0;
    }
  }, [ready, people, route, start]);

  useEffect(() => {
    if (!ready) {
      // A page that loads again holds no line.
      lineTold.current = null;
      piecesTold.current = null;
      return;
    }
    if (pocket) {
      return;
    }
    if (track && track.length > 1) {
      const frame = framesTrack;
      if (lifts !== null && lifts.length > 0) {
        const cut = splitAtLifts(track, lifts);
        const groups: Pieces = [cut.skied, cut.lifts];
        const labels = JSON.stringify(liftLabels);
        // As a day goes on, only its new points (TASK-496 part D); a lift
        // found, or new numbers, and the day is told whole.
        const told = piecesTold.current;
        const grown =
          frame || told === null || told.kind !== "lifts" || told.labels !== labels
            ? "other"
            : grownPieces(told.groups, groups);
        if (typeof grown === "object") {
          webView.current?.injectJavaScript(
            pageScript(extendPiece(grown.group === 0 ? "track" : "lifts", grown.added)),
          );
        } else if (grown === "other") {
          webView.current?.injectJavaScript(
            pageScript(showLifts(cut.skied, cut.lifts, liftLabels, frame)),
          );
        }
        piecesTold.current = frame ? null : { kind: "lifts", groups, labels };
        liftsShown.current = true;
        lineTold.current = null;
      } else if (flightAir !== null && flightAir.length > 0) {
        const cut = splitAtAir(track, flightAir);
        const groups: Pieces = [cut.foot, cut.air];
        const told = piecesTold.current;
        const grown =
          frame || told === null || told.kind !== "flight"
            ? "other"
            : grownPieces(told.groups, groups);
        if (typeof grown === "object") {
          webView.current?.injectJavaScript(
            pageScript(extendPiece(grown.group === 0 ? "track" : "air", grown.added)),
          );
        } else if (grown === "other") {
          webView.current?.injectJavaScript(
            pageScript(showFlight(cut.foot, cut.air, frame)),
          );
        }
        piecesTold.current = frame ? null : { kind: "flight", groups, labels: "" };
        flightShown.current = true;
        lineTold.current = null;
      } else {
        piecesTold.current = null;
        // A run as it is recorded: only its new fixes, after the line the
        // page holds (TASK-496). Anything else is told whole.
        const told = frame ? null : lineTold.current;
        const grown = told === null ? "other" : grownFrom(told, track);
        if (told !== null && grown === "longer") {
          webView.current?.injectJavaScript(
            pageScript(extendTrack(track.slice(told.length))),
          );
        } else if (grown !== "same") {
          webView.current?.injectJavaScript(
            pageScript(frame ? showTrackFramed(track) : showTrack(track)),
          );
        }
        lineTold.current = track;
      }
      trackShown.current = true;
    } else if (trackShown.current) {
      webView.current?.injectJavaScript(pageScript(clearTrack()));
      trackShown.current = false;
      lineTold.current = null;
      piecesTold.current = null;
    }
    if ((!track || lifts === null || lifts.length === 0) && liftsShown.current) {
      webView.current?.injectJavaScript(pageScript(clearLifts()));
      liftsShown.current = false;
    }
    if (
      (!track || flightAir === null || flightAir.length === 0) &&
      flightShown.current
    ) {
      webView.current?.injectJavaScript(pageScript(clearFlight()));
      flightShown.current = false;
    }
  }, [ready, pocket, track, lifts, liftLabels, flightAir, framesTrack]);

  useEffect(() => {
    if (!ready) {
      return;
    }
    if (stops && stops.length > 0) {
      webView.current?.injectJavaScript(pageScript(showStops(stops)));
      stopsShown.current = true;
    } else if (stopsShown.current) {
      webView.current?.injectJavaScript(pageScript(clearStops()));
      stopsShown.current = false;
    }
  }, [ready, stops]);

  // Navigating: the map stays on the runner. After, the whole route again.
  useEffect(() => {
    if (!ready || pocket) {
      return;
    }
    if (following) {
      webView.current?.injectJavaScript(pageScript(follow(following, heading)));
      followed.current = true;
    } else if (followed.current) {
      followed.current = false;
      webView.current?.injectJavaScript(pageScript(stopFollow()));
      if (route) {
        webView.current?.injectJavaScript(
          pageScript(showRoute(route, start, walks, onFoot, bearing)),
        );
      }
    }
    // Only a new position moves the map, and the heading comes with it; the
    // route effect above draws the route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pocket, following]);

  // On «Compass», where the phone points (TASK-431): the arrow turns with
  // the map though the runner stands still. Told once off the page, so the
  // cone closes; never before the page has said anything.
  const faced = useRef(false);
  const facingDeg = facing === null ? null : Math.round(facing) % 360;
  useEffect(() => {
    if (!ready || pocket || (facingDeg === null && !faced.current)) {
      return;
    }
    faced.current = facingDeg !== null;
    webView.current?.injectJavaScript(pageScript(face(facingDeg)));
  }, [ready, pocket, facingDeg]);

  // Running the route: cut where the runner is. After, the route whole again.
  useEffect(() => {
    if (!ready) {
      stilled.current = false;
      return;
    }
    if (pocket && stilled.current) {
      return;
    }
    stilled.current = pocket;
    if (route && along && doneM !== null) {
      // A route joined away from its start has no walks: it is not a word.
      const split =
        runPoints !== null && runAlong !== null
          ? splitRoute(runPoints, runAlong, doneM)
          : splitRoute(route, along, doneM, walks);
      webView.current?.injectJavaScript(pageScript(showProgress(split, !pocket)));
      progressShown.current = true;
    } else if (progressShown.current) {
      webView.current?.injectJavaScript(pageScript(clearProgress()));
      progressShown.current = false;
    }
  }, [ready, route, along, walks, doneM, pocket, runPoints, runAlong]);

  // Off the route: dots from the runner to where it goes on, moved with
  // each fix (TASK-303), along the streets of the way back when there is one
  // (TASK-314). Back on it, or the run over, none.
  useEffect(() => {
    if (!ready || pocket) {
      return;
    }
    if (rejoinFrom !== null && rejoinTo !== null) {
      const line =
        wayBack === null ? [rejoinFrom, rejoinTo] : wayLineFrom(wayBack, rejoinFrom);
      webView.current?.injectJavaScript(pageScript(showRejoinLine(line)));
      rejoinShown.current = true;
    } else if (rejoinShown.current) {
      webView.current?.injectJavaScript(pageScript(clearRejoin()));
      rejoinShown.current = false;
    }
  }, [ready, pocket, rejoinFrom, rejoinTo, wayBack]);

  // Asked for only where a double tap means something: elsewhere it zooms.
  const wantsDoubleTap = onDoubleTap !== undefined;
  useEffect(() => {
    if (!ready) {
      return;
    }
    if (wantsDoubleTap || doubleTapAsked.current) {
      webView.current?.injectJavaScript(pageScript(setDoubleTap(wantsDoubleTap)));
      doubleTapAsked.current = wantsDoubleTap;
    }
  }, [ready, wantsDoubleTap]);

  // Asked for only while the user moves a shape: elsewhere a finger drags
  // the map.
  useEffect(() => {
    if (!ready) {
      return;
    }
    if (moving || moveAsked.current) {
      webView.current?.injectJavaScript(pageScript(setMove(moving)));
      moveAsked.current = moving;
    }
  }, [ready, moving]);

  // After the route, which turns the map as its drawing: a tap on the north
  // arrow is asked of the map once, not again when the page loads again.
  useEffect(() => {
    if (pocket) {
      // Asked once the screen is back, if it is still to ask.
      return;
    }
    if (ready && turn !== null && turn !== turnAsked.current) {
      webView.current?.injectJavaScript(pageScript(turnMap(turn.bearing)));
    }
    turnAsked.current = turn;
  }, [ready, pocket, turn]);

  // A place tapped under the map: asked of the map once, as the north arrow.
  useEffect(() => {
    if (ready && focus !== null && focus !== focusAsked.current) {
      webView.current?.injectJavaScript(pageScript(focusMap(focus.point)));
    }
    focusAsked.current = focus;
  }, [ready, focus]);

  // After the route, which a figure takes the place of: told each new
  // figure, framed once for each new `framing`, and again when the page
  // loads again.
  useEffect(() => {
    if (!ready) {
      framed.current = null;
      return;
    }
    if (canvas) {
      webView.current?.injectJavaScript(
        pageScript(
          setCanvas({
            mode: canvas.mode,
            lines: canvas.lines,
            links: canvas.links,
            bendable: canvas.bendable,
            cornered: canvas.cornered,
            marks: canvas.marks,
            centre: canvas.centre,
            shrink: canvas.shrink,
            grow: canvas.grow,
            choosing: canvas.choosing,
            chosen: canvas.chosen,
            box: canvas.box,
            frame: canvas.framing !== framed.current,
            start: canvas.start,
            startLine: canvas.startLine,
            startEnds: canvas.startEnds,
          }),
        ),
      );
      framed.current = canvas.framing;
      canvasShown.current = true;
    } else if (canvasShown.current) {
      webView.current?.injectJavaScript(pageScript(clearCanvas()));
      canvasShown.current = false;
      framed.current = null;
    }
  }, [ready, canvas]);

  // The photo to trace, under the figure (TASK-347 part E3): told each
  // change, and again when the page loads again; it goes with the figure.
  const guide = canvas?.guide ?? null;
  useEffect(() => {
    if (!ready) {
      guideShown.current = false;
      return;
    }
    if (canvas && guide) {
      webView.current?.injectJavaScript(pageScript(setGuide(guide)));
      guideShown.current = true;
    } else if (canvas && guideShown.current) {
      webView.current?.injectJavaScript(pageScript(setGuide(null)));
      guideShown.current = false;
    } else if (!canvas) {
      guideShown.current = false;
    }
    // A canvas told again keeps the photo the page drew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, guide, canvas === null]);

  // The ruler of «Measure» (TASK-347 part E4), the same way: told each
  // change, and again when the page loads again; it goes with the figure.
  const ruler = canvas?.ruler ?? null;
  useEffect(() => {
    if (!ready) {
      rulerShown.current = false;
      return;
    }
    if (canvas && ruler) {
      webView.current?.injectJavaScript(pageScript(setRuler(ruler)));
      rulerShown.current = true;
    } else if (canvas && rulerShown.current) {
      webView.current?.injectJavaScript(pageScript(setRuler(null)));
      rulerShown.current = false;
    } else if (!canvas) {
      rulerShown.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, ruler, canvas === null]);

  // After the figure, which it is drawn with (TASK-347 part C): told each
  // change, and again when the page loads again; cleared with the figure.
  useEffect(() => {
    if (!ready) {
      anchoredShown.current = false;
      return;
    }
    if (canvas && anchored) {
      webView.current?.injectJavaScript(pageScript(setAnchored(anchored)));
      anchoredShown.current = true;
    } else if (canvas && anchoredShown.current) {
      webView.current?.injectJavaScript(
        pageScript(setAnchored({ ghost: false, snapped: [], far: [] })),
      );
      anchoredShown.current = false;
    } else if (!canvas) {
      anchoredShown.current = false;
    }
    // A canvas told again keeps what the page drew of it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, anchored, canvas === null]);

  // After the start, which the map is framed on: asked for only while the
  // start is chosen on the map (TASK-292), and again when the page loads
  // again.
  useEffect(() => {
    if (!ready) {
      return;
    }
    if (picking || pickAsked.current) {
      webView.current?.injectJavaScript(pageScript(setPick(picking)));
      pickAsked.current = picking;
    }
  }, [ready, picking]);

  // A page that loads is standard: told the kind when it is another, and
  // each new kind after. The camera and the route stay as they are.
  useEffect(() => {
    if (ready && (kind !== "standard" || kindAsked.current !== "standard")) {
      webView.current?.injectJavaScript(pageScript(setKind(kind)));
      kindAsked.current = kind;
    }
  }, [ready, kind]);

  if (behind) {
    return <View style={style} />;
  }

  return (
    <View style={style}>
      <WebView
        ref={webView}
        testID="map"
        style={styles.page}
        source={{ html: page }}
        originWhitelist={["*"]}
        onLoadStart={() => {
          setReady(false);
          setLoading(true);
          // A page that loads is north-up.
          onTurned?.(0);
        }}
        onMessage={(event) => {
          const message = parsePageMessage(event.nativeEvent.data);
          if (message?.type === "ready") {
            setReady(true);
          } else if (message?.type === "loaded") {
            setLoading(false);
            setFailed(false);
            if (erred.current) {
              erred.current = false;
              onError(null);
            }
          } else if (message?.type === "doubleTap") {
            onDoubleTap?.();
          } else if (message?.type === "moved") {
            onMoved?.(message.by);
          } else if (message?.type === "turned") {
            onTurned?.(message.bearing);
          } else if (message?.type === "drawn") {
            onCanvas?.({
              type: "drawn",
              line: message.line.map(fromLngLat),
              metresPerPx: message.metresPerPx,
            });
          } else if (message?.type === "bent") {
            onCanvas?.({
              type: "bent",
              from: fromLngLat(message.from),
              to: fromLngLat(message.to),
              metresPerPx: message.metresPerPx,
            });
          } else if (message?.type === "figure") {
            onCanvas?.({
              type: "figure",
              centre: fromLngLat(message.centre),
              factor: message.factor,
              done: message.done,
              ...(message.turn ? { turn: message.turn } : {}),
            });
          } else if (message?.type === "tapped") {
            onCanvas?.({
              type: "tapped",
              point: fromLngLat(message.lngLat),
              metresPerPx: message.metresPerPx,
            });
          } else if (message?.type === "started") {
            onCanvas?.({
              type: "started",
              point: fromLngLat(message.lngLat),
              metresPerPx: message.metresPerPx,
            });
          } else if (message?.type === "guide") {
            onCanvas?.({
              type: "guide",
              by: fromLngLat(message.by),
              factor: message.factor,
            });
          } else if (message?.type === "centre") {
            const point = fromLngLat(message.lngLat);
            if (picking) {
              onCentre?.(point);
            } else {
              onCanvas?.({ type: "centre", point });
            }
          } else if (message?.type === "error") {
            fail(message.message);
          }
        }}
        onError={(event) => fail(event.nativeEvent.description)}
        onShouldStartLoadWithRequest={(request) => {
          if (isExternalUrl(request.url)) {
            void Linking.openURL(request.url);
            return false;
          }
          return true;
        }}
        onOpenWindow={(event) => {
          if (isExternalUrl(event.nativeEvent.targetUrl)) {
            void Linking.openURL(event.nativeEvent.targetUrl);
          }
        }}
        // iOS may stop the page to free memory: without a reload it stays white.
        onContentProcessDidTerminate={() => webView.current?.reload()}
      />
      {over}
      {loading && !failed && (
        <View style={styles.loading} pointerEvents="none">
          <MapLoadingBar />
        </View>
      )}
      {failed && (
        <View style={styles.failed}>
          <Text style={styles.failedText}>
            {t("The map could not be loaded. Check the network.")}
          </Text>
          <Pressable style={styles.retry} onPress={retry} accessibilityRole="button">
            <Text style={styles.retryText}>{t("Retry")}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.map.background,
  },
  // In the middle of the map, still blank while it loads: clear of the way
  // back above and of the attribution below.
  loading: {
    position: "absolute",
    top: "50%",
    left: "20%",
    right: "20%",
    marginTop: -space.xs,
  },
  // Where the bar was, the words and the button, on the blank map.
  failed: {
    position: "absolute",
    top: "50%",
    left: "15%",
    right: "15%",
    marginTop: -space.xxl,
    alignItems: "center",
    gap: space.md,
  },
  failedText: {
    color: color.text,
    fontSize: fontSize.body,
    textAlign: "center",
  },
  retry: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  retryText: {
    color: color.text,
    fontWeight: fontWeight.bold,
  },
});
