import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

import { t } from "../i18n";
import { useLanguage } from "../i18n/useLanguage";
import { withMapLibre } from "../map/mapPage";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import {
  analysisFlightOf,
  buildAnalysisMapPage,
  nextReplayMs,
  pilotAt,
  REPLAY_SPEEDS,
  REPLAY_TICK_MS,
  type ReplaySpeed,
  replayStartMs,
} from "./analysisMapPage";
import type { ThermalPart } from "./flightAnalysis";
import type { FlightFix } from "./flightArchive";
import { parseFlightMapMessage } from "./flightMapPage";
import type { VarioUnit } from "./flightUnits";
import type { XcScore } from "./xcScore";

/**
 * The map of «Flight analysis» with its replay (TASK-479 part F3c,
 * ADR-0388 addition F): the page of `analysisMapPage.ts` in a WebView, and
 * under it «Replay» (then «Pause») and the speed, ×1, ×10 or ×60. The
 * replay moves the page's cursor, the one of the charts: a finger on the
 * charts moves the pilot on the map, and the replay goes on from there.
 */

export const MAP_HEIGHT = 300;

type Props = {
  fixes: FlightFix[];
  thermals: readonly ThermalPart[];
  xc: XcScore | null;
  varioUnit: VarioUnit;
  /** The page's cursor; null: none yet. */
  cursorMs: number | null;
  onCursor: (atMs: number) => void;
};

function call(view: WebView | null, script: string): void {
  view?.injectJavaScript(`if (window.analysis) { ${script} } true;`);
}

export function AnalysisMap({
  fixes,
  thermals,
  xc,
  varioUnit,
  cursorMs,
  onCursor,
}: Props) {
  const language = useLanguage();
  const page = useMemo(
    () => withMapLibre(buildAnalysisMapPage(color, language)),
    [language],
  );
  const view = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<ReplaySpeed>(10);
  const startMs = fixes[0]?.timeMs ?? 0;
  const endMs = fixes[fixes.length - 1]?.timeMs ?? 0;
  // The replay reads the cursor at each tick, not the one of its start,
  // and the page's latest way to move it.
  const cursor = useRef(cursorMs);
  const move = useRef(onCursor);
  useEffect(() => {
    cursor.current = cursorMs;
    move.current = onCursor;
  }, [cursorMs, onCursor]);

  // The flight, once the page is ready.
  useEffect(() => {
    if (!ready) {
      return;
    }
    const flight = analysisFlightOf(fixes, thermals, xc, varioUnit);
    if (flight !== null) {
      call(view.current, `window.analysis.setFlight(${JSON.stringify(flight)});`);
    }
  }, [ready, fixes, thermals, xc, varioUnit]);

  // The pilot at the cursor; at the take-off before there is one.
  useEffect(() => {
    if (!ready) {
      return;
    }
    const place = pilotAt(fixes, cursorMs ?? startMs);
    if (place !== null) {
      call(
        view.current,
        `window.analysis.setPilot(${place.point[0]}, ${place.point[1]}, ${place.headingDeg});`,
      );
    }
  }, [ready, fixes, cursorMs, startMs]);

  // The replay: the cursor a tick further, until the landing.
  useEffect(() => {
    if (!playing) {
      return undefined;
    }
    const timer = setInterval(() => {
      const at = cursor.current ?? startMs;
      const next = nextReplayMs(at, speed, endMs);
      cursor.current = next;
      move.current(next);
      if (next >= endMs) {
        setPlaying(false);
      }
    }, REPLAY_TICK_MS);
    return () => clearInterval(timer);
  }, [playing, speed, startMs, endMs]);

  function playOrPause() {
    if (playing) {
      setPlaying(false);
      return;
    }
    const from = replayStartMs(cursorMs, startMs, endMs);
    cursor.current = from;
    onCursor(from);
    setPlaying(true);
  }

  return (
    <View style={styles.box} testID="analysis-map">
      <View style={styles.frame}>
        <WebView
          ref={view}
          style={styles.page}
          source={{ html: page }}
          originWhitelist={["*"]}
          scrollEnabled={false}
          testID="analysis-map-page"
          onLoadStart={() => {
            setReady(false);
            setLoaded(false);
          }}
          onMessage={(event) => {
            const message = parseFlightMapMessage(event.nativeEvent.data);
            if (message?.type === "ready") {
              setReady(true);
            } else if (message?.type === "loaded") {
              setLoaded(true);
            }
          }}
        />
        {loaded ? null : (
          <View style={styles.cover} pointerEvents="none">
            <Text style={styles.coverText}>{t("Map")}</Text>
          </View>
        )}
      </View>
      <View style={styles.controls}>
        <Pressable
          style={[styles.play, playing && styles.playOn]}
          onPress={playOrPause}
          accessibilityRole="button"
          accessibilityState={{ selected: playing }}
          testID="analysis-replay"
        >
          <Text style={[styles.playIcon, playing && styles.playOnText]}>
            {playing ? "❚❚" : "▶"}
          </Text>
          <Text style={[styles.playText, playing && styles.playOnText]}>
            {playing ? t("Pause") : t("Replay")}
          </Text>
        </Pressable>
        <View style={styles.speeds} accessibilityRole="radiogroup">
          {REPLAY_SPEEDS.map((one) => (
            <Pressable
              key={one}
              style={[styles.speed, speed === one && styles.speedOn]}
              onPress={() => setSpeed(one)}
              accessibilityRole="radio"
              accessibilityState={{ checked: speed === one }}
              testID={`analysis-speed-${one}`}
            >
              <Text style={[styles.speedText, speed === one && styles.speedOnText]}>
                {`×${one}`}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.md,
  },
  frame: {
    height: MAP_HEIGHT,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: color.map.background,
  },
  page: {
    flex: 1,
    backgroundColor: color.map.background,
  },
  cover: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surfaceRaised,
  },
  coverText: {
    color: color.textMuted,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  play: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  playOn: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  playIcon: {
    color: color.text,
    fontSize: fontSize.small,
  },
  playText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  playOnText: {
    color: color.onAccent,
  },
  speeds: {
    flexDirection: "row",
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  speed: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE - 6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
  },
  speedOn: {
    backgroundColor: color.background,
  },
  speedText: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  speedOnText: {
    color: color.text,
  },
});
