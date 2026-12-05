import type { WaterSportSpot } from "@shaperoute/shared-types";

import type { Language } from "../i18n/languages";
import { MAPLIBRE_SCRIPT_SLOT, MAPLIBRE_STYLE_SLOT } from "../map/mapPage";
import { mapStyleFor } from "../map/mapStyle";
import type { Palette } from "../theme/tokens";
import { toScript } from "../ui/toScript";

/**
 * The map of spots of the four sports on the water (TASK-533 part E,
 * ADR-0428 clarification E), made as the map of takeoffs
 * (takeoffs/takeoffsMapPage.ts): MapLibre in a WebView with the app's
 * style. It moves under a finger; when it stops it tells the box it shows,
 * and the phone sends back the spots of that box. A spot of `sport=*` is a
 * filled dot in the text's colour, a sailing club or a marina a ring in the
 * muted one: never the yellow, which is the route's. Their names show when
 * the map is close enough. A tap on a spot tells its id. The attribution of
 * OpenStreetMap is always visible, never folded.
 *
 * The phone calls `window.spots.*`; the page tells `ready`, `loaded`,
 * `error`, `box` and `spot`.
 */

/** Where the map starts without a place: Lake Garda and the Ligurian and
 * upper Adriatic coasts. */
export const START_CENTER: [number, number] = [45.0, 10.5];
export const START_ZOOM = 6;
/** A place known: about thirty kilometres around. */
export const PLACE_ZOOM = 10;
/** From here on the names of the spots are written. */
export const NAMES_ZOOM = 11;
export const DOT_RADIUS = 6;
export const SELECTED_RADIUS = 10;
export const ATTRIBUTION = "© OpenStreetMap contributors";

/** The spots as the page draws them: a club and a marina are both a ring. */
export function spotsCollection(spots: readonly WaterSportSpot[]): unknown {
  return {
    type: "FeatureCollection",
    features: spots.map((spot) => ({
      type: "Feature",
      id: spot.id,
      properties: {
        id: spot.id,
        ring: spot.kind !== "spot",
        name: spot.name ?? "",
      },
      geometry: { type: "Point", coordinates: [spot.lon, spot.lat] },
    })),
  };
}

export function buildSpotsMapPage(
  palette: Palette,
  language: Language,
  center: [number, number] | null,
): string {
  const style = mapStyleFor(palette, language);
  const [lat, lon] = center ?? START_CENTER;
  const zoom = center === null ? START_ZOOM : PLACE_ZOOM;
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
  var NONE = { type: "FeatureCollection", features: [] };
  var selected = null;

  function post(message) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  }

  if (typeof maplibregl === "undefined") {
    post({ type: "error" });
  } else {
    var map = new maplibregl.Map({
      container: "map",
      style: STYLE,
      center: [${lon}, ${lat}],
      zoom: ${zoom},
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

    function tellBox() {
      var b = map.getBounds();
      post({
        type: "box",
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
        zoom: map.getZoom(),
      });
    }

    map.on("load", function () {
      map.addSource("spots", { type: "geojson", data: NONE });
      map.addLayer({
        id: "spots-ring",
        type: "circle",
        source: "spots",
        filter: ["==", ["get", "ring"], true],
        paint: {
          "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], ${SELECTED_RADIUS}, ${DOT_RADIUS}],
          "circle-color": ${toScript(palette.map.background)},
          "circle-stroke-color": ${toScript(palette.textMuted)},
          "circle-stroke-width": 3,
        },
      });
      map.addLayer({
        id: "spots-dot",
        type: "circle",
        source: "spots",
        filter: ["==", ["get", "ring"], false],
        paint: {
          "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], ${SELECTED_RADIUS}, ${DOT_RADIUS}],
          "circle-color": ${toScript(palette.text)},
          "circle-stroke-color": ${toScript(palette.map.background)},
          "circle-stroke-width": 2,
        },
      });
      map.addLayer({
        id: "spots-names",
        type: "symbol",
        source: "spots",
        minzoom: ${NAMES_ZOOM},
        layout: {
          "text-field": ["get", "name"],
          "text-size": 12,
          "text-offset": [0, 1.2],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: {
          "text-color": ${toScript(palette.text)},
          "text-halo-color": ${toScript(palette.map.background)},
          "text-halo-width": 1.5,
        },
      });
      ["spots-dot", "spots-ring"].forEach(function (layer) {
        map.on("click", layer, function (event) {
          var feature = event.features && event.features[0];
          if (feature) {
            post({ type: "spot", id: feature.properties.id });
          }
        });
      });
      map.on("moveend", tellBox);
      post({ type: "ready" });
      tellBox();
    });
  }

  function setSpots(collection) {
    if (typeof map === "undefined" || !map.getSource("spots")) {
      return;
    }
    map.getSource("spots").setData(collection);
    if (selected !== null) {
      map.setFeatureState({ source: "spots", id: selected }, { selected: true });
    }
  }

  function select(id) {
    if (typeof map === "undefined" || !map.getSource("spots")) {
      return;
    }
    if (selected !== null) {
      map.setFeatureState({ source: "spots", id: selected }, { selected: false });
    }
    selected = id;
    if (id !== null) {
      map.setFeatureState({ source: "spots", id: id }, { selected: true });
    }
  }

  function center(lat, lon, zoom) {
    if (typeof map !== "undefined") {
      map.easeTo({ center: [lon, lat], zoom: zoom, duration: 600 });
    }
  }

  window.spots = { setSpots: setSpots, select: select, center: center };
</script>
</body>
</html>`;
}

export type SpotsMapMessage =
  | { type: "ready" }
  | { type: "loaded" }
  | { type: "error" }
  | {
      type: "box";
      south: number;
      west: number;
      north: number;
      east: number;
      zoom: number;
    }
  | { type: "spot"; id: number };

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export function parseSpotsMapMessage(data: string): SpotsMapMessage | null {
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
      one.type === "box" &&
      isNumber(one.south) &&
      isNumber(one.west) &&
      isNumber(one.north) &&
      isNumber(one.east) &&
      isNumber(one.zoom)
    ) {
      return {
        type: "box",
        south: one.south,
        west: one.west,
        north: one.north,
        east: one.east,
        zoom: one.zoom,
      };
    }
    if (one.type === "spot" && isNumber(one.id) && Number.isInteger(one.id)) {
      return { type: "spot", id: one.id };
    }
    return null;
  } catch {
    return null;
  }
}
