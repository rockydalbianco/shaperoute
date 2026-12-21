import type { LatLon } from "@shaperoute/shared-types";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

import { t } from "../i18n";
import { useLanguage } from "../i18n/useLanguage";
import { withMapLibre } from "../map/mapPage";
import type { Track } from "../navigation/trackRecorder";
import { fontSize, fontWeight, type Palette } from "../theme/tokens";
import { courseOf, varioPieces } from "./flightMapData";
import { buildFlightMapPage, parseFlightMapMessage } from "./flightMapPage";
import { loadFlightPrefs } from "./flightLayout";
import { setFlightMapPrefs, useFlightMapPrefs } from "./flightMapPrefs";
import { addManualWaypoint, useManualWaypoints } from "./manualWaypoints";
import { MapPointSheet } from "./MapPointSheet";
import { useSiteLandings } from "./siteLandings";
import { LEVEL_HEIGHT_M, windSpeedText } from "./WindCard";
import { useWinds, windOnMap } from "./windStore";
import { useUnits } from "../units/useUnits";
import type { ThermalDot } from "./myThermals";
import { thermalDotLine, useMyThermals } from "./useMyThermals";
import { waypointFeatures } from "./waypointMapData";
import { useWaypoints } from "./waypointStore";

/**
 * The «Map» widget of the flight screen (TASK-479 part A1, ADR-0388): the
 * flight map page in a WebView, told the pilot's place at most once a
 * second and the coloured track once every 5 s, so the phone does not
 * spend itself on the map. Two buttons on it, when it is tall enough:
 * «3D»/«2D» and the way it turns, heading up or north up; the choice is
 * kept and is every map widget's. The airspaces of the pilot's file near
 * them go with the track (part E2). A third button, «My thermals»
 * (TASK-625), when the phone keeps flights: the thermals of the pilot's
 * past flights as dots; a dot touched shows its line for a few seconds.
 *
 * Nothing goes to the page while nobody sees it (TASK-534 part B): with
 * `seen` false (the app behind another, pocket mode) the pilot and the
 * track wait, and once seen again they go at once, as they are.
 */

/** The pilot's place goes to the page at most this often, ms. */
export const PILOT_EVERY_MS = 1_000;
/** The track goes to the page at most this often, ms. */
export const TRACK_EVERY_MS = 5_000;
/** Under this height the widget has no buttons, only the map. */
export const BUTTONS_MIN_HEIGHT = 160;
const BUTTON = 64;
/** The layer off: no dots, the same list every time. */
const NO_DOTS: ThermalDot[] = [];
/** A touched dot's line stays this long, ms. */
export const DOT_LINE_MS = 6_000;

let lastFps: number | null = null;

/** The last frames a second a flight map drew, for the measures of A1: in
 * development only, the page counts no frames in the app (TASK-534 B). */
export function flightMapFps(): number | null {
  return lastFps;
}

type Props = {
  track: Track;
  takeoffMs: number | null;
  takeoff: LatLon | null;
  /** Degrees from north the pilot goes now, null when not known. */
  headingDeg: number | null;
  circling: boolean;
  palette: Palette;
  height: number;
  /** The pilot's airspaces near them, as the page draws them (part E2);
   * null without a file. Sent with the track. */
  airspace?: unknown;
  /** The pilot's task, as the page draws it (part D2); null without one. */
  task?: unknown;
  /** Whether anyone sees the map (TASK-534 part B); true when not said. */
  seen?: boolean;
};

function call(view: WebView | null, script: string): void {
  view?.injectJavaScript(`if (window.flight) { ${script} } true;`);
}

