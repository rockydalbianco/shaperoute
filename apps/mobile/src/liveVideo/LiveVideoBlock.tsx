import { useEffect, useState } from "react";
import {
  AppState,
  Linking,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { t, tLater } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { LiveVideoPlayer } from "./LiveVideoPlayer";
import { LiveVideoReport } from "./LiveVideoReport";
import { type LiveVideo, liveVideoUrl, PLATFORM_NAME } from "./liveVideoLink";
import { PLAYER_MIN, playerSize } from "./playerHtml";

/** Approved by the user on 2026-12-22 (TASK-667, «Testi della parte B»,
 * texts 7 and 8). In English; shown with t(). */
export const WATCH_ON = tLater("Watch on {platform}");
export const VIDEO_BEHIND = tLater("The video can be a little behind the numbers.");

/** The most of the screen's height the player takes: the data stay in
 * sight under it, also on a screen on its side. */
export const PLAYER_MOST_OF_HEIGHT = 0.4;

/**
 * How wide the player is on a screen `width` by `height`: the whole width,
 * unless its 16:9 would take more than `PLAYER_MOST_OF_HEIGHT` of the
 * height; then narrower, but never lower than YouTube's least height.
 */
export function playerWidth(width: number, height: number): number {
  const tallest = Math.max(height * PLAYER_MOST_OF_HEIGHT, PLAYER_MIN.youtube.height);
  return Math.min(width, Math.round((tallest * 16) / 9));
}

function openInPhone(url: string): void {
  void Linking.openURL(url).catch(() => undefined);
}

type PlayerProps = {
  video: LiveVideo;
  /** The phone's system; the tests say. */
  os?: typeof Platform.OS;
};

/**
 * The player of a live's video, at the top of its page (TASK-667 part B,
 * ADR-0486; the user's choices 6 and 7). Only YouTube has one: a video of
 * Twitch shows nothing here, on any phone (`LiveVideoUnder` has its
 * button).
 *
 * Opening a live asks YouTube for nothing. In the player's place there is
 * a box of MuW with YouTube's name: the player, and with it the first
 * request to YouTube, comes at a touch on it. So who opens a live for the
 * map tells YouTube nothing.
 *
 * On Android a page left behind (another app, the phone locked) would go
 * on playing its sound: the player goes back to the box, and starts again
 * at a touch. Another video is another box.
 */
export function LiveVideoBlock({ video, os = Platform.OS }: PlayerProps) {
  if (video.platform !== "youtube" || liveVideoUrl(video) === null) {
    return null;
  }
  // Another video starts as a new box, with the player's tries new too.
  return <Box key={video.videoId} video={video} os={os} />;
}

function Box({ video, os }: Required<PlayerProps>) {
  const screen = useWindowDimensions();
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (os !== "android") {
      return;
    }
    const listening = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        setStarted(false);
      }
    });
    return () => listening.remove();
  }, [os]);
  const width = playerWidth(screen.width, screen.height);
  const size = playerSize(video.platform, width);
  return (
    <View style={styles.top} testID="live-video-block">
      {started ? (
        <LiveVideoPlayer video={video} width={width} />
      ) : (
        <Tap
          style={[styles.box, size]}
          onPress={() => setStarted(true)}
          accessibilityRole="button"
          accessibilityLabel={PLATFORM_NAME[video.platform]}
          testID="live-video-start"
        >
          <Text style={styles.play}>▶</Text>
          <Text style={styles.name}>{PLATFORM_NAME[video.platform]}</Text>
        </Tap>
      )}
    </View>
  );
}

type UnderProps = {
  video: LiveVideo;
  /** The viewer is who shares: nothing to report. */
  mine: boolean;
  shareId: string;
  apiUrl: string;
  token: string;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  /** Opens a page outside MuW; the tests take it. */
  openOutside?: (url: string) => void;
};

/**
 * What goes with a live's video, under the player and never over it, in
 * this order: «Watch on {platform}», the way kept beside the player and
 * the only one for Twitch; the line about the delay; «Report video» for who
 * watches.
 */
export function LiveVideoUnder({
  video,
  mine,
  shareId,
  apiUrl,
  token,
  fetchFn,
  apiKey,
  openOutside = openInPhone,
}: UnderProps) {
  const url = liveVideoUrl(video);
  if (url === null) {
    return null;
  }
  return (
    <View style={styles.under} testID="live-video-under">
      <Tap
        style={styles.watch}
        onPress={() => openOutside(url)}
        accessibilityRole="link"
        testID="live-video-watch"
      >
        <Text style={styles.watchText}>
          {t(WATCH_ON, { platform: PLATFORM_NAME[video.platform] })}
        </Text>
      </Tap>
      <Text style={styles.line}>{t(VIDEO_BEHIND)}</Text>
      {!mine && (
        <LiveVideoReport
          apiUrl={apiUrl}
          token={token}
          shareId={shareId}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    alignItems: "center",
    backgroundColor: color.background,
  },
  box: {
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    backgroundColor: color.surface,
  },
  play: {
    color: color.text,
    fontSize: fontSize.title,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  under: {
    gap: space.xs,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
  watch: {
    minHeight: MIN_TAP_SIZE,
    // Grows with a large text.
    paddingVertical: space.xs,
    alignSelf: "flex-start",
    paddingHorizontal: space.lg,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  watchText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  line: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
