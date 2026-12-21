import { useMemo } from "react";
import { Linking, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { WebView } from "react-native-webview";

import { color } from "../theme/tokens";
import { type LiveVideo, PLATFORM_NAME } from "./liveVideoLink";
import {
  loadChoice,
  PLAYER_SETUP,
  playerPage,
  type PlayerOs,
  type PlayerSetup,
  playerSize,
} from "./playerHtml";

/**
 * Every address reaches `loadChoice`, which is the gate. The WebView's own
 * list cannot be: an address outside it is sent to the phone's browser by
 * the WebView itself, the frames of the player included, and it matches by
 * how an address begins («https://www.youtube.com.evil.example» passes
 * «https://www.youtube.com»).
 */
const EVERY_ADDRESS = ["*"];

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
 * nothing of the account is written in the page.
 *
 * Nothing is drawn over it, as both platforms ask: what a caller shows
 * goes under. The video starts at a touch on the player, never by itself.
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
  if (page === null) {
    return null;
  }
  const size = playerSize(video.platform, width ?? screen.width, setup);
  return (
    <View style={[styles.box, size]} testID="live-video-player">
      <WebView
        // Another page is another WebView: nothing of the one before stays.
        key={`${page.baseUrl ?? ""} ${page.playerUrl}`}
        testID="live-video-webview"
        style={styles.fill}
        containerStyle={styles.fill}
        source={
          page.baseUrl === null
            ? { html: page.html }
            : { html: page.html, baseUrl: page.baseUrl }
        }
        originWhitelist={EVERY_ADDRESS}
        onShouldStartLoadWithRequest={(request) => {
          const choice = loadChoice(request, page);
          if (choice === "outside") {
            openOutside(request.url);
          }
          return choice === "inside";
        }}
        // A link that asks for a new window comes to the gate too (Android).
        setSupportMultipleWindows={false}
        javaScriptEnabled
        domStorageEnabled
        // In the page, with what the caller shows under it (iPhone).
        allowsInlineMediaPlayback
        allowsFullscreenVideo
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
