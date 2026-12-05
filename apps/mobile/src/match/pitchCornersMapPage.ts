import type { LatLon, MatchPitch } from "@shaperoute/shared-types";

import type { Language } from "../i18n/languages";
import { MAPLIBRE_SCRIPT_SLOT, MAPLIBRE_STYLE_SLOT } from "../map/mapPage";
import { mapStyleFor } from "../map/mapStyle";
import type { Palette } from "../theme/tokens";

/**
 * The map of the two taps on the pitch's corners (TASK-552 part B5c,
 * ADR-0436): MapLibre in a WebView with the app's style, a page of its own
 * as the takeoffs' (takeoffs/takeoffsMapPage.ts). It opens on the match's
 * track, white as on the map of the end; a tap tells where. The corners
 * tapped are white dots, the pitch they make an orange outline (the heat
 * map's colour): never the yellow, which is the route's. It does not turn,
 * so the pitch is tapped as it lies. The attribution of OpenStreetMap is
 * always visible, never folded.
 *
 * The phone calls `window.corners.*`; the page tells `ready`, `loaded`,
 * `error` and `tap`.
 */

export const ATTRIBUTION = "© OpenStreetMap contributors";
export const FIT_PADDING = 24;
export const TAP_RADIUS = 7;

function toScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** The south-west and north-east corners around `points`, as [lon, lat]. */
export function boundsOf(
  points: readonly LatLon[],
): [[number, number], [number, number]] {
  const lats = points.map((point) => point[0]);
  const lons = points.map((point) => point[1]);
  return [
    [Math.min(...lons), Math.min(...lats)],
    [Math.max(...lons), Math.max(...lats)],
  ];
}

/** The corners tapped, as the page draws them. */
export function tapsCollection(taps: readonly LatLon[]): unknown {
  return {
    type: "FeatureCollection",
    features: taps.map(([lat, lon]) => ({
      type: "Feature",
      properties: {},
      geometry: { type: "Point", coordinates: [lon, lat] },
    })),
  };
}

/** The pitch the taps make, as the page draws it; none yet, empty. */
export function pitchCollection(pitch: MatchPitch | null): unknown {
  if (pitch === null) {
    return { type: "FeatureCollection", features: [] };
  }
  const ring = [...pitch.corners, pitch.corners[0]].map(([lat, lon]) => [lon, lat]);
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: [ring] },
      },
    ],
  };
}

export function buildPitchCornersMapPage(
  palette: Palette,
  language: Language,
  track: readonly LatLon[],
): string {
  const style = mapStyleFor(palette, language);
  const line = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates: track.map(([lat, lon]) => [lon, lat]),
    },
  };
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
${MAPLIBRE_STYLE_SLOT}
<style>
  html, body, #map { margin: 0; width: 100%; height: 100%; background: ${palette.map.background}; }
  .maplibregl-ctrl.maplibregl-ctrl-attrib { font-size: 10px; }
</style>
</head>
<body>
<div id="map"></div>
${MAPLIBRE_SCRIPT_SLOT}
<script>
  var STYLE = ${toScript(style)};
  var TRACK = ${toScript(line)};
  var BOUNDS = ${toScript(track.length > 0 ? boundsOf(track) : null)};
  var NONE = { type: "FeatureCollection", features: [] };

  function post(message) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  }

  if (typeof maplibregl === "undefined" || BOUNDS === null) {
    post({ type: "error" });
  } else {
    var map = new maplibregl.Map({
      container: "map",
      style: STYLE,
      bounds: BOUNDS,
      fitBoundsOptions: { padding: ${FIT_PADDING} },
      attributionControl: false,
      dragRotate: false,
      touchPitch: false,
      keyboard: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(
      new maplibregl.AttributionControl({
        compact: false,
        customAttribution: ${toScript(ATTRIBUTION)},
      }),
    );
    map.on("error", function () {});
    map.once("idle", function () {
      post({ type: "loaded" });
    });

    map.on("load", function () {
      map.addSource("track", { type: "geojson", data: TRACK });
      map.addSource("pitch", { type: "geojson", data: NONE });
      map.addSource("taps", { type: "geojson", data: NONE });
      map.addLayer({
        id: "track",
        type: "line",
        source: "track",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ${toScript(palette.text)},
          "line-width": 2,
          "line-opacity": 0.8,
        },
      });
      map.addLayer({
        id: "pitch-fill",
        type: "fill",
        source: "pitch",
        paint: { "fill-color": ${toScript(palette.hue.orange)}, "fill-opacity": 0.2 },
      });
      map.addLayer({
        id: "pitch-line",
        type: "line",
        source: "pitch",
        paint: { "line-color": ${toScript(palette.hue.orange)}, "line-width": 2.5 },
      });
      map.addLayer({
        id: "taps",
        type: "circle",
        source: "taps",
        paint: {
          "circle-radius": ${TAP_RADIUS},
          "circle-color": ${toScript(palette.text)},
          "circle-stroke-color": ${toScript(palette.map.background)},
          "circle-stroke-width": 2,
        },
      });
      map.on("click", function (event) {
        post({ type: "tap", lat: event.lngLat.lat, lon: event.lngLat.lng });
      });
      post({ type: "ready" });
    });
  }

  function setTaps(data) {
    var source = typeof map === "undefined" ? null : map.getSource("taps");
    if (source) {
      source.setData(data);
    }
  }

  function setPitch(data) {
    var source = typeof map === "undefined" ? null : map.getSource("pitch");
    if (source) {
      source.setData(data);
    }
  }

  window.corners = { setTaps: setTaps, setPitch: setPitch };
</script>
</body>
</html>`;
}

export type PitchCornersMapMessage =
  | { type: "ready" }
  | { type: "loaded" }
  | { type: "error" }
  | { type: "tap"; lat: number; lon: number };

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export function parsePitchCornersMapMessage(
  data: string,
): PitchCornersMapMessage | null {
  try {
    const message: unknown = JSON.parse(data);
    if (typeof message !== "object" || message === null) {
      return null;
    }
    const one = message as Record<string, unknown>;
    if (one.type === "ready" || one.type === "loaded" || one.type === "error") {
      return { type: one.type };
    }
    if (
      one.type === "tap" &&
      isNumber(one.lat) &&
      isNumber(one.lon) &&
      Math.abs(one.lat) <= 90 &&
      Math.abs(one.lon) <= 180
    ) {
      return { type: "tap", lat: one.lat, lon: one.lon };
    }
    return null;
  } catch {
    return null;
  }
}
