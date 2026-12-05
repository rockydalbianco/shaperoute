import {
  WATER_SPORT_SPOTS_MAX_BOX_DEG,
  type WaterSpotSport,
  type WaterSportSpot,
} from "@shaperoute/shared-types";
import * as Location from "expo-location";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { WebView } from "react-native-webview";

import type { Box } from "../api/flyingSites";
import { waterSportSpotsIn } from "../api/waterSportSpots";
import { t, tLater } from "../i18n";
import { useLanguage } from "../i18n/useLanguage";
import { withMapLibre } from "../map/mapPage";
import { spotPlaces } from "../paddle/placeSpots";
import { PlaceSearch } from "../places/PlaceSearch";
import { useFollowsDoor } from "../social/followsDoor";
import { color, fontSize, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { SpotSheet } from "./SpotSheet";
import { SpotsFilter } from "./SpotsFilter";
import {
  buildSpotsMapPage,
  PLACE_ZOOM,
  parseSpotsMapMessage,
  spotsCollection,
} from "./spotsMapPage";

/**
 * The map of spots (TASK-533 part E, ADR-0428 clarification E), the page
 * of the «Spots» tab, made as the map of takeoffs (takeoffs/TakeoffsMap.tsx):
 * the spots of OpenStreetMap in the box the map shows, asked again once it
 * has stopped for BOX_WAIT_MS; one sport at a time with the pills, every
 * spot with none; «Search spots» finds a place, as «Draw» does on the water
 * (the user's choice of 2026-12-05), and moves the map there; a tap opens
 * the spot's card (SpotSheet). Wider than the server reads, it asks to
 * zoom in; a box without spots says so, and the way to add one on
 * OpenStreetMap stays at the bottom. It starts where the phone last was,
 * when the app may already read the place; it never asks for it.
 */

/** The card of a spot takes at most this share of the screen. */
export const SHEET_SHARE = 0.6;
/** How long the map stays still before its box is asked. */
export const BOX_WAIT_MS = 300;
/** Where to add a missing spot. */
export const OSM_EDIT_URL = "https://www.openstreetmap.org/";
/** What the empty search field says: an English text, shown with `t`. */
export const SPOTS_SEARCH_HINT = tLater("Search spots");

export type Notice = "zoom" | "more" | "none" | "failed" | null;

/** The room the map leaves at its top and bottom, in points. */
export type MapRoom = { top: number; bottom: number };

/** Too wide a box for the server: the app does not ask it. */
export function tooWide(box: Box): boolean {
  return (
    box.north - box.south > WATER_SPORT_SPOTS_MAX_BOX_DEG ||
    box.east - box.west > WATER_SPORT_SPOTS_MAX_BOX_DEG
  );
}

export function noticeText(notice: Notice): string | null {
  switch (notice) {
    case "zoom":
      return t("Zoom in to see the spots.");
    case "more":
      return t("Zoom in to see all the spots.");
    case "none":
      return t("No spots here on OpenStreetMap yet.");
    case "failed":
      return t("The spots could not be loaded.");
    default:
      return null;
  }
}

async function lastPlace(): Promise<[number, number] | null> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) {
      return null;
    }
    const last = await Location.getLastKnownPositionAsync();
    return last === null ? null : [last.coords.latitude, last.coords.longitude];
  } catch {
    return null;
  }
}

type Props = {
  /** The sport chosen in «Settings»: its pill is on when the map opens. */
  sport: WaterSpotSport | null;
  /** The room the tab bar leaves. */
  room: MapRoom;
  fetchFn?: typeof fetch;
  /** The forecast wind of a spot's card (part D2); none until then. */
  windOf?: (lat: number, lon: number) => ReactNode;
};

