import type { CourtHeatSport, LatLon, MatchPitch } from "@shaperoute/shared-types";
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
import { courtOfTaps } from "./courtMap";
import type { LiveHalf } from "./matchState";
import { CORNERS_MAP_HEIGHT, thinned } from "./PitchCorners";
import {
  buildPitchCornersMapPage,
  parsePitchCornersMapMessage,
  pitchCollection,
  tapsCollection,
} from "./pitchCornersMapPage";

/**
 * Two taps on the opposite corners of a court of basketball or tennis
 * (TASK-552 part J2, ADR-0436), at the end of a match whose court
 * OpenStreetMap does not have, or when it does not answer: football's map
 * of the track (pitchCornersMapPage.ts, PitchCorners.tsx left as they
 * are), and the court of the sport's proportions on that diagonal that
 * lies along the track (courtMap.ts, part J's measures). Its text is
 * football's, which says «court» in four languages of five.
 */

type Props = {
  sport: CourtHeatSport;
  fixes: readonly TrackFix[];
  halves: readonly LiveHalf[];
  onCourt: (court: MatchPitch) => void;
};

export function CourtCorners({ sport, fixes, halves, onCourt }: Props) {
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
    const court = courtOfTaps(sport, next[0], next[1], fixes, halves);
    if (court !== null) {
      call(`window.corners.setPitch(${JSON.stringify(pitchCollection(court))});`);
      onCourt(court);
    }
  }

  function again() {
    setTaps([]);
    call(`window.corners.setPitch(${JSON.stringify(pitchCollection(null))});`);
  }

  return (
    <View style={styles.card} testID="court-corners">
      <Text style={styles.title} accessibilityRole="header">
        {t("Where you played")}
      </Text>
      <Text style={styles.ask}>{t("Tap two opposite corners of the pitch")}</Text>
      <View style={styles.map} testID="court-corners-map">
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
          testID="court-corners-again"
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
