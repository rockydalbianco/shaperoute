import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { LiveVideoState } from "@shaperoute/shared-types";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { t, tLater } from "../i18n";
import type { LiveApiOptions } from "../liveShare/liveShareApi";
import type { KeptValue } from "../storage/keptValue";
import { keyboardTone } from "../theme/keyboardTone";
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
  type VideoAnswer,
  videoFrom,
} from "./liveVideoApi";
import { videoIsOff, videoMayBeOn } from "./liveVideoEnds";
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

/** What is said of a request that did not go, in texts the app has. */
export function videoProblem(
  answer: Exclude<VideoAnswer<unknown>, { kind: "ok" }>,
): string {
  switch (answer.kind) {
    case "signed_out":
      return t("Your session has ended. Log in again.");
    case "ended":
      return t("Live ended");
    case "rejected":
      return t(BAD_VIDEO_LINK);
    case "too_many":
      return t(
        "Too many requests to the API in the last minute. Wait a minute, then try again.",
      );
    case "offline":
      return t("No connection. Try again when you are online.");
    default:
      return t("Something went wrong on our side. Try again in a moment.");
  }
}

/**
 * «Add a video» while sharing live (TASK-667 part B, ADR-0486; the user's
 * choices 9 and 10): the link of a live on YouTube or Twitch, pasted by who
 * shares. The link is read here first, with the rules the server has too,
 * so a wrong one is said at once and never sent. Before the first link of
 * a phone, the warning, once; before the first video of an account, «I am
 * 18 or older», the same word as the Live map's: who said it there is not
 * asked again. With a video on, «Remove video».
 *
 * A video shows where somebody is, so the sheet never lets one go on, or
 * seem off, behind the person's back:
 * - closed, it does nothing more: no link is sent and no question is asked
 *   by a sheet that is no longer there;
 * - while a link is on its way it cannot be closed: once sent it cannot be
 *   taken back, and its answer is what says whether the video is on;
 * - a video is «off» only when the server said so; when it said nothing
 *   (no network, the session over) the sheet says that and keeps «Remove
 *   video», which is there also while it does not know whether one is on.
 *
 * MuW only keeps where the video is: nothing is filmed, sent or kept here.
 */
export function AddVideoSheet(props: Props) {
  // A link on its way: Android's back waits for its answer, as «Close».
  const sendingRef = useRef(false);
  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={() => {
        if (!sendingRef.current) {
          props.onClose();
        }
      }}
    >
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <Sheet {...props} sendingRef={sendingRef} />
      </SafeAreaProvider>
    </Modal>
  );
}