export function SpotsPage({ sport, room, fetchFn, windOf }: Props) {
  const { height } = useWindowDimensions();
  const language = useLanguage();
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const page = useMemo(
    () => withMapLibre(buildSpotsMapPage(color, language, null)),
    [language],
  );
  const view = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [filter, setFilter] = useState<WaterSpotSport | null>(sport);
  const [near, setNear] = useState<[number, number] | null>(null);
  const asked = useRef(0);
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastBox = useRef<Box | null>(null);

  const call = (script: string) =>
    view.current?.injectJavaScript(`if (window.spots) { ${script} } true;`);
  const send = (spots: readonly WaterSportSpot[]) =>
    call(`window.spots.setSpots(${JSON.stringify(spotsCollection(spots))});`);

  // Where the phone last was, once the map can move.
  useEffect(() => {
    if (!ready) {
      return;
    }
    let alive = true;
    void lastPlace().then((place) => {
      if (alive && place !== null) {
        setNear(place);
        call(`window.spots.center(${place[0]}, ${place[1]}, ${PLACE_ZOOM});`);
      }
    });
    return () => {
      alive = false;
    };
  }, [ready]);

  // No box asked after the page has closed.
  useEffect(
    () => () => {
      if (waiting.current !== null) {
        clearTimeout(waiting.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (ready) {
      call(`window.spots.select(${chosen === null ? "null" : chosen});`);
    }
  }, [ready, chosen]);

  async function show(box: Box, sportShown: WaterSpotSport | null) {
    lastBox.current = box;
    if (tooWide(box)) {
      setNotice("zoom");
      send([]);
      return;
    }
    if (apiUrl === null) {
      setNotice("failed");
      return;
    }
    // Only the latest box counts, if two overlap.
    const request = ++asked.current;
    const answer = await waterSportSpotsIn(apiUrl, box, { fetchFn, sport: sportShown });
    if (request !== asked.current) {
      return;
    }
    if (answer.kind !== "ok") {
      setNotice("failed");
      return;
    }
    const { spots, more } = answer.value;
    setNotice(more ? "more" : spots.length === 0 ? "none" : null);
    send(spots);
  }

  function choose(next: WaterSpotSport | null) {
    setFilter(next);
    setChosen(null);
    if (lastBox.current !== null) {
      void show(lastBox.current, next);
    }
  }

  const text = noticeText(notice);
  return (
    <View style={styles.screen} testID="spots-map">
      <View style={styles.map} accessible accessibilityLabel={t("Spots map")}>
        <WebView
          ref={view}
          style={styles.map}
          source={{ html: page }}
          originWhitelist={["*"]}
          onMessage={(event) => {
            const message = parseSpotsMapMessage(event.nativeEvent.data);
            if (message === null) {
              return;
            }
            if (message.type === "ready") {
              setReady(true);
            } else if (message.type === "box") {
              // A new box while waiting replaces the one before.
              if (waiting.current !== null) {
                clearTimeout(waiting.current);
              }
              waiting.current = setTimeout(() => {
                waiting.current = null;
                void show(message, filter);
              }, BOX_WAIT_MS);
            } else if (message.type === "spot") {
              setChosen(message.id);
            }
          }}
        />
      </View>
      <View
        style={[styles.top, { paddingTop: room.top + space.sm }]}
        pointerEvents="box-none"
      >
        <View style={styles.search} testID="spots-search">
          <PlaceSearch
            near={near}
            suggest={spotPlaces}
            placeholder={SPOTS_SEARCH_HINT}
            onSelect={(place) => {
              const [lat, lon] = place.point;
              call(`window.spots.center(${lat}, ${lon}, ${PLACE_ZOOM});`);
            }}
          />
        </View>
        <SpotsFilter chosen={filter} onChoose={choose} />
      </View>
      {text !== null && (
        <View style={styles.notice} pointerEvents="none" testID="spots-notice">
          <Text style={styles.noticeText}>{text}</Text>
        </View>
      )}
      {chosen !== null && apiUrl !== null ? (
        <View
          style={[
            styles.bottom,
            { paddingBottom: room.bottom, maxHeight: height * SHEET_SHARE },
          ]}
          testID="spots-card"
        >
          <SpotSheet
            spotId={chosen}
            baseUrl={apiUrl}
            token={token}
            onDismiss={() => setChosen(null)}
            fetchFn={fetchFn}
            windOf={windOf}
          />
        </View>
      ) : (
        <Pressable
          style={[styles.missing, { marginBottom: room.bottom + space.xl }]}
          onPress={() => void Linking.openURL(OSM_EDIT_URL)}
          accessibilityRole="link"
          testID="spots-missing"
        >
          <Text style={styles.missingText}>
            {t("Missing a spot? Add it on OpenStreetMap.")}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: color.background,
  },
  map: {
    flex: 1,
    backgroundColor: color.map.background,
  },
  top: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  search: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    padding: space.sm,
  },
  notice: {
    position: "absolute",
    alignSelf: "center",
    top: "45%",
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  noticeText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  missing: {
    position: "absolute",
    alignSelf: "center",
    bottom: 0,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  missingText: {
    color: color.text,
    fontSize: fontSize.body,
  },
});