export function FlightMap({
  track,
  takeoffMs,
  takeoff,
  headingDeg,
  circling,
  palette,
  height,
  airspace = null,
  task = null,
  seen = true,
}: Props) {
  const language = useLanguage();
  const page = useMemo(
    () => withMapLibre(buildFlightMapPage(palette, language, { fps: __DEV__ })),
    [palette, language],
  );
  const prefs = useFlightMapPrefs();
  const view = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const course = useRef<number | null>(null);
  const pilotAt = useRef(0);
  const trackAt = useRef(0);
  const hidden = useRef(false);
  const last = track.fixes[track.fixes.length - 1] ?? null;
  // «My thermals» (TASK-625): null while its switch is off.
  const mine = useMyThermals(last?.point ?? null, prefs.myThermals === true);
  const dots = mine === null ? null : prefs.myThermals === true ? mine.dots : NO_DOTS;
  // The dot touched, among the dots of then, and when: other dots, no line.
  const [picked, setPicked] = useState<{
    index: number;
    dots: ThermalDot[];
    atMs: number;
  } | null>(null);

  // The view, at once and again on every change.
  useEffect(() => {
    if (ready) {
      call(view.current, `window.flight.setView(${prefs.threeD}, ${prefs.headingUp});`);
    }
  }, [ready, prefs.threeD, prefs.headingUp]);

  useEffect(() => {
    if (ready) {
      call(
        view.current,
        takeoff === null
          ? "window.flight.setTakeoff(null, null);"
          : `window.flight.setTakeoff(${takeoff[0]}, ${takeoff[1]});`,
      );
    }
  }, [ready, takeoff]);

  // The pilot and the track, at most as often as said; at once once ready,
  // and at once again when seen after a while unseen.
  useEffect(() => {
    if (!seen) {
      hidden.current = true;
      return;
    }
    if (!ready || last === null) {
      return;
    }
    if (hidden.current) {
      hidden.current = false;
      pilotAt.current = 0;
      trackAt.current = 0;
    }
    const nowMs = last.timeMs;
    if (nowMs - pilotAt.current >= PILOT_EVERY_MS) {
      pilotAt.current = nowMs;
      course.current = courseOf(track, circling, course.current);
      call(
        view.current,
        `window.flight.setPilot(${last.point[0]}, ${last.point[1]}, ${headingDeg}, ${course.current});`,
      );
    }
    if (nowMs - trackAt.current >= TRACK_EVERY_MS) {
      trackAt.current = nowMs;
      const features = varioPieces(track, takeoffMs).map((piece) => ({
        type: "Feature",
        properties: { v: piece.climbMps },
        geometry: { type: "LineString", coordinates: piece.line },
      }));
      call(
        view.current,
        `window.flight.setTrack(${JSON.stringify({ type: "FeatureCollection", features })});`,
      );
      call(
        view.current,
        `window.flight.setAirspace(${JSON.stringify(
          airspace ?? { type: "FeatureCollection", features: [] },
        )});`,
      );
      call(
        view.current,
        `window.flight.setTask(${JSON.stringify(
          task ?? { type: "FeatureCollection", features: [] },
        )});`,
      );
    }
  }, [ready, seen, last, track, takeoffMs, headingDeg, circling, airspace, task]);

  // The pilot's waypoints (part D5): the file's and their own, drawn when
  // either changes; a long press on the map offers to add one.
  const fromFile = useWaypoints();
  const manual = useManualWaypoints();
  const sites = useSiteLandings();
  // The wind aloft (part H): the hour of the last fix, the level nearest
  // the pilot's height, drawn beside the pilot.
  const kept = useWinds();
  const units = useUnits();
  const wind = windOnMap(
    kept,
    last?.timeMs ?? 0,
    last?.altitudeM ?? null,
    LEVEL_HEIGHT_M,
    last?.point ?? null,
  );
  const windKey =
    wind === null
      ? ""
      : `${wind.hpa}|${wind.fromDeg}|${wind.speedMs}|${wind.place.join()}`;
  useEffect(() => {
    if (!ready) {
      return;
    }
    const features =
      wind === null
        ? []
        : [
            {
              type: "Feature",
              properties: {
                from: wind.fromDeg,
                label: `${wind.hpa} hPa · ${windSpeedText(wind.speedMs, units)} ${
                  units === "mi" ? "mph" : "km/h"
                }`,
              },
              geometry: { type: "Point", coordinates: [wind.place[1], wind.place[0]] },
            },
          ];
    call(
      view.current,
      `window.flight.setWind(${JSON.stringify({ type: "FeatureCollection", features })});`,
    );
    // Sent again only when what it shows changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, windKey, units]);
  const [pressed, setPressed] = useState<LatLon | null>(null);
  // The dots, sent when they change: none while the layer is off.
  useEffect(() => {
    if (!ready || dots === null) {
      return;
    }
    const features = dots.map((dot, i) => ({
      type: "Feature",
      properties: { v: dot.climbMps, i },
      geometry: { type: "Point", coordinates: [dot.centre[1], dot.centre[0]] },
    }));
    call(
      view.current,
      `window.flight.setThermals(${JSON.stringify({ type: "FeatureCollection", features })});`,
    );
  }, [ready, dots]);
  useEffect(() => {
    if (picked === null) {
      return;
    }
    const timer = setTimeout(() => setPicked(null), DOT_LINE_MS);
    return () => clearTimeout(timer);
  }, [picked]);
  const pickedDot =
    picked === null || picked.dots !== dots ? null : (dots[picked.index] ?? null);
  const dotLine = useMemo(
    () =>
      pickedDot === null
        ? null
        : thermalDotLine(
            pickedDot,
            loadFlightPrefs(units).units,
            language,
            picked?.atMs ?? 0,
          ),
    [pickedDot, picked, units, language],
  );
  useEffect(() => {
    if (ready) {
      call(
        view.current,
        `window.flight.setWaypoints(${JSON.stringify(
          waypointFeatures(
            [...(fromFile?.waypoints ?? []), ...(sites?.landings ?? [])],
            manual,
          ),
        )});`,
      );
    }
  }, [ready, fromFile, manual, sites]);

  const buttons = height >= BUTTONS_MIN_HEIGHT;
  const button = [
    styles.button,
    { backgroundColor: palette.surfaceRaised, borderColor: palette.borderStrong },
  ];
  return (
    <View
      style={[styles.box, { borderColor: palette.border }]}
      testID="flight-map"
      // A long press on the map marks a place (part D5): the widget takes
      // the touch, so the flight screen's own long press does not open its
      // editor as well (seen on the simulator, 2026-11-26). The editor is
      // still a long press on any other widget, or «Edit layout».
      onStartShouldSetResponder={() => true}
    >
      <WebView
        ref={view}
        style={[styles.page, { backgroundColor: palette.map.background }]}
        source={{ html: page }}
        originWhitelist={["*"]}
        scrollEnabled={false}
        onLoadStart={() => {
          setReady(false);
          setLoaded(false);
          pilotAt.current = 0;
          trackAt.current = 0;
        }}
        onMessage={(event) => {
          const message = parseFlightMapMessage(event.nativeEvent.data);
          if (message?.type === "ready") {
            setReady(true);
          } else if (message?.type === "loaded") {
            setLoaded(true);
          } else if (message?.type === "fps") {
            lastFps = message.fps;
          } else if (message?.type === "press") {
            setPressed(message.point);
          } else if (message?.type === "thermal") {
            if (dots !== null) {
              setPicked({ index: message.index, dots, atMs: Date.now() });
            }
          }
        }}
      />
      <MapPointSheet
        point={pressed}
        palette={palette}
        onWaypoint={(point) => {
          addManualWaypoint(point, false);
          setPressed(null);
        }}
        onLanding={(point) => {
          addManualWaypoint(point, true);
          setPressed(null);
        }}
        onClose={() => setPressed(null)}
      />
      {loaded ? null : (
        <View
          style={[styles.cover, { backgroundColor: palette.surface }]}
          pointerEvents="none"
        >
          <Text style={[styles.coverText, { color: palette.textMuted }]}>
            {t("Map")}
          </Text>
        </View>
      )}
      {buttons ? (
        <View style={styles.buttons}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              prefs.threeD ? t("Show the map in 2D") : t("Show the map in 3D")
            }
            onPress={() => setFlightMapPrefs({ ...prefs, threeD: !prefs.threeD })}
            style={button}
            testID="flight-map-kind"
          >
            <Text style={[styles.buttonText, { color: palette.text }]}>
              {prefs.threeD ? "3D" : "2D"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={prefs.headingUp ? t("North up") : t("Heading up")}
            onPress={() => setFlightMapPrefs({ ...prefs, headingUp: !prefs.headingUp })}
            style={button}
            testID="flight-map-turn"
          >
            <Text style={[styles.buttonText, { color: palette.text }]}>
              {prefs.headingUp ? "▲" : "N"}
            </Text>
          </Pressable>
          {mine !== null && mine.flights > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                prefs.myThermals === true
                  ? t("Hide my thermals")
                  : t("Show my thermals")
              }
              accessibilityState={{ selected: prefs.myThermals === true }}
              onPress={() =>
                setFlightMapPrefs({ ...prefs, myThermals: prefs.myThermals !== true })
              }
              style={[
                button,
                prefs.myThermals === true
                  ? { backgroundColor: palette.accent, borderColor: palette.accent }
                  : null,
              ]}
              testID="flight-map-thermals"
            >
              <Text style={styles.buttonText}>🌀</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {dotLine === null ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setPicked(null)}
          style={[
            styles.dotLine,
            {
              backgroundColor: palette.surfaceRaised,
              borderColor: palette.borderStrong,
            },
          ]}
          testID="flight-map-thermal-line"
        >
          <Text style={[styles.dotLineText, { color: palette.text }]}>{dotLine}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, borderRadius: 14, borderWidth: 2, overflow: "hidden" },
  page: { flex: 1 },
  cover: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  coverText: { fontSize: 18, fontWeight: fontWeight.semibold },
  buttons: { position: "absolute", right: 8, top: 8, gap: 8 },
  button: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontSize: 18, fontWeight: fontWeight.bold },
  dotLine: {
    position: "absolute",
    left: 8,
    bottom: 8,
    right: BUTTON + 16,
    borderRadius: 12,
    borderWidth: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dotLineText: { fontSize: fontSize.body, fontWeight: fontWeight.semibold },
});
