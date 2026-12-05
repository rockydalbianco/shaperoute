import type { LatLon, MatchPitch } from "@shaperoute/shared-types";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

import { t } from "../i18n";
import { useLanguage } from "../i18n/useLanguage";
import { withMapLibre } from "../map/mapPage";
import type { TrackFix } from "../navigation/trackRecorder";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import type { LiveHalf } from "./matchState";
import { pitchOfTaps } from "./cornerTaps";
import {
  buildPitchCornersMapPage,
  parsePitchCornersMapMessage,
  pitchCollection,
  tapsCollection,
} from "./pitchCornersMapPage";

/**
 * «Tap two opposite corners of the pitch» (TASK-552 part B5c, ADR-0436),
 * at the end of a match whose pitch OpenStreetMap does not have, or when it
 * does not answer: the map of the track, two taps, and the pitch they make
 * goes to the match (`source: "taps"`), whose heat map then shows in place
 * of this card (PitchHeat.tsx). Two taps that make no pitch (too close, or
 * a whole park) stay on the map until «Start again».
 */

/** The map's height: enough to tap a corner, the card still a card. */
export const CORNERS_MAP_HEIGHT = 260;
/** The most points of the track the page is given: enough for its shape. */
export const MAX_TRACK_POINTS = 1500;

type Props = {
  fixes: readonly TrackFix[];
  halves: readonly LiveHalf[];
  onPitch: (pitch: MatchPitch) => void;
};

/** Every n-th fix, so that a long match is still a light page. */
export function thinned(fixes: readonly TrackFix[]): LatLon[] {
  const step = Math.max(1, Math.ceil(fixes.length / MAX_TRACK_POINTS));
  return fixes.filter((_, i) => i % step === 0).map((fix) => fix.point);
}

export function PitchCorners({ fixes, halves, onPitch }: Props) {
  const language = useLanguage();
  const page = useMemo(
    () => withMapLibre(buildPitchCornersMapPage(color, language, thinned(fixes))),
    [language, fixes],
  );
  const view = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [taps, setTaps] = useState<LatLon[]>([]);

  const call = (script: string) =>
    view.current?.injectJavaScript(`if (window.corners) { ${script} } true;`);

  useEffect(() => {
    if (ready) {
      call(`window.corners.setTaps(${JSON.stringify(tapsCollection(taps))});`);
    }
  }, [ready, taps]);

  function tapped(point: LatLon) {
    if (taps.length >= 2) {
      return;
    }
    const next = [...taps, point];
    setTaps(next);
    if (next.length < 2) {
      return;
    }
    const pitch = pitchOfTaps(next[0], next[1], fixes, halves);
    if (pitch !== null) {
      call(`window.corners.setPitch(${JSON.stringify(pitchCollection(pitch))});`);
      onPitch(pitch);
    }
  }

  function again() {
    setTaps([]);
    call(`window.corners.setPitch(${JSON.stringify(pitchCollection(null))});`);
  }

  return (
    <View style={styles.card} testID="pitch-corners">
      <Text style={styles.title} accessibilityRole="header">
        {t("Where you played")}
      </Text>
      <Text style={styles.ask}>{t("Tap two opposite corners of the pitch")}</Text>
      <View style={styles.map} testID="pitch-corners-map">
        <WebView
          ref={view}
          style={styles.web}
          source={{ html: page }}
          originWhitelist={["*"]}
          onMessage={(event) => {
            const message = parsePitchCornersMapMessage(event.nativeEvent.data);
            if (message?.type === "ready") {
              setReady(true);
            } else if (message?.type === "tap") {
              tapped([message.lat, message.lon]);
            }
          }}
        />
      </View>
      {taps.length > 0 && (
        <Pressable
          style={styles.button}
          onPress={again}
          accessibilityRole="button"
          testID="pitch-corners-again"
        >
          <Text style={styles.buttonText}>{t("Start again")}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
  },
  title: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  ask: {
    color: color.text,
    fontSize: fontSize.body,
  },
  map: {
    height: CORNERS_MAP_HEIGHT,
    overflow: "hidden",
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  web: {
    flex: 1,
    backgroundColor: color.map.background,
  },
  button: {
    alignSelf: "flex-end",
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
