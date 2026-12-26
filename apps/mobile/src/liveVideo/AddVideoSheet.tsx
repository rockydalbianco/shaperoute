import { useEffect, useState } from "react";
import { Alert, Modal, StyleSheet, Text, TextInput, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { t, tLater } from "../i18n";
import type { LiveApiOptions } from "../liveShare/liveShareApi";
import type { KeptValue } from "../storage/keptValue";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import {
  fetchLiveVideo,
  putLiveVideo,
  removeLiveVideo,
  videoFrom,
} from "./liveVideoApi";
import {
  type LiveVideo,
  liveVideoOf,
  MAX_LINK_LENGTH,
  PLATFORM_NAME,
} from "./liveVideoLink";
import { readVideoWarning, VIDEO_WARNING, videoWarningRead } from "./videoWarning";

/** Approved by the user on 2026-12-22 (TASK-667, «Testi della parte B»,
 * texts 1–4, 6 and 10). In English; shown with t() in the app's language. */
export const ADD_VIDEO = tLater("Add a video");
export const VIDEO_LINK = tLater("Video link");
export const VIDEO_LINK_NOTE = tLater(
  "Start a live on YouTube or Twitch, then paste its link here.",
);
export const BAD_VIDEO_LINK = tLater("Use a YouTube or Twitch link.");
export const ADULT_FOR_VIDEO = tLater(
  "To add a video, confirm that you are 18 or older.",
);
export const REMOVE_VIDEO = tLater("Remove video");

type Props = {
  /** The API with the session of who shares. */
  api: LiveApiOptions;
  /** The live share that is on. */
  shareId: string;
  onClose: () => void;
  /** For the tests: where «Got it» is kept. */
  warning?: KeptValue;
};

/** What the sheet knows of the share's video: null until the API has said,
 * and when it could not. */
type Known = { video: LiveVideo | null; adult: boolean } | null;

/**
 * «Add a video» while sharing live (TASK-667 part B, ADR-0486; the user's
 * choices 9 and 10): the link of a live on YouTube or Twitch, pasted by who
 * shares. The link is read here first, with the rules the server has too,
 * so a wrong one is said at once and never sent. Before the first link of
 * a phone, the warning, once; before the first video of an account, «I am
 * 18 or older», the same word as the Live map's: who said it there is not
 * asked again. With a video on, «Remove video».
 *
 * MuW only keeps where the video is: nothing is filmed, sent or kept here.
 */
export function AddVideoSheet(props: Props) {
  return (
    <Modal visible animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <Sheet {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}

function Sheet({ api, shareId, onClose, warning }: Props) {
  const insets = useSafeAreaInsets();
  const [known, setKnown] = useState<Known>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void fetchLiveVideo(api, shareId).then((answer) => {
      if (live && answer.kind === "ok") {
        setKnown({
          video: videoFrom(answer.value.video),
          adult: answer.value.adult_confirmed,
        });
      }
    });
    return () => {
      live = false;
    };
  }, [api, shareId]);

  async function send(url: string, adult: boolean) {
    setBusy(true);
    setProblem(null);
    const answer = await putLiveVideo(api, shareId, url, adult);
    setBusy(false);
    if (answer.kind === "ok") {
      onClose();
    } else if (answer.kind === "ended") {
      setProblem(t("Live ended"));
    } else if (answer.kind === "rejected") {
      setProblem(t(BAD_VIDEO_LINK));
    } else {
      setProblem(t("Something went wrong on our side. Try again in a moment."));
    }
  }

  /** «I am 18 or older», asked only of an account that never said it. */
  function askAdult(url: string, adult: boolean) {
    if (adult) {
      void send(url, false);
      return;
    }
    Alert.alert(t(ADD_VIDEO), t(ADULT_FOR_VIDEO), [
      { text: t("Not now"), style: "cancel" },
      { text: t("I am 18 or older"), onPress: () => void send(url, true) },
    ]);
  }

  async function add() {
    const url = link.trim();
    if (liveVideoOf(url) === null) {
      setProblem(t(BAD_VIDEO_LINK));
      return;
    }
    setProblem(null);
    // Whether the account said it is 18: asked again when the first
    // answer never came, never guessed.
    let adult = known?.adult ?? null;
    if (adult === null) {
      setBusy(true);
      const answer = await fetchLiveVideo(api, shareId);
      setBusy(false);
      if (answer.kind !== "ok") {
        setProblem(
          answer.kind === "ended"
            ? t("Live ended")
            : t("Something went wrong on our side. Try again in a moment."),
        );
        return;
      }
      adult = answer.value.adult_confirmed;
      setKnown({ video: videoFrom(answer.value.video), adult });
    }
    const said = adult;
    if (videoWarningRead(warning)) {
      askAdult(url, said);
      return;
    }
    Alert.alert(t(ADD_VIDEO), t(VIDEO_WARNING), [
      {
        text: t("Got it"),
        onPress: () => {
          readVideoWarning(warning);
          askAdult(url, said);
        },
      },
    ]);
  }

  async function remove() {
    setBusy(true);
    setProblem(null);
    const answer = await removeLiveVideo(api, shareId);
    setBusy(false);
    if (answer.kind === "ok" || answer.kind === "ended") {
      setKnown((was) => (was === null ? was : { ...was, video: null }));
    } else {
      setProblem(t("Something went wrong on our side. Try again in a moment."));
    }
  }

  const on = known?.video ?? null;
  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.md },
      ]}
    >
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {t(ADD_VIDEO)}
        </Text>
        <Tap
          style={styles.close}
          onPress={onClose}
          accessibilityRole="button"
          testID="add-video-close"
        >
          <Text style={styles.buttonText}>{t("Close")}</Text>
        </Tap>
      </View>
      <Text style={styles.label}>{t(VIDEO_LINK)}</Text>
      <TextInput
        style={styles.input}
        value={link}
        onChangeText={(text) => {
          setLink(text);
          setProblem(null);
        }}
        maxLength={MAX_LINK_LENGTH}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        inputMode="url"
        returnKeyType="done"
        editable={!busy}
        accessibilityLabel={t(VIDEO_LINK)}
        testID="add-video-link"
      />
      <Text style={styles.note}>{t(VIDEO_LINK_NOTE)}</Text>
      {problem !== null && (
        <Text
          style={styles.problem}
          accessibilityRole="alert"
          testID="add-video-problem"
        >
          {problem}
        </Text>
      )}
      <Tap
        style={[styles.button, styles.primary, busy && styles.off]}
        onPress={() => void add()}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ disabled: busy, busy }}
        testID="add-video-confirm"
      >
        <Text style={[styles.buttonText, styles.primaryText]}>{t(ADD_VIDEO)}</Text>
      </Tap>
      {on !== null && (
        <View style={styles.onRow} testID="add-video-on">
          <Text style={styles.onName}>{PLATFORM_NAME[on.platform]}</Text>
          <Tap
            style={[styles.button, styles.remove, busy && styles.off]}
            onPress={() => void remove()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
            testID="add-video-remove"
          >
            <Text style={styles.buttonText}>{t(REMOVE_VIDEO)}</Text>
          </Tap>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    gap: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: color.background,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  close: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.lg,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  input: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.input,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.lg,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  primary: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  primaryText: {
    color: color.background,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  onRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  onName: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  remove: {
    flexShrink: 0,
  },
  off: {
    opacity: 0.5,
  },
});
