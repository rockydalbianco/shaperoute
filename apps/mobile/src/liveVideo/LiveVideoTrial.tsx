import { useEffect, useState } from "react";
import {
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { keyboardTone } from "../theme/keyboardTone";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { Tap } from "../ui/Tap";
import {
  type LiveVideo,
  liveVideoOf,
  liveVideoUrl,
  MAX_LINK_LENGTH,
  PLATFORM_NAME,
} from "./liveVideoLink";
import { LiveVideoPlayer } from "./LiveVideoPlayer";
import {
  largeEnough,
  PLAYER_MIN,
  PLAYER_SETUP,
  playerPage,
  type PlayerOs,
  type PlayerSetup,
  playerSize,
  privateStore,
} from "./playerHtml";

/**
 * The trial's words: English, on the testers' build only, so no table has
 * them (as the AirPods trial's row, TASK-627).
 */
export const LIVE_VIDEO_TRIAL = "Live video (trial)";
const NOT_A_LINK = "Not a link to a YouTube video or a Twitch channel.";
const CHECKS = [
  "It plays here, in the page, not full screen.",
  "It has sound.",
  "Full screen and back work.",
  "«Open in …» leaves MuW.",
  "A link inside the player («Watch on YouTube») leaves MuW too.",
  "With «Open» and «Kept» it plays the same as with «Sandboxed» and «Private».",
  "Film this clock with the phone that broadcasts: the gap is the delay.",
];

type Option<Value> = { value: Value; name: string };

const IDENTITIES: Option<PlayerSetup["youtubeIdentity"]>[] = [
  { value: "app", name: "App ID" },
  { value: "site", name: "getmuw.app" },
  { value: "none", name: "Nobody" },
];
const HOSTS: Option<boolean>[] = [
  { value: true, name: "No cookies" },
  { value: false, name: "Standard" },
];
const LAYOUTS: Option<PlayerSetup["twitchLayout"]>[] = [
  { value: "min400", name: "400 wide" },
  { value: "screen", name: "Screen width" },
];
const FRAMES: Option<PlayerSetup["frame"]>[] = [
  { value: "sandboxed", name: "Sandboxed" },
  { value: "open", name: "Open" },
];
const STORAGES: Option<PlayerSetup["storage"]>[] = [
  { value: "private", name: "Private" },
  { value: "kept", name: "Kept" },
];

function openInPhone(url: string): void {
  void Linking.openURL(url).catch(() => undefined);
}

function phoneTime(): Date {
  return new Date();
}

function two(n: number): string {
  return String(n).padStart(2, "0");
}

/** The phone's time to the second, to read a video's delay against. */
function clockOf(at: Date): string {
  return `${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`;
}

/** What the trial knows of the player on screen, one line each. */
function factsOf(
  video: LiveVideo,
  os: PlayerOs,
  setup: PlayerSetup,
  width: number,
): string[] {
  const page = playerPage(video, os, color.background, setup);
  const size = playerSize(video.platform, width, setup);
  const least = PLAYER_MIN[video.platform];
  return [
    `Platform: ${PLATFORM_NAME[video.platform]}`,
    video.platform === "youtube"
      ? `Video: ${video.videoId}`
      : `Channel: ${video.channel}`,
    `Player: ${page?.playerUrl ?? "none"}`,
    `Page address: ${page?.baseUrl ?? "none (no Referer)"}`,
    `Size: ${size.width} × ${size.height} pt`,
    `Smallest allowed: ${least.width} × ${least.height}, ${
      largeEnough(video.platform, size) ? "met" : "not met on this screen"
    }`,
    `Frame: ${setup.frame === "sandboxed" ? "sandboxed" : "open"}`,
    `Cookies and data: ${
      privateStore(os, setup) ? "private, gone with the page" : "kept on the phone"
    }`,
  ];
}

function Choice<Value>({
  name,
  options,
  chosen,
  onChoose,
}: {
  name: string;
  options: Option<Value>[];
  chosen: Value;
  onChoose: (value: Value) => void;
}) {
  return (
    <View style={styles.choice}>
      <Text style={styles.label}>{name}</Text>
      <View
        style={styles.options}
        accessibilityRole="radiogroup"
        accessibilityLabel={name}
      >
        {options.map((option) => {
          const on = option.value === chosen;
          return (
            <Tap
              key={option.name}
              style={[styles.option, on && styles.optionOn]}
              onPress={() => onChoose(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={option.name}
            >
              <Text style={[styles.optionText, on && styles.optionTextOn]}>
                {option.name}
              </Text>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

type Props = {
  onClose: () => void;
  /** The phone's system, for the app's id; the tests say. */
  os?: PlayerOs;
  /** Opens a page outside MuW; the tests take it. */
  openOutside?: (url: string) => void;
  /** The time of the clock under the player; the tests say. */
  now?: () => Date;
  /** How wide the page is, in points: the screen unless the tests say. */
  width?: number;
};

/**
 * The trial of a live video inside MuW (TASK-667 part A): a link is
 * pasted, the platform's own player shows at the top, as the Live page
 * will have it, and everything else sits under it, never over it: the way
 * out of MuW, the link's field, what the trial can turn, and what it knows
 * of the player on screen. Nobody but the testers' build opens it
 * (`LiveVideoTrialEntry`).
 */
export function LiveVideoTrial({
  onClose,
  os = Platform.OS === "android" ? "android" : "ios",
  openOutside = openInPhone,
  now = phoneTime,
  width: told,
}: Props) {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const width = told ?? screen.width;
  const [link, setLink] = useState("");
  const [video, setVideo] = useState<LiveVideo | null>(null);
  const [refused, setRefused] = useState(false);
  const [setup, setSetup] = useState<PlayerSetup>(PLAYER_SETUP);
  const [clock, setClock] = useState(() => clockOf(now()));

  useEffect(() => {
    const ticking = setInterval(() => setClock(clockOf(now())), 1000);
    return () => clearInterval(ticking);
  }, [now]);

  function show() {
    const found = liveVideoOf(link);
    setVideo(found);
    setRefused(found === null);
  }

  const outside = video === null ? null : liveVideoUrl(video);
  const placeholder = playerSize("youtube", width);
  return (
    <View style={[styles.page, { paddingTop: insets.top }]} testID="live-video-trial">
      <View style={styles.header}>
        <BackButton onPress={onClose} testID="live-video-trial-back" />
        <Text style={styles.title} accessibilityRole="header">
          {LIVE_VIDEO_TRIAL}
        </Text>
      </View>
      {video === null ? (
        <View style={[styles.empty, placeholder]} testID="live-video-trial-empty">
          <Text style={styles.note}>The player shows here.</Text>
        </View>
      ) : (
        <LiveVideoPlayer
          video={video}
          width={width}
          setup={setup}
          os={os}
          openOutside={openOutside}
        />
      )}
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + space.xl },
        ]}
        keyboardShouldPersistTaps="handled"
        testID="live-video-trial-under"
      >
        {video !== null && outside !== null && (
          <Tap
            style={styles.button}
            onPress={() => openOutside(outside)}
            accessibilityRole="button"
            testID="live-video-trial-outside"
          >
            <Text style={styles.buttonText}>
              {`Open in ${PLATFORM_NAME[video.platform]}`}
            </Text>
          </Tap>
        )}
        <View style={styles.choice}>
          <Text style={styles.label}>Link</Text>
          <TextInput
            style={styles.input}
            value={link}
            onChangeText={setLink}
            onSubmitEditing={show}
            placeholder="YouTube or Twitch link"
            placeholderTextColor={color.textFaint}
            keyboardAppearance={keyboardTone}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={MAX_LINK_LENGTH}
            returnKeyType="go"
            accessibilityLabel="Link"
            testID="live-video-trial-link"
          />
          <Tap
            style={styles.button}
            onPress={show}
            accessibilityRole="button"
            testID="live-video-trial-show"
          >
            <Text style={styles.buttonText}>Show</Text>
          </Tap>
          {refused && (
            <Text style={styles.problem} accessibilityRole="alert">
              {NOT_A_LINK}
            </Text>
          )}
        </View>
        <Choice
          name="YouTube: the page says it is"
          options={IDENTITIES}
          chosen={setup.youtubeIdentity}
          onChoose={(youtubeIdentity) => setSetup({ ...setup, youtubeIdentity })}
        />
        <Choice
          name="YouTube: player"
          options={HOSTS}
          chosen={setup.youtubeNoCookie}
          onChoose={(youtubeNoCookie) => setSetup({ ...setup, youtubeNoCookie })}
        />
        <Choice
          name="Twitch: page"
          options={LAYOUTS}
          chosen={setup.twitchLayout}
          onChoose={(twitchLayout) => setSetup({ ...setup, twitchLayout })}
        />
        <Choice
          name="Player: frame"
          options={FRAMES}
          chosen={setup.frame}
          onChoose={(frame) => setSetup({ ...setup, frame })}
        />
        {os === "ios" && (
          // Android keeps them whatever is chosen (`privateStore`).
          <Choice
            name="Player: cookies and data"
            options={STORAGES}
            chosen={setup.storage}
            onChoose={(storage) => setSetup({ ...setup, storage })}
          />
        )}
        <View style={styles.facts} testID="live-video-trial-facts">
          <Text style={styles.fact}>{`Now: ${clock}`}</Text>
          {video !== null &&
            factsOf(video, os, setup, width).map((fact) => (
              <Text key={fact} style={styles.fact} selectable>
                {fact}
              </Text>
            ))}
        </View>
        <View style={styles.facts}>
          <Text style={styles.label}>What to check</Text>
          {CHECKS.map((check) => (
            <Text key={check} style={styles.note}>
              {check}
            </Text>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  header: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.md,
    gap: space.md,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surface,
  },
  content: {
    gap: space.lg,
    padding: space.md,
  },
  choice: {
    gap: space.sm,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  option: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  optionOn: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  optionText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  optionTextOn: {
    color: color.onAccent,
    fontWeight: fontWeight.semibold,
  },
  input: {
    minHeight: MIN_TAP_SIZE,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: fontSize.input,
    color: color.text,
    backgroundColor: color.surface,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  facts: {
    gap: space.xs,
  },
  fact: {
    color: color.text,
    fontSize: fontSize.small,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
});