function Sheet({
  api,
  shareId,
  onClose,
  warning,
  sendingRef,
}: Props & { sendingRef: RefObject<boolean> }) {
  const insets = useSafeAreaInsets();
  const [known, setKnown] = useState<Known>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [onItsWay, setOnItsWay] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** The first reading did not come: «Try again». */
  const [unread, setUnread] = useState(false);
  // On screen: false from the moment the sheet goes, for what comes late.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  /** What an answer about the state says: the state, or null with the
   * reason said. */
  const took = useCallback(
    (answer: VideoAnswer<LiveVideoState>, say: boolean): Known => {
      if (answer.kind !== "ok") {
        setUnread(true);
        if (say) {
          setProblem(videoProblem(answer));
        }
        return null;
      }
      const state = {
        video: videoFrom(answer.value.video),
        adult: answer.value.adult_confirmed,
      };
      setUnread(false);
      setKnown(state);
      return state;
    },
    [],
  );

  /** What the server has now. */
  async function read(say: boolean): Promise<Known> {
    const answer = await fetchLiveVideo(api, shareId);
    return open.current ? took(answer, say) : null;
  }

  useEffect(() => {
    let asked = true;
    void fetchLiveVideo(api, shareId).then((answer) => {
      if (asked) {
        took(answer, true);
      }
    });
    return () => {
      asked = false;
    };
  }, [api, shareId, took]);

  async function send(url: string, adult: boolean) {
    if (!open.current) {
      return;
    }
    sendingRef.current = true;
    setOnItsWay(true);
    setBusy(true);
    setProblem(null);
    // Written before it leaves: the answer may be lost with the video on.
    videoMayBeOn(shareId);
    const answer = await putLiveVideo(api, shareId, url, adult);
    sendingRef.current = false;
    if (!open.current) {
      return;
    }
    setOnItsWay(false);
    if (answer.kind === "ok") {
      setBusy(false);
      onClose();
      return;
    }
    setProblem(videoProblem(answer));
    if (answer.kind === "offline" || answer.kind === "failed") {
      // The server may have taken it: what it has is read, not guessed.
      // Until it is read nobody knows: «Try again» and «Remove video».
      setKnown(null);
      setUnread(true);
      await read(false);
      if (!open.current) {
        return;
      }
    }
    setBusy(false);
  }

  /** «I am 18 or older», asked only of an account that never said it. */
  function askAdult(url: string, adult: boolean) {
    if (!open.current) {
      return;
    }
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
    let state = known;
    if (state === null) {
      setBusy(true);
      state = await read(true);
      if (!open.current) {
        return;
      }
      setBusy(false);
      if (state === null) {
        return;
      }
    }
    const said = state.adult;
    if (videoWarningRead(warning)) {
      askAdult(url, said);
      return;
    }
    Alert.alert(t(ADD_VIDEO), t(VIDEO_WARNING), [
      {
        text: t("Got it"),
        onPress: () => {
          if (!open.current) {
            return;
          }
          readVideoWarning(warning);
          askAdult(url, said);
        },
      },
    ]);
  }

  async function remove() {
    setBusy(true);
    setProblem(null);
    // Held open as for a link: closed, nobody would say that it failed.
    sendingRef.current = true;
    setOnItsWay(true);
    const answer = await removeLiveVideo(api, shareId);
    sendingRef.current = false;
    if (!open.current) {
      return;
    }
    setOnItsWay(false);
    setBusy(false);
    if (answer.kind === "ok") {
      videoIsOff(shareId);
      // Off only when the server said so.
      setUnread(false);
      setKnown((was) => ({ adult: was?.adult ?? false, video: null }));
      if (known === null) {
        // The word about the age was never read: it is read now.
        setKnown(null);
        void read(false);
      }
    } else {
      setProblem(videoProblem(answer));
    }
  }

  async function again() {
    setBusy(true);
    setProblem(null);
    await read(true);
    if (open.current) {
      setBusy(false);
    }
  }

  const on = known?.video ?? null;
  // Also while nobody knows whether one is on: taking off none is harmless.
  /** The reading did not come: nobody knows what the server has. */
  const unknown = known === null && unread;
  const removable = on !== null || unknown;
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
          style={[styles.close, onItsWay && styles.off]}
          onPress={onClose}
          disabled={onItsWay}
          accessibilityRole="button"
          accessibilityState={{ disabled: onItsWay }}
          testID="add-video-close"
        >
          <Text style={styles.buttonText}>{t("Close")}</Text>
        </Tap>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        testID="add-video-content"
      >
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
          keyboardAppearance={keyboardTone}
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
        {unknown && (
          <Tap
            style={[styles.button, styles.primary, busy && styles.off]}
            onPress={() => void again()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
            testID="add-video-again"
          >
            <Text style={[styles.buttonText, styles.primaryText]}>
              {t("Try again")}
            </Text>
          </Tap>
        )}
        <Tap
          // Until it is known what the server has, the first thing to do
          // is to read it: no link is added over a video nobody sees.
          style={[
            styles.button,
            !unknown && styles.primary,
            (busy || unknown) && styles.off,
          ]}
          onPress={() => void add()}
          disabled={busy || unknown}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy || unknown, busy }}
          testID="add-video-confirm"
        >
          <Text style={[styles.buttonText, !unknown && styles.primaryText]}>
            {t(ADD_VIDEO)}
          </Text>
        </Tap>
        {removable && (
          <View style={styles.onRow} testID="add-video-on">
            <Text style={styles.onName}>
              {on === null ? "" : PLATFORM_NAME[on.platform]}
            </Text>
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
      </ScrollView>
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
  content: {
    gap: space.md,
    paddingBottom: space.lg,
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
    // Grows with a large text.
    paddingVertical: space.xs,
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
    // Grows with a large text.
    paddingVertical: space.xs,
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
    // Grows with a large text.
    paddingVertical: space.xs,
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
