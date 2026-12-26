import type { LiveMapDot, Person } from "@shaperoute/shared-types";
import {
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import type { Account } from "../account/useAccount";
import { personPhotoSource } from "../api/people";
import { knownPoint } from "../groups/groupText";
import { t } from "../i18n";
import { useLanguage } from "../i18n/useLanguage";
import { LiveViewScreen } from "../liveShare/LiveViewScreen";
import { withMapLibre } from "../map/mapPage";
import { Chevron } from "../nutrition/day/Chevron";
import { LiveMapSetting, LiveMapSign } from "../settings/LiveMapSetting";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Glass } from "../ui/Glass";
import { Tap } from "../ui/Tap";
import type { LiveMapBox } from "./liveMapApi";
import { CheerButton } from "../cheers/CheerButton";
import { InviteButton } from "../outingInvites/InviteButton";
import { InviteOutingForm } from "../outingInvites/InviteOutingForm";
import { LiveMapCard } from "./LiveMapCard";
import { LiveMapList } from "./LiveMapList";
import {
  buildLiveMapPage,
  dotsCollection,
  parseLiveMapMessage,
  PLACE_ZOOM,
} from "./liveMapPage";
import { useLiveMap } from "./useLiveMap";

/**
 * The Live map (TASK-592 part D, ADR-0456; the user's choices 2, 6, 7 and
 * the look chosen on 2026-12-08): over the app from «Map» in the Feed's
 * «Live» row. Who is out now in the box the map shows (`useLiveMap`): who
 * one follows a dot with the name, anybody else a zone, each in the colour
 * of its kind of sport. A capsule at the top says how many, or that nobody
 * is out; a tap on it opens the list of them (`LiveMapList`), the way to
 * each for a screen reader. A tap on somebody, there or on the map, opens
 * their card (`LiveMapCard`), with a ring that pulses around them on the
 * map. Who leaves the map takes their card with them, and the last one the
 * list: neither opens again by itself. The button at the top right opens
 * «Who can see me on the Live map» (`LiveMapSetting`), the same choice as in
 * «Settings». It starts where the phone last was, when the app may already
 * read the place; it never asks for it, and tells the server nothing but the
 * box.
 */
