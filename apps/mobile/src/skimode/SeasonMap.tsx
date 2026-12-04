import type { SkiSeasonResort } from "@shaperoute/shared-types";
import { useEffect, useMemo, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

import { t, tPlural } from "../i18n";
import { appLanguage } from "../i18n/language";
import type { Language } from "../i18n/languages";
import { useLanguage } from "../i18n/useLanguage";
import {
  MAPLIBRE_CSS_SRI,
  MAPLIBRE_CSS_URL,
  MAPLIBRE_JS_SRI,
  MAPLIBRE_JS_URL,
} from "../map/mapPage";
import { mapStyleFor } from "../map/mapStyle";
import {
  color,
  font,
  MIN_TAP_SIZE,
  type Palette,
  radius,
  space,
} from "../theme/tokens";
import { inkOn } from "../ui/tint";
import { Tap } from "../ui/Tap";

/** The height of the map in «Days». */
export const SEASON_MAP_HEIGHT = 220;
/** One resort: about thirty kilometres around it. */
export const ONE_RESORT_ZOOM = 10;
/** Several: the box of them all, never closer than this. */
export const MAX_FIT_ZOOM = 10;
export const DOT_RADIUS = 12;
/** The room under the dots when the map fits them: the attribution's. */
export const FIT_BOTTOM = 72;
export const ATTRIBUTION = "© OpenStreetMap contributors";

function toScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** The resorts as the page draws them: a dot with the number of days. */
export function resortsCollection(resorts: readonly SkiSeasonResort[]): unknown {
  return {
    type: "FeatureCollection",
    features: resorts.map((resort, at) => ({
      type: "Feature",
      id: at,
      properties: { id: resort.id, days: String(resort.days) },
      geometry: { type: "Point", coordinates: [resort.lon, resort.lat] },
    })),
  };
}

/**
 * «Where you skied» (TASK-549 part D, ADR-0433): MapLibre in a WebView with
 * the app's style, as the map of takeoffs (takeoffs/takeoffsMapPage.ts).
 * A dot in the snow's colour for each resort of the season, its number of
 * days in it; the map opens on all of them. A tap on a dot tells its id.
 * The attribution of OpenStreetMap is always visible.
 */
export function buildSeasonMapPage(
  palette: Palette,
  language: Language,
  resorts: readonly SkiSeasonResort[],
): string {
  const style = mapStyleFor(palette, language);
  const lats = resorts.map((resort) => resort.lat);
  const lons = resorts.map((resort) => resort.lon);
  const box =
    resorts.length === 0
      ? null
      : [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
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
  var RESORTS = ${toScript(resortsCollection(resorts))};
  var BOX = ${toScript(box)};
  var chosen = null;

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
      center: BOX === null ? [10.8, 46.2] : [(BOX[0] + BOX[2]) / 2, (BOX[1] + BOX[3]) / 2],
      zoom: BOX === null ? 5 : ${ONE_RESORT_ZOOM},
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
    if (BOX !== null && BOX[0] === BOX[2] && BOX[1] === BOX[3]) {
      // One resort: its dot above the attribution.
      map.jumpTo({
        center: [BOX[0], BOX[1]],
        padding: { top: 0, left: 0, right: 0, bottom: ${FIT_BOTTOM} },
      });
    } else if (BOX !== null) {
      // More room at the bottom: the attribution is there, over the map.
      map.fitBounds([[BOX[0], BOX[1]], [BOX[2], BOX[3]]], {
        padding: { top: 32, left: 32, right: 32, bottom: ${FIT_BOTTOM} },
        maxZoom: ${MAX_FIT_ZOOM},
        duration: 0,
      });
    }
    map.on("load", function () {
      map.addSource("resorts", { type: "geojson", data: RESORTS });
      map.addLayer({
        id: "resorts-dots",
        type: "circle",
        source: "resorts",
        paint: {
          "circle-radius": ${DOT_RADIUS},
          "circle-color": ${toScript(palette.sport.snow)},
          "circle-stroke-color": ["case", ["boolean", ["feature-state", "chosen"], false], ${toScript(palette.text)}, ${toScript(palette.map.background)}],
          "circle-stroke-width": ["case", ["boolean", ["feature-state", "chosen"], false], 3, 2],
        },
      });
      map.addLayer({
        id: "resorts-days",
        type: "symbol",
        source: "resorts",
        layout: {
          "text-field": ["get", "days"],
          "text-size": 12,
          "text-allow-overlap": true,
        },
        // On the snow's colour, the page's: as the sign in its square.
        paint: { "text-color": ${toScript(palette.background)} },
      });
      map.on("click", "resorts-dots", function (event) {
        var feature = event.features && event.features[0];
        if (feature) {
          post({ type: "resort", id: feature.properties.id });
        }
      });
      post({ type: "ready" });
    });
  }

  function choose(at) {
    if (typeof map === "undefined" || !map.getSource("resorts")) {
      return;
    }
    if (chosen !== null) {
      map.setFeatureState({ source: "resorts", id: chosen }, { chosen: false });
    }
    chosen = at;
    if (at !== null) {
      map.setFeatureState({ source: "resorts", id: at }, { chosen: true });
    }
  }

  window.seasonMap = { choose: choose };
</script>
</body>
</html>`;
}

export type SeasonMapMessage =
  { type: "ready" } | { type: "error" } | { type: "resort"; id: string };

export function parseSeasonMapMessage(data: string): SeasonMapMessage | null {
  try {
    const message: unknown = JSON.parse(data);
    if (typeof message !== "object" || message === null) {
      return null;
    }
    const one = message as Record<string, unknown>;
    if (one.type === "ready" || one.type === "error") {
      return { type: one.type };
    }
    if (one.type === "resort" && typeof one.id === "string") {
      return { type: "resort", id: one.id };
    }
    return null;
  } catch {
    return null;
  }
}

/** «8 days · 21,400 m». */
export function daysLine(days: number, verticalM: number): string {
  return `${tPlural(days, "{count} day@@ski", "{count} days@@ski")} · ${Math.round(
    verticalM,
  ).toLocaleString(appLanguage())} m`;
}

/** «3 resorts · 8 days · 21,400 m». */
export function seasonLine(resorts: number, days: number, verticalM: number): string {
  return `${tPlural(resorts, "{count} resort", "{count} resorts")} · ${daysLine(days, verticalM)}`;
}

type Props = {
  resorts: readonly SkiSeasonResort[];
  /** The season's days and metres down, all resorts or none. */
  days: number;
  verticalM: number;
  /** The resort the list stops at; null: all. */
  chosen: string | null;
  onChoose: (resortId: string | null) => void;
};

/**
 * The map of the season at the top of «Days» (TASK-549 part D, the user's
 * choice 1 of 2026-12-03): a dot for each resort with its number of days,
 * the line of the totals under it; a touch on a dot stops the list at that
 * resort's days, «Show all resorts» shows them all again. Without a resort
 * yet, a line says how one gets there.
 */
export function SeasonMap({ resorts, days, verticalM, chosen, onChoose }: Props) {
  const language = useLanguage();
  const page = useMemo(
    () => buildSeasonMapPage(color, language, resorts),
    [language, resorts],
  );
  const view = useRef<WebView>(null);
  const ready = useRef(false);
  const at = chosen === null ? -1 : resorts.findIndex((resort) => resort.id === chosen);

  useEffect(() => {
    if (ready.current) {
      view.current?.injectJavaScript(
        `if (window.seasonMap) { window.seasonMap.choose(${at < 0 ? "null" : at}); } true;`,
      );
    }
  }, [at]);

  return (
    <View style={styles.box} testID="season-map">
      <Text style={styles.label} accessibilityRole="header">
        {t("Where you skied")}
      </Text>
      {resorts.length === 0 ? (
        <Text style={styles.line} testID="season-map-none">
          {t("No resort yet: choose one at the end of a day to see it here.")}
        </Text>
      ) : (
        <>
          <View
            style={styles.map}
            accessible
            accessibilityLabel={t("Map of the resorts you skied this season")}
          >
            <WebView
              ref={view}
              style={StyleSheet.absoluteFill}
              source={{ html: page }}
              originWhitelist={["*"]}
              scrollEnabled={false}
              onMessage={(event) => {
                const message = parseSeasonMapMessage(event.nativeEvent.data);
                if (message?.type === "ready") {
                  ready.current = true;
                } else if (message?.type === "resort") {
                  onChoose(message.id);
                }
              }}
              testID="season-map-view"
            />
          </View>
          <Text style={styles.line} testID="season-map-line">
            {seasonLine(resorts.length, days, verticalM)}
          </Text>
          {chosen !== null && (
            <Tap
              style={styles.all}
              onPress={() => onChoose(null)}
              accessibilityRole="button"
              testID="season-map-all"
            >
              <Text style={styles.allText}>{t("Show all resorts")}</Text>
            </Tap>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
  },
  label: {
    ...font.label,
    color: inkOn(color.sport.snow, color.textMuted),
  },
  map: {
    height: SEASON_MAP_HEIGHT,
    borderRadius: radius.group,
    overflow: "hidden",
    backgroundColor: color.map.background,
  },
  line: {
    ...font.small,
    color: color.textMuted,
  },
  all: {
    minHeight: MIN_TAP_SIZE,
    alignSelf: "flex-start",
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  allText: {
    ...font.body,
    color: color.text,
  },
});
