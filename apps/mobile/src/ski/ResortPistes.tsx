import type { SkiResortLine, SkiResortLines } from "@shaperoute/shared-types";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { useLanguage } from "../i18n/useLanguage";
import {
  MAPLIBRE_CSS_SRI,
  MAPLIBRE_CSS_URL,
  MAPLIBRE_JS_SRI,
  MAPLIBRE_JS_URL,
} from "../map/mapPage";
import { mapStyleFor } from "../map/mapStyle";
import { ATTRIBUTION, SEASON_MAP_HEIGHT } from "../skimode/SeasonMap";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { color, font, type Palette, radius, space } from "../theme/tokens";

/** The closest the map opens on a resort's lines. */
export const MAX_PISTES_ZOOM = 15;
/** The room under the lines when the map fits them: the attribution's. */
export const PISTES_FIT_BOTTOM = 48;

function toScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** The lines as the page draws them: [lat, lon] become [lon, lat]; an area
 * is a polygon, closed. */
export function linesCollection(lines: readonly SkiResortLine[]): unknown {
  return {
    type: "FeatureCollection",
    features: lines.map((line) => {
      const coordinates = line.points.map(([lat, lon]) => [lon, lat]);
      const first = coordinates[0]!;
      const last = coordinates[coordinates.length - 1]!;
      const ring =
        first[0] === last[0] && first[1] === last[1]
          ? coordinates
          : [...coordinates, first];
      return {
        type: "Feature",
        properties: { kind: line.kind, done: line.done },
        geometry:
          line.area && ring.length >= 4
            ? { type: "Polygon", coordinates: [ring] }
            : { type: "LineString", coordinates },
      };
    }),
  };
}

/** [west, south, east, north] of every point; null without one. */
export function boxOf(lines: readonly SkiResortLine[]): number[] | null {
  const points = lines.flatMap((line) => line.points);
  if (points.length === 0) {
    return null;
  }
  const lats = points.map(([lat]) => lat);
  const lons = points.map(([, lon]) => lon);
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
}

/**
 * The resort's pistes and lifts (TASK-549 part F3, ADR-0433): MapLibre in a
 * WebView with the app's style, as «Where you skied» (skimode/SeasonMap).
 * What one's days used in the snow's colour, the rest faint; lifts dashed,
 * areas filled. Only to look at: no touch tells anything.
 */
export function buildPistesPage(
  palette: Palette,
  language: Language,
  lines: readonly SkiResortLine[],
): string {
  const style = mapStyleFor(palette, language);
  const box = boxOf(lines);
  const colour = ["case", ["get", "done"], palette.sport.snow, palette.textFaint];
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${MAPLIBRE_CSS_URL}" integrity="${MAPLIBRE_CSS_SRI}" crossorigin="anonymous">
<style>
  html, body, #map { margin: 0; width: 100%; height: 100%; background: ${palette.map.background}; }
  .maplibregl-ctrl.maplibregl-ctrl-attrib { font-size: 10px; }
</style>
</head>
<body>
<div id="map"></div>
<script src="${MAPLIBRE_JS_URL}" integrity="${MAPLIBRE_JS_SRI}" crossorigin="anonymous"></script>
<script>
  var STYLE = ${toScript(style)};
  var LINES = ${toScript(linesCollection(lines))};
  var BOX = ${toScript(box)};
  var COLOUR = ${toScript(colour)};

  if (typeof maplibregl !== "undefined" && BOX !== null) {
    var map = new maplibregl.Map({
      container: "map",
      style: STYLE,
      center: [(BOX[0] + BOX[2]) / 2, (BOX[1] + BOX[3]) / 2],
      zoom: 12,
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
    map.fitBounds([[BOX[0], BOX[1]], [BOX[2], BOX[3]]], {
      padding: { top: 24, left: 24, right: 24, bottom: ${PISTES_FIT_BOTTOM} },
      maxZoom: ${MAX_PISTES_ZOOM},
      duration: 0,
    });
    map.on("load", function () {
      map.addSource("lines", { type: "geojson", data: LINES });
      map.addLayer({
        id: "areas",
        type: "fill",
        source: "lines",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": COLOUR, "fill-opacity": 0.35 },
      });
      map.addLayer({
        id: "pistes",
        type: "line",
        source: "lines",
        filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "kind"], "piste"]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": COLOUR, "line-width": ["case", ["get", "done"], 4, 2] },
      });
      map.addLayer({
        id: "lifts",
        type: "line",
        source: "lines",
        filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "kind"], "lift"]],
        paint: {
          "line-color": COLOUR,
          "line-width": 2,
          "line-dasharray": [2, 1.5],
        },
      });
    });
  }
</script>
</body>
</html>`;
}

type Props = {
  resortId: string;
};

/**
 * «Pistes and lifts» on a resort's page (TASK-549 part F3): its map, with
 * what one's days used in the snow's colour (GET /ski-resorts/{id}/lines),
 * and the legend. Nothing with nobody signed in, without an answer, or for
 * a resort whose map MuW does not know.
 */
export function ResortPistes({ resortId }: Props) {
  const { skiResortLinesOf } = useDrawingsDoor();
  const language = useLanguage();
  const [read, setRead] = useState<{
    resortId: string;
    lines: SkiResortLines | null;
  } | null>(null);
  useEffect(() => {
    if (skiResortLinesOf === undefined) {
      return;
    }
    let live = true;
    void skiResortLinesOf(resortId).then((lines) => {
      if (live) {
        setRead({ resortId, lines });
      }
    });
    return () => {
      live = false;
    };
  }, [resortId, skiResortLinesOf]);
  const lines = read !== null && read.resortId === resortId ? read.lines : null;
  const page = useMemo(
    () =>
      lines === null || !lines.covered || lines.lines.length === 0
        ? null
        : buildPistesPage(color, language, lines.lines),
    [language, lines],
  );
  if (page === null) {
    return null;
  }
  return (
    <View style={styles.box} testID="resort-pistes">
      <Text style={styles.heading} accessibilityRole="header">
        {t("Pistes and lifts")}
      </Text>
      <View
        style={styles.map}
        accessible
        accessibilityLabel={t("Map of the resort's pistes and lifts")}
      >
        <WebView
          style={StyleSheet.absoluteFill}
          source={{ html: page }}
          originWhitelist={["*"]}
          scrollEnabled={false}
          testID="resort-pistes-map"
        />
      </View>
      <View style={styles.legend} importantForAccessibility="no-hide-descendants">
        <View style={styles.key}>
          <View style={[styles.swatch, styles.done]} />
          <Text style={styles.keyText}>{t("Skied@@pistes")}</Text>
        </View>
        <View style={styles.key}>
          <View style={[styles.swatch, styles.notYet]} />
          <Text style={styles.keyText}>{t("Not yet")}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    marginTop: space.lg,
  },
  heading: {
    ...font.label,
    color: color.textMuted,
  },
  map: {
    height: SEASON_MAP_HEIGHT,
    borderRadius: radius.group,
    overflow: "hidden",
    backgroundColor: color.map.background,
  },
  legend: {
    flexDirection: "row",
    gap: space.lg,
  },
  key: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  swatch: {
    width: space.lg,
    height: space.xs,
    borderRadius: radius.sm,
  },
  done: {
    backgroundColor: color.sport.snow,
  },
  notYet: {
    backgroundColor: color.textFaint,
  },
  keyText: {
    ...font.small,
    color: color.textMuted,
  },
});
