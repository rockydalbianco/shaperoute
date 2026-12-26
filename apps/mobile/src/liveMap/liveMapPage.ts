import { LIVE_MAP_CELL_M, type LiveMapDot } from "@shaperoute/shared-types";

import { isFiniteNumber, isString } from "../api/guards";
import type { Language } from "../i18n/languages";
import { MAPLIBRE_SCRIPT_SLOT, MAPLIBRE_STYLE_SLOT } from "../map/mapPage";
import { mapStyleFor } from "../map/mapStyle";
import type { Palette } from "../theme/tokens";
import { toScript } from "../ui/toScript";
import { LIVE_MAP_TONES, type LiveMapColours, toneOf } from "./sportColour";

/**
 * The Live map's page (TASK-592 part D, ADR-0456), made as the map of spots
 * (spots/spotsMapPage.ts): MapLibre in a WebView with the app's style. It
 * moves under a finger; when it stops it tells the box it shows, and the
 * phone sends back who is in that box.
 *
 * Somebody one follows (`exact`) is a filled dot where the server says,
 * with the name under it when the map is close enough. Anybody else is a
 * zone around the centre of the cell the server sent, with a ring in its
 * middle: the page draws that centre as it came and knows nothing finer.
 * A dot, a zone and a ring take the colour of the kind of sport
 * (`sportColour.ts`), never the yellow, which is the route's; who is
 * paused is fainter; one's own dot has the text's colour around it. The
 * one chosen has a ring around it that widens and fades, again and again
 * (the look the user chose on 2026-12-08); still, with «Reduce Motion». A
 * tap on somebody tells who, a tap elsewhere tells that. The attribution of
 * OpenStreetMap is always visible, never folded.
 *
 * The phone calls `window.liveMap.*`; the page tells `ready`, `loaded`,
 * `error`, `box`, `dot` and `away`. It tells no position.
 */

/** Where the map starts without a place: the Alps, wide. */
export const START_CENTER: [number, number] = [46.2, 10.8];
export const START_ZOOM = 6;
/** A place known: about thirty kilometres around. */
export const PLACE_ZOOM = 10;
/** From here on the names of who one follows are written. */
export const NAMES_ZOOM = 11;
export const DOT_RADIUS = 8;
export const SELECTED_RADIUS = 12;
/** The ring in the middle of a zone: it stays in sight when the map is far
 * and the zone a few pixels. */
export const RING_RADIUS = 6;
/** The ring around the one chosen: from the dot's edge out to here, in
 * PULSE_MS, then back at once. */
export const PULSE_RADIUS = 26;
export const PULSE_MS = 1400;
/** With «Reduce Motion» the ring stays here, and does not move. */
export const PULSE_STILL_RADIUS = 18;
export const ATTRIBUTION = "© OpenStreetMap contributors";

/**
 * How far from the centre of its cell somebody may be, in metres: the
 * corner of a cell LIVE_MAP_CELL_M wide. The zone is drawn this wide, so
 * that the person is always inside it.
 */
export const ZONE_RADIUS_M = LIVE_MAP_CELL_M * Math.SQRT1_2;

/** Metres in a pixel of the map at zoom 0 on the equator (tiles of 512). */
const EQUATOR_M_PER_PX = (2 * Math.PI * 6378137) / 512;
/** The map draws no zone nearer to a pole than this. */
const LAT_MOST = 85;
/** The zoom up to which the zone's width is worked out. */
const ZOOM_MOST = 24;

/** The zone's radius on the map at zoom 0, in pixels: it doubles at each
 * zoom, and grows away from the equator as the map itself does. */
export function zoneRadiusAtZoom0(lat: number): number {
  const shown = Math.min(Math.abs(lat), LAT_MOST);
  return ZONE_RADIUS_M / (EQUATOR_M_PER_PX * Math.cos((shown * Math.PI) / 180));
}

/** Who is on the map as the page draws them. The id is the person's: one
 * dot for each. The name only of who is shown where they are. */
