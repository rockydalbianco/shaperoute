import { useMemo, useRef, useState } from "react";
import { Linking, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { WebView } from "react-native-webview";

import { color } from "../theme/tokens";
import { type LiveVideo, PLATFORM_NAME } from "./liveVideoLink";
import {
  isOwnAddress,
  loadChoice,
  PLAYER_SETUP,
  playerPage,
  type PlayerOs,
  type PlayerSetup,
  playerSize,
  privateStore,
} from "./playerHtml";

/**
 * Every address reaches `loadChoice`, which is the gate. The WebView's own
 * list cannot be: an address outside it is sent to the phone's browser by
 * the WebView itself, the frames of the player included, and it matches by
 * how an address begins («https://www.youtube.com.evil.example» passes
 * «https://www.youtube.com»).
 */
const EVERY_ADDRESS = ["*"];

/**
 * How many times a player whose page was taken away by the phone is made
 * again: a page that keeps dying is left alone, with the button under it
 * that opens the video on its platform.
 */
export const MOST_REMAKES = 3;

function openInPhone(url: string): void {
  void Linking.openURL(url).catch(() => undefined);
}

type Props = {
  video: LiveVideo;
  /** How wide it is, in points: the screen unless told. */
  width?: number;
  /** What the trial turns (`PlayerSetup`); the app's own choice unless told. */
  setup?: PlayerSetup;
  /** The phone's system, for the app's id; the tests say. */
  os?: PlayerOs;
  /** Opens a page outside MuW; the tests take it. */
  openOutside?: (url: string) => void;
};

/**
 * A live video of YouTube or Twitch in the platform's own player (TASK-667
 * part A, ADR-0486 points 3 and 7).
 *
 * The WebView is given a page written here (`playerPage`), never an
 * address: the pasted link is not in it, only the id. The page's own
 * address is fixed and is the only one shown; a link of the player to its
 * platform opens outside MuW, every other one goes nowhere (`loadChoice`).
 * No file of the phone can be read, no script of MuW runs in it, and
 * nothing of the account is written in the page. The player's frame is
 * sandboxed (`FRAME_SANDBOX`), and on iPhone what the player stores goes as
 * the page closes (`privateStore`).
 *
 * Nothing is drawn over it, as both platforms ask: what a caller shows
 * goes under. The video starts at a touch on the player, never by itself.
 *
 * When the phone takes the page's process away (short of memory, or after
 * a long time behind another app) the WebView stays white: it is made
 * again, new, with the same page (part B), at most `MOST_REMAKES` times.
 */
export function LiveVideoPlayer({
  video,
  width,
  setup = PLAYER_SETUP,
  os = Platform.OS === "android" ? "android" : "ios",
  openOutside = openInPhone,
}: Props) {
  const screen = useWindowDimensions();
  const page = useMemo(
    () => playerPage(video, os, color.background, setup),
    [video, os, setup],
  );
  // The same object while the page is the same: the WebView is given the
  // page once, and a second load of its address is refused.
  const source = useMemo(() => {
    if (page === null) {
      return null;
    }
    return page.baseUrl === null
      ? { html: page.html }
      : { html: page.html, baseUrl: page.baseUrl };
  }, [page]);
  // The page the WebView has been given already, by its key: its own
  // address loads once and no more (`loadChoice`).
  const given = useRef<string | null>(null);
  // Made again after the phone took its page away.
  const [remakes, setRemakes] = useState(0);
  if (page === null || source === null) {
    return null;
  }
  const size = playerSize(video.platform, width ?? screen.width, setup);
  const forgets = privateStore(os, setup);
  // The whole page and where its data goes: a WebView takes both as it is
  // made, and a page given to the same WebView again would be refused.
  const pageKey = [
    String(remakes),
    forgets ? "private" : "kept",
    page.baseUrl ?? "",
    page.html,
  ].join("\n");
  const remake = () => setRemakes((made) => Math.min(made + 1, MOST_REMAKES));
  return (
    <View style={[styles.box, size]} testID="live-video-player">
      <WebView
        // Another page is another WebView: nothing of the one before stays.
        key={pageKey}
        testID="live-video-webview"
        style={styles.fill}
        containerStyle={styles.fill}
        source={source}
        originWhitelist={EVERY_ADDRESS}
        onShouldStartLoadWithRequest={(request) => {
          // Android does not ask about the page it is given: there the
          // page's own address is never a first load.
          const loaded = os === "android" || given.current === pageKey;
          const choice = loadChoice(request, page, loaded);
          if (choice === "inside" && isOwnAddress(request.url, page)) {
            given.current = pageKey;
          }
          if (choice === "outside") {
            openOutside(request.url);
          }
          return choice === "inside";
        }}
        // A link that asks for a new window comes to the gate too (Android).
        setSupportMultipleWindows={false}
        // The player's cookies and data in a store that goes with the page
        // (iPhone). Never on Android: there it clears every WebView's cookies.
        incognito={forgets}
        javaScriptEnabled
        domStorageEnabled
        // In the page, with what the caller shows under it (iPhone).
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        // Android: no cookie of another site through the player's frame.
        thirdPartyCookiesEnabled={false}
        // The page's process is gone (iPhone, Android): a new WebView.
        onContentProcessDidTerminate={remake}
        onRenderProcessGone={remake}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        accessibilityLabel={PLATFORM_NAME[video.platform]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: color.background,
    overflow: "hidden",
  },
  fill: {
    flex: 1,
    backgroundColor: color.background,
  },
});
