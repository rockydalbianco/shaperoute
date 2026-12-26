import { Linking, StyleSheet, Text, View } from "react-native";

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

/** Approved by the user on 2026-12-22 (TASK-667, «Testi della parte B»,
 * texts 7 and 8). In English; shown with t(). */
export const WATCH_ON = tLater("Watch on {platform}");
export const VIDEO_BEHIND = tLater("The video can be a little behind the numbers.");

function openInPhone(url: string): void {
  void Linking.openURL(url).catch(() => undefined);
}

type Props = {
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
 * The video of a live at the top of its page (TASK-667 part B, ADR-0486;
 * the user's choices 6 and 7). A video of YouTube plays here, in YouTube's
 * own player; one of Twitch has no player in MuW, on any phone: only the
 * button that opens it on Twitch. Under the player, in this order: «Watch
 * on {platform}», the way kept beside the player; the line about the delay;
 * «Report video» for who watches.
 *
 * Everything of MuW is under the player: nothing is drawn over it and no
 * touch of ours lands on it, as both platforms ask.
 */
export function LiveVideoBlock({
  video,
  mine,
  shareId,
  apiUrl,
  token,
  fetchFn,
  apiKey,
  openOutside = openInPhone,
}: Props) {
  const url = liveVideoUrl(video);
  if (url === null) {
    return null;
  }
  return (
    <View testID="live-video-block">
      {video.platform === "youtube" && <LiveVideoPlayer video={video} />}
      <View style={styles.under}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  under: {
    gap: space.xs,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
  watch: {
    minHeight: MIN_TAP_SIZE,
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
