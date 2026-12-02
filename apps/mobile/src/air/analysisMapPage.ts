import type { LatLon } from "@shaperoute/shared-types";

import type { Language } from "../i18n/languages";
import { kindLayers, PITCH_3D, TERRAIN_SPEC, withKinds } from "../map/mapKindStyle";
import {
  MAPLIBRE_CSS_SRI,
  MAPLIBRE_CSS_URL,
  MAPLIBRE_JS_SRI,
  MAPLIBRE_JS_URL,
} from "../map/mapPage";
import { LABEL_FONT, mapStyleFor } from "../map/mapStyle";
import { type Palette, vario } from "../theme/tokens";
import { bearingBetween } from "./airGeometry";
import { type ThermalPart, trackOfFixes } from "./flightAnalysis";
import type { FlightFix } from "./flightArchive";
import { varioPieces } from "./flightMapData";
import { PILOT_PX, TRACK_WIDTH, VARIO_STOPS } from "./flightMapPage";
import { UNIT_LABEL, type VarioUnit, varioText } from "./flightUnits";
import { xcFeatures } from "./xcMapData";
import type { XcScore } from "./xcScore";

/**
 * The map of «Flight analysis» (TASK-479 part F3c, ADR-0388 addition F, A2
 * of the part): MapLibre in a WebView, as the flight map (A1), but for a
 * flight already flown. It draws:
 * - the hills in 3D (the app's terrain), the whole flight in view, tilted;
 * - the track in the colours of the climb, the flight map's scale;
 * - the XC score (F2): its legs in the text's colour (the track has the
 *   yellow), a triangle's gap dashed, the turnpoints numbered;
 * - each thermal with its average climb, numbers only;
 * - the take-off, and the pilot as an arrow at the time of the cursor.
 *
 * The replay is the phone's: it moves the page's cursor (the charts' one)
 * ×1, ×10 or ×60 and tells the page where the pilot was. Here the pure
 * parts of it: where the pilot was at a time, and the next time.
 */

export const REPLAY_SPEEDS = [1, 10, 60] as const;
export type ReplaySpeed = (typeof REPLAY_SPEEDS)[number];
/** The replay moves the cursor this often, ms of the phone's clock. */
export const REPLAY_TICK_MS = 100;
/** Around the flight, when the map takes it all in, points. */
export const FIT_PADDING_PX = 36;
/** Tilted, the map takes the flight in from this much farther. */
export const TILT_ZOOM_OUT = 0.6;

type Position = [number, number];

const lonLat = ([lat, lon]: LatLon): Position => [lon, lat];

/** The cursor one tick later at `speed`; never past the end. */
export function nextReplayMs(
  atMs: number,
  speed: ReplaySpeed,
  endMs: number,
  tickMs: number = REPLAY_TICK_MS,
): number {
  return Math.min(endMs, atMs + tickMs * speed);
}

/** Where the replay starts: from the cursor, or from the take-off when
 * there is none or it is at the end. */
export function replayStartMs(
  cursorMs: number | null,
  startMs: number,
  endMs: number,
): number {
  return cursorMs === null || cursorMs >= endMs || cursorMs < startMs
    ? startMs
    : cursorMs;
}

export type PilotPlace = { point: LatLon; headingDeg: number | null };

/** Where the pilot was at `atMs`, between the two fixes around it, and the
 * way they went; null with no fix. Before the first fix, the first; after
 * the last, the last. */
export function pilotAt(fixes: readonly FlightFix[], atMs: number): PilotPlace | null {
  if (fixes.length === 0) {
    return null;
  }
  if (fixes.length === 1 || atMs <= fixes[0].timeMs) {
    return {
      point: fixes[0].point,
      headingDeg:
        fixes.length > 1 ? bearingBetween(fixes[0].point, fixes[1].point) : null,
    };
  }
  // The first fix at or after the time: a binary search, the replay asks
  // ten times a second.
  let low = 1;
  let high = fixes.length - 1;
  if (atMs >= fixes[high].timeMs) {
    const [a, b] = [fixes[high - 1], fixes[high]];
    return { point: b.point, headingDeg: bearingBetween(a.point, b.point) };
  }
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (fixes[middle].timeMs < atMs) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  const [a, b] = [fixes[low - 1], fixes[low]];
  const span = b.timeMs - a.timeMs;
  const share = span <= 0 ? 1 : (atMs - a.timeMs) / span;
  return {
    point: [
      a.point[0] + (b.point[0] - a.point[0]) * share,
      a.point[1] + (b.point[1] - a.point[1]) * share,
    ],
    headingDeg: bearingBetween(a.point, b.point),
  };
}

type LineFeature = {
  type: "Feature";
  properties: { v: number };
  geometry: { type: "LineString"; coordinates: Position[] };
};

type PointFeature = {
  type: "Feature";
  properties: { label: string };
  geometry: { type: "Point"; coordinates: Position };
};

export type Collection<F> = { type: "FeatureCollection"; features: F[] };