export function dotsCollection(dots: readonly LiveMapDot[]): unknown {
  return {
    type: "FeatureCollection",
    features: dots.map((dot) => ({
      type: "Feature",
      properties: {
        id: dot.person.public_id,
        tone: toneOf(dot.activity),
        exact: dot.exact,
        mine: dot.mine,
        // Never of who one does not follow, as in their card (`shownOf`).
        paused: dot.exact && dot.state === "paused",
        name: dot.exact ? dot.person.username : "",
        zone: dot.exact ? 0 : zoneRadiusAtZoom0(dot.lat),
      },
      geometry: { type: "Point", coordinates: [dot.lon, dot.lat] },
    })),
  };
}

/** The colour of a feature's kind of sport, as a style expression. */
function byTone(colours: LiveMapColours): unknown[] {
  return [
    "match",
    ["get", "tone"],
    ...LIVE_MAP_TONES.filter((tone) => tone !== "other").flatMap((tone) => [
      tone,
      colours[tone],
    ]),
    colours.other,
  ];
}

export function buildLiveMapPage(
  palette: Palette,
  language: Language,
  colours: LiveMapColours,
  center: [number, number] | null,
): string {
  const style = mapStyleFor(palette, language);
  const [lat, lon] = center ?? START_CENTER;
  const zoom = center === null ? START_ZOOM : PLACE_ZOOM;
  const tone = toScript(byTone(colours));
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
  var TONE = ${tone};
  var TAPPED = ["live-dot", "live-ring", "live-zone"];
  var FAINT = ["case", ["get", "paused"], 0.5, 1];
  var NOBODY = ["==", ["get", "id"], ""];
  var STILL = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var selected = null;
  var pulsing = null;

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
      map.addSource("live", { type: "geojson", data: NONE, promoteId: "id" });
      map.addLayer({
        id: "live-zone",
        type: "circle",
        source: "live",
        filter: ["==", ["get", "exact"], false],
        paint: {
          "circle-radius": [
            "interpolate", ["exponential", 2], ["zoom"],
            0, ["get", "zone"],
            ${ZOOM_MOST}, ["*", ["get", "zone"], ${2 ** ZOOM_MOST}],
          ],
          "circle-color": TONE,
          "circle-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 0.3, 0.16],
          "circle-stroke-color": TONE,
          "circle-stroke-width": 1.5,
          "circle-stroke-opacity": 0.7,
        },
      });
      map.addLayer({
        id: "live-pulse",
        type: "circle",
        source: "live",
        filter: NOBODY,
        paint: {
          "circle-radius": STILL ? ${PULSE_STILL_RADIUS} : ${SELECTED_RADIUS},
          "circle-opacity": 0,
          "circle-stroke-color": TONE,
          "circle-stroke-width": 2,
          "circle-stroke-opacity": STILL ? 0.6 : 0.9,
          "circle-radius-transition": { duration: 0 },
          "circle-stroke-opacity-transition": { duration: 0 },
        },
      });
      map.addLayer({
        id: "live-ring",
        type: "circle",
        source: "live",
        filter: ["==", ["get", "exact"], false],
        paint: {
          "circle-radius": ${RING_RADIUS},
          "circle-color": ${toScript(palette.map.background)},
          "circle-stroke-color": TONE,
          "circle-stroke-width": 3,
          "circle-opacity": FAINT,
          "circle-stroke-opacity": FAINT,
        },
      });
      map.addLayer({
        id: "live-dot",
        type: "circle",
        source: "live",
        filter: ["==", ["get", "exact"], true],
        paint: {
          "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], ${SELECTED_RADIUS}, ${DOT_RADIUS}],
          "circle-color": TONE,
          "circle-opacity": FAINT,
          "circle-stroke-color": ["case", ["get", "mine"], ${toScript(palette.text)}, ${toScript(palette.map.background)}],
          "circle-stroke-width": ["case", ["get", "mine"], 3, 2],
        },
      });
      map.addLayer({
        id: "live-names",
        type: "symbol",
        source: "live",
        minzoom: ${NAMES_ZOOM},
        filter: ["==", ["get", "exact"], true],
        layout: {
          "text-field": ["get", "name"],
          "text-size": 12,
          "text-offset": [0, 1.3],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: {
          "text-color": ${toScript(palette.text)},
          "text-halo-color": ${toScript(palette.map.background)},
          "text-halo-width": 1.5,
        },
      });
      map.on("click", function (event) {
        var found = map.queryRenderedFeatures(event.point, { layers: TAPPED });
        var feature = found && found[0];
        if (feature && typeof feature.properties.id === "string") {
          post({ type: "dot", id: feature.properties.id });
        } else {
          post({ type: "away" });
        }
      });
      map.on("moveend", tellBox);
      post({ type: "ready" });
      tellBox();
    });
  }

  function mark(id, on) {
    map.setFeatureState({ source: "live", id: id }, { selected: on });
  }

  function ring(radius, opacity, ms) {
    map.setPaintProperty("live-pulse", "circle-radius-transition", { duration: ms });
    map.setPaintProperty("live-pulse", "circle-stroke-opacity-transition", { duration: ms });
    map.setPaintProperty("live-pulse", "circle-radius", radius);
    map.setPaintProperty("live-pulse", "circle-stroke-opacity", opacity);
  }

  /** One beat: back at the dot's edge at once, then out and gone. */
  function beat() {
    ring(${SELECTED_RADIUS}, 0.9, 0);
    setTimeout(function () {
      if (pulsing !== null) {
        ring(${PULSE_RADIUS}, 0, ${PULSE_MS - 100});
      }
    }, 50);
  }

  function pulse(id) {
    if (pulsing !== null) {
      clearInterval(pulsing);
      pulsing = null;
    }
    map.setFilter("live-pulse", id === null ? NOBODY : ["==", ["get", "id"], id]);
    if (id !== null && !STILL) {
      pulsing = setInterval(beat, ${PULSE_MS});
      beat();
    }
  }

  function setDots(collection) {
    if (typeof map === "undefined" || !map.getSource("live")) {
      return;
    }
    map.getSource("live").setData(collection);
    if (selected !== null) {
      mark(selected, true);
    }
  }

  function select(id) {
    if (typeof map === "undefined" || !map.getSource("live")) {
      return;
    }
    if (selected !== null) {
      mark(selected, false);
    }
    selected = id;
    if (id !== null) {
      mark(id, true);
    }
    pulse(id);
  }

  function center(lat, lon, zoom) {
    if (typeof map !== "undefined") {
      map.easeTo({ center: [lon, lat], zoom: zoom, duration: 600 });
    }
  }

  window.liveMap = { setDots: setDots, select: select, center: center };
</script>
</body>
</html>`;
}

export type LiveMapMessage =
  | { type: "ready" }
  | { type: "loaded" }
  | { type: "error" }
  | { type: "away" }
  | {
      type: "box";
      south: number;
      west: number;
      north: number;
      east: number;
      zoom: number;
    }
  | { type: "dot"; id: string };

export function parseLiveMapMessage(data: string): LiveMapMessage | null {
  try {
    const message: unknown = JSON.parse(data);
    if (typeof message !== "object" || message === null) {
      return null;
    }
    const one = message as Record<string, unknown>;
    if (
      one.type === "ready" ||
      one.type === "loaded" ||
      one.type === "error" ||
      one.type === "away"
    ) {
      return { type: one.type };
    }
    if (
      one.type === "box" &&
      isFiniteNumber(one.south) &&
      isFiniteNumber(one.west) &&
      isFiniteNumber(one.north) &&
      isFiniteNumber(one.east) &&
      isFiniteNumber(one.zoom)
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
    if (one.type === "dot" && isString(one.id) && one.id !== "") {
      return { type: "dot", id: one.id };
    }
    return null;
  } catch {
    return null;
  }
}