type Props = {
  apiUrl: string;
  token: string;
  /** For the row of the setting: the account, and what ends its session. */
  account: Pick<Account, "state" | "sessionEnded">;
  onClose: () => void;
  /** «Profile»: the map closes first, the profile opens over the app. */
  onProfile: (person: Person) => void;
  /** «Message»; left out where there are no messages. */
  onMessage?: (person: Person) => void;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

type Handle = {
  /** Android's «back», and VoiceOver's escape gesture: what is open over the
   * map goes, then the map. */
  back: () => void;
};

export function LiveMapScreen(props: Props) {
  const map = useRef<Handle>(null);
  return (
    <Modal visible animationType="slide" onRequestClose={() => map.current?.back()}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <LiveMapPage {...props} handle={map} />
      </SafeAreaProvider>
    </Modal>
  );
}

/** What is open over the map, one thing at a time: the list of who is on it,
 * the card of one of them, or «Who can see me on the Live map». */
type Open =
  | { what: "list" }
  | { what: "card"; id: string; fromList: boolean }
  | { what: "choice" };

/** How far over the middle of the screen the map puts somebody picked from
 * the list, as a part of its height: their card takes the lower half. */
const OVER_CARD = 0.17;

/** What the capsule at the top says; null while nothing is known. */
export function capsuleText(
  count: number,
  answered: boolean,
  stale: boolean,
  more: boolean,
): string | null {
  if (count > 0) {
    return more ? t("{count}+ live now", { count }) : t("{count} live now", { count });
  }
  if (stale) {
    return t("No connection. Try again when you are online.");
  }
  return answered ? t("Nobody is out right now") : null;
}

/** The screen itself, inside the safe area of what holds it. */
export function LiveMapPage({
  apiUrl,
  token,
  account,
  onClose,
  onProfile,
  onMessage,
  fetchFn,
  apiKey,
  handle,
}: Props & { handle?: Ref<Handle> }) {
  const insets = useSafeAreaInsets();
  const language = useLanguage();
  const page = useMemo(
    () => withMapLibre(buildLiveMapPage(color, language, color.liveMap, null)),
    [language],
  );
  const api = useMemo(
    () => ({ baseUrl: apiUrl, token, fetchFn, key: apiKey }),
    [apiKey, apiUrl, fetchFn, token],
  );
  const view = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [box, setBox] = useState<(LiveMapBox & { zoom: number }) | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [watching, setWatching] = useState<LiveMapDot | null>(null);
  const [inviting, setInviting] = useState<LiveMapDot | null>(null);
  // Always on here: the way in is not drawn while the Live map is off.
  const { sessionEnded } = account;
  const signedOut = useCallback(() => sessionEnded(token), [sessionEnded, token]);
  const { dots, more, stale, answered } = useLiveMap(api, box, true, signedOut);

  const call = (script: string) =>
    view.current?.injectJavaScript(`if (window.liveMap) { ${script} } true;`);

  // Where the phone last was, once the map can move.
  useEffect(() => {
    if (!ready) {
      return;
    }
    let alive = true;
    void knownPoint().then((place) => {
      if (alive && place !== null) {
        call(`window.liveMap.center(${place[0]}, ${place[1]}, ${PLACE_ZOOM});`);
      }
    });
    return () => {
      alive = false;
    };
  }, [ready]);

  useEffect(() => {
    if (ready) {
      call(`window.liveMap.setDots(${JSON.stringify(dotsCollection(dots))});`);
    }
  }, [ready, dots]);

  // Somebody whose live ended is on the map no more: neither is their card.
  const card = open?.what === "card" ? open : null;
  const dot =
    card === null
      ? null
      : (dots.find((one) => one.person.public_id === card.id) ?? null);
  const listed = open?.what === "list";
  // Closed, not hidden: it would open again by itself when they come back.
  if ((listed && dots.length === 0) || (card !== null && dot === null)) {
    setOpen(null);
  }
  const back = () => (open === null ? onClose() : setOpen(null));
  useImperativeHandle(handle, () => ({ back }));
  const marked = dot === null ? null : dot.person.public_id;
  useEffect(() => {
    if (ready) {
      call(`window.liveMap.select(${JSON.stringify(marked)});`);
    }
  }, [ready, marked]);

  // Picked from the list: their card, and the map brings them over it.
  const pick = (one: LiveMapDot) => {
    setOpen({ what: "card", id: one.person.public_id, fromList: true });
    if (box !== null) {
      // A map of the whole world: never past the pole.
      const lat = Math.max(-90, one.lat - (box.north - box.south) * OVER_CARD);
      call(`window.liveMap.center(${lat}, ${one.lon}, ${box.zoom});`);
    }
  };

  const choosing = open?.what === "choice";
  const capsule = capsuleText(dots.length, answered, stale, more);
  const said = (
    <Text style={styles.capsuleText} numberOfLines={2} accessibilityLiveRegion="polite">
      {capsule}
    </Text>
  );
  const shareId = dot === null ? null : dot.share_id;
  return (
    <View style={styles.screen} onAccessibilityEscape={back} testID="live-map">
      <View style={styles.map} accessible accessibilityLabel={t("Live map")}>
        <WebView
          ref={view}
          style={styles.map}
          source={{ html: page }}
          originWhitelist={["*"]}
          onMessage={(event) => {
            const message = parseLiveMapMessage(event.nativeEvent.data);
            if (message === null) {
              return;
            }
            if (message.type === "ready") {
              setReady(true);
            } else if (message.type === "box") {
              const { south, west, north, east, zoom } = message;
              setBox({ south, west, north, east, zoom });
            } else if (message.type === "dot") {
              setOpen({ what: "card", id: message.id, fromList: false });
            } else if (message.type === "away") {
              setOpen(null);
            }
          }}
        />
      </View>
      <View
        style={[styles.top, { paddingTop: insets.top + space.sm }]}
        pointerEvents="box-none"
      >
        <Glass style={styles.round}>
          <Tap
            style={styles.roundTap}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("Close")}
            testID="live-map-close"
          >
            <Text style={styles.close}>✕</Text>
          </Tap>
        </Glass>
        <View
          style={styles.middle}
          pointerEvents={dots.length > 0 ? "box-none" : "none"}
        >
          {capsule !== null && (
            <Glass testID="live-map-capsule">
              {dots.length > 0 ? (
                <Tap
                  style={styles.capsule}
                  onPress={() => setOpen(listed ? null : { what: "list" })}
                  accessibilityRole="button"
                  accessibilityLabel={capsule}
                  accessibilityState={{ expanded: listed }}
                  testID="live-map-people"
                >
                  <View style={styles.live} />
                  {said}
                  <Chevron
                    way={listed ? "up" : "down"}
                    size={CHEVRON}
                    colour={color.text}
                  />
                </Tap>
              ) : (
                <View style={styles.capsule}>{said}</View>
              )}
            </Glass>
          )}
        </View>
        <Glass style={styles.round}>
          <Tap
            style={styles.roundTap}
            onPress={() => setOpen(choosing ? null : { what: "choice" })}
            accessibilityRole="button"
            accessibilityLabel={t("Who can see me on the Live map")}
            accessibilityState={{ expanded: choosing }}
            testID="live-map-audience"
          >
            <LiveMapSign />
          </Tap>
        </Glass>
      </View>
      {choosing && (
        <View
          style={[styles.bottom, { paddingBottom: insets.bottom + space.md }]}
          pointerEvents="box-none"
          testID="live-map-choice"
        >
          <ScrollView style={styles.panel} bounces={false}>
            <LiveMapSetting
              account={account}
              enabled
              opened
              api={{ baseUrl: apiUrl, fetchFn, key: apiKey }}
            />
          </ScrollView>
        </View>
      )}
      {listed && (
        <View
          style={[styles.bottom, { paddingBottom: insets.bottom + space.md }]}
          pointerEvents="box-none"
        >
          <LiveMapList
            dots={dots}
            photoOf={(person) => personPhotoSource(apiUrl, token, person, apiKey)}
            onPick={pick}
          />
        </View>
      )}
      {dot !== null && (
        <View
          style={[styles.bottom, { paddingBottom: insets.bottom + space.md }]}
          pointerEvents="box-none"
        >
          <LiveMapCard
            dot={dot}
            fromList={card?.fromList}
            photo={personPhotoSource(apiUrl, token, dot.person, apiKey)}
            onWatch={dot.exact && shareId !== null ? () => setWatching(dot) : undefined}
            onMessage={
              onMessage === undefined ? undefined : () => onMessage(dot.person)
            }
            onProfile={() => onProfile(dot.person)}
            cheer={
              <CheerButton
                key={dot.person.public_id}
                api={api}
                publicId={dot.person.public_id}
              />
            }
            invite={
              // The message goes in the chat: nothing without messages.
              onMessage === undefined || !dot.exact ? undefined : (
                <InviteButton
                  // Not the key of «Cheer», its neighbour in the card.
                  key={`invite-${dot.person.public_id}`}
                  api={api}
                  publicId={dot.person.public_id}
                  onPress={() => setInviting(dot)}
                />
              )
            }
          />
        </View>
      )}
      {inviting !== null && onMessage !== undefined && (
        <InviteOutingForm
          api={api}
          person={inviting.person}
          activity={inviting.activity}
          onClose={() => setInviting(null)}
          // Sent: the conversation, where the invitation is.
          onSent={() => {
            setInviting(null);
            onMessage(inviting.person);
          }}
        />
      )}
      {watching !== null && watching.share_id !== null && (
        <LiveViewScreen
          shareId={watching.share_id}
          apiUrl={apiUrl}
          token={token}
          name={watching.person.username}
          cheerTo={watching.person.public_id}
          onClose={() => setWatching(null)}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
    </View>
  );
}

const LIVE_DOT = 8;
const CHEVRON = 16;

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
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  round: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
  },
  roundTap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  close: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  middle: {
    flex: 1,
    alignItems: "center",
  },
  capsule: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  // The red of a live under way, as in the Feed's «Live» row.
  live: {
    width: LIVE_DOT,
    height: LIVE_DOT,
    borderRadius: radius.pill,
    backgroundColor: color.error,
  },
  capsuleText: {
    flexShrink: 1,
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.md,
  },
  panel: {
    flexGrow: 0,
  },
});