/** The track in pieces coloured by their climb, as the flight map's. */
export function trackFeatures(fixes: readonly FlightFix[]): Collection<LineFeature> {
  return {
    type: "FeatureCollection",
    features: varioPieces(trackOfFixes(fixes)).map((piece) => ({
      type: "Feature",
      properties: { v: piece.climbMps },
      geometry: { type: "LineString", coordinates: piece.line },
    })),
  };
}

/** Each thermal at its middle, with its average climb in the pilot's unit. */
export function thermalFeatures(
  thermals: readonly ThermalPart[],
  unit: VarioUnit,
): Collection<PointFeature> {
  return {
    type: "FeatureCollection",
    features: thermals.map((one) => ({
      type: "Feature",
      properties: { label: `${varioText(one.avgClimbMps, unit)} ${UNIT_LABEL[unit]}` },
      geometry: { type: "Point", coordinates: lonLat(one.centre) },
    })),
  };
}

/** The flight's box, [[west, south], [east, north]]; null without fixes. */
export function flightBounds(fixes: readonly FlightFix[]): [Position, Position] | null {
  if (fixes.length === 0) {
    return null;
  }
  let [south, west] = fixes[0].point;
  let [north, east] = fixes[0].point;
  for (const { point } of fixes) {
    south = Math.min(south, point[0]);
    north = Math.max(north, point[0]);
    west = Math.min(west, point[1]);
    east = Math.max(east, point[1]);
  }
  return [
    [west, south],
    [east, north],
  ];
}

/** What the page is told once: the flight, drawn. */
export type AnalysisFlight = {
  track: Collection<LineFeature>;
  thermals: Collection<PointFeature>;
  xc: unknown;
  takeoff: Position;
  bounds: [Position, Position];
};

export function analysisFlightOf(
  fixes: readonly FlightFix[],
  thermals: readonly ThermalPart[],
  xc: XcScore | null,
  unit: VarioUnit,
): AnalysisFlight | null {
  const bounds = flightBounds(fixes);
  if (bounds === null) {
    return null;
  }
  return {
    track: trackFeatures(fixes),
    thermals: thermalFeatures(thermals, unit),
    xc: xc === null ? { type: "FeatureCollection", features: [] } : xcFeatures(xc),
    takeoff: lonLat(fixes[0].point),
    bounds,
  };
}

function toScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function buildAnalysisMapPage(palette: Palette, language: Language): string {
  const style = withKinds(mapStyleFor(palette, language));
  const layers = kindLayers(style);
  const lineColor = ["interpolate", ["linear"], ["get", "v"], ...VARIO_STOPS.flat()];
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${MAPLIBRE_CSS_URL}" integrity="${MAPLIBRE_CSS_SRI}" crossorigin="anonymous">
<style>
  html, body, #map { margin: 0; width: 100%; height: 100%; background: ${palette.map.background}; }
  .maplibregl-ctrl.maplibregl-ctrl-attrib { font-size: 9px; }
  .pilot { width: ${PILOT_PX}px; height: ${PILOT_PX}px; line-height: 0; pointer-events: none; }
</style>
</head>
<body>
<div id="map"></div>
<script src="${MAPLIBRE_JS_URL}" integrity="${MAPLIBRE_JS_SRI}" crossorigin="anonymous"></script>
<script>
  var STYLE = ${toScript(style)};
  var SHOWN = ${toScript(layers["3d"])};
  var TERRAIN = ${toScript(TERRAIN_SPEC)};
  var PITCH_3D = ${PITCH_3D};
  var NONE = { type: "FeatureCollection", features: [] };
  var marker = null;
  var pilotShown = false;

  function post(message) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  }

  function setData(id, data) {
    var source = typeof map === "undefined" ? null : map.getSource(id);
    if (source) {
      source.setData(data);
    }
  }

  if (typeof maplibregl === "undefined") {
    post({ type: "error" });
  } else {
    var map = new maplibregl.Map({
      container: "map",
      style: STYLE,
      center: [11, 46],
      zoom: 11,
      attributionControl: false,
      doubleClickZoom: false,
      keyboard: false,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }));
    map.on("error", function () {});
    map.once("idle", function () {
      // The credits folded behind their «i», not over the flight.
      var credits = document.querySelectorAll ? document.querySelectorAll(".maplibregl-compact-show") : [];
      for (var i = 0; i < credits.length; i += 1) {
        credits[i].classList.remove("maplibregl-compact-show");
      }
      post({ type: "loaded" });
    });
    map.on("load", function () {
      // The hills in 3D: the layers of the app's 3D map, and its terrain.
      STYLE.layers.forEach(function (layer) {
        if (map.getLayer(layer.id)) {
          map.setLayoutProperty(layer.id, "visibility", SHOWN.indexOf(layer.id) >= 0 ? "visible" : "none");
        }
      });
      map.setTerrain(TERRAIN);
      map.addSource("analysis-track", { type: "geojson", data: NONE });
      map.addLayer({
        id: "analysis-track",
        type: "line",
        source: "analysis-track",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ${toScript(lineColor)}, "line-width": ${TRACK_WIDTH} },
      });
      // The XC score (F2), over the track: the legs in the text's colour,
      // the gap of a triangle dashed, the turnpoints numbered.
      map.addSource("analysis-xc", { type: "geojson", data: NONE });
      map.addLayer({
        id: "analysis-xc-leg",
        type: "line",
        source: "analysis-xc",
        filter: ["==", ["get", "part"], "leg"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ${toScript(palette.text)}, "line-width": 2.5, "line-opacity": 0.9 },
      });
      map.addLayer({
        id: "analysis-xc-gap",
        type: "line",
        source: "analysis-xc",
        filter: ["==", ["get", "part"], "gap"],
        layout: { "line-cap": "round" },
        paint: {
          "line-color": ${toScript(palette.text)},
          "line-width": 2,
          "line-dasharray": [1.5, 1.5],
        },
      });
      map.addLayer({
        id: "analysis-xc-turnpoint",
        type: "circle",
        source: "analysis-xc",
        filter: ["==", ["get", "part"], "turnpoint"],
        paint: {
          "circle-radius": 10,
          "circle-color": ${toScript(palette.text)},
          "circle-stroke-color": ${toScript(palette.background)},
          "circle-stroke-width": 1.5,
        },
      });
      map.addLayer({
        id: "analysis-xc-number",
        type: "symbol",
        source: "analysis-xc",
        filter: ["==", ["get", "part"], "turnpoint"],
        layout: {
          "text-field": ["get", "label"],
          "text-font": ${toScript(LABEL_FONT)},
          "text-size": 12,
          "text-allow-overlap": true,
        },
        paint: { "text-color": ${toScript(palette.background)} },
      });
      // The thermals: a dot in the climb's colour, the average climb by it;
      // under the score, so its numbers stay on top.
      map.addSource("analysis-thermals", { type: "geojson", data: NONE });
      map.addLayer({
        id: "analysis-thermal-dot",
        type: "circle",
        source: "analysis-thermals",
        paint: {
          "circle-radius": 5,
          "circle-color": ${toScript(vario.climb)},
          "circle-stroke-color": ${toScript(palette.background)},
          "circle-stroke-width": 1.5,
        },
      }, "analysis-xc-leg");
      map.addLayer({
        id: "analysis-thermal-label",
        type: "symbol",
        source: "analysis-thermals",
        layout: {
          "text-field": ["get", "label"],
          "text-font": ${toScript(LABEL_FONT)},
          "text-size": 12,
          "text-offset": [0, -1.3],
          "text-anchor": "bottom",
        },
        paint: {
          "text-color": ${toScript(palette.text)},
          "text-halo-color": ${toScript(palette.background)},
          "text-halo-width": 1.5,
        },
      }, "analysis-xc-leg");
      map.addSource("analysis-takeoff", { type: "geojson", data: NONE });
      map.addLayer({
        id: "analysis-takeoff",
        type: "circle",
        source: "analysis-takeoff",
        paint: {
          "circle-radius": 7,
          "circle-color": ${toScript(palette.surface)},
          "circle-stroke-color": ${toScript(palette.text)},
          "circle-stroke-width": 3,
        },
      });
      var element = document.createElement("div");
      element.className = "pilot";
      element.innerHTML =
        '<svg viewBox="0 0 24 24" width="${PILOT_PX}" height="${PILOT_PX}">' +
        '<path d="M12 2 L20 21 L12 16.5 L4 21 Z" fill=${toScript(palette.accent)} ' +
        'stroke=${toScript(palette.onAccent)} stroke-width="1.6" stroke-linejoin="round"/></svg>';
      marker = new maplibregl.Marker({
        element: element,
        rotationAlignment: "map",
        pitchAlignment: "map",
      });
      post({ type: "ready" });
    });
  }

  // The flight, once: drawn, and all of it in view, tilted over the hills.
  function setFlight(flight) {
    setData("analysis-track", flight.track);
    setData("analysis-xc", flight.xc);
    setData("analysis-thermals", flight.thermals);
    setData("analysis-takeoff", {
      type: "Feature",
      properties: {},
      geometry: { type: "Point", coordinates: flight.takeoff },
    });
    map.fitBounds(flight.bounds, { padding: ${FIT_PADDING_PX}, duration: 0 });
    // Tilted, the far side of the box goes up and out: a little farther.
    map.easeTo({
      pitch: PITCH_3D,
      zoom: map.getZoom() - ${TILT_ZOOM_OUT},
      duration: 600,
      essential: true,
    });
  }

  // The pilot at the cursor; the camera stays where the pilot set it.
  function setPilot(lat, lon, headingDeg) {
    if (marker === null) {
      return;
    }
    marker.setLngLat([lon, lat]);
    if (headingDeg !== null) {
      marker.setRotation(headingDeg);
    }
    if (!pilotShown) {
      pilotShown = true;
      marker.addTo(map);
    }
  }

  window.analysis = { setFlight: setFlight, setPilot: setPilot };
</script>
</body>
</html>`;
}
