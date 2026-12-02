import { type RefObject, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { t } from "../i18n";
import { useMessagesDoor } from "../messages/messagesDoor";
import type { ImageSource } from "../route/pickImage";
import { pickDrawingPhoto, type PickedDrawingPhoto } from "../social/pickDrawingPhoto";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { PostButton } from "./PostButton";
import type { PostRun } from "./postRun";
import { type PictureOutcome, pictureProblem, sharePicture } from "./sharePicture";
import { TrackPhoto } from "./TrackPhoto";
import { TrackSticker } from "./TrackSticker";
import { STICKER_RATIO, TRACK_PHOTO_RATIO } from "./trackPhotoFrame";

/** The name of the account on this phone, as the photo writes it; null
 * without one: no name, no photo (TASK-525, the user's choice). */
export function useOwnName(): string | null {
  const { state } = useMessagesDoor().account;
  return state.status === "signedIn" ? state.session.user.username : null;
}

/** The share of the screen's height the photo takes at most. */
const PHOTO_HEIGHT_SHARE = 0.62;

/** What is shared: the runner's photo with the line on it, or the line
 * alone on a clear ground, to lay on a photo in Instagram (the sticker). */
export type TrackPhotoKind = "photo" | "sticker";

type PickPhoto = (source: ImageSource) => Promise<PickedDrawingPhoto>;
type Share = (view: RefObject<View | null>) => Promise<PictureOutcome>;

type Props = {
  run: PostRun;
  /** Who ran it: written on the photo. */
  username: string;
  onClose: () => void;
  /** For the tests; the phone's picker and share sheet otherwise. */
  pick?: PickPhoto;
  share?: Share;
};

/**
 * «Photo with track» (TASK-525, ADR-0422): the runner chooses a photo or
 * takes one, sees it with the yellow line of the run on it, the owner's
 * «@name», the distance and the time, and shares it with the phone's own
 * sheet (Instagram, WhatsApp, Messages…). The photo stays on the phone: it
 * is shrunk to 1080 px as a post's, drawn here and made a PNG in the cache
 * folder; nothing of it goes to the server.
 */
export function TrackPhotoSheet(props: Props) {
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={props.onClose}
    >
      {/* Its own edges, as SharePost's: it may open inside the Pager. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <TrackPhotoPage {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}

function TrackPhotoPage({
  run,
  username,
  onClose,
  pick = (source) => pickDrawingPhoto(source),
  share = sharePicture,
}: Props) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const width = Math.min(
    window.width - 2 * space.lg,
    (window.height * PHOTO_HEIGHT_SHARE) / TRACK_PHOTO_RATIO,
  );
  // The sticker is shown smaller: it is a layer, not a page.
  const stickerWidth = Math.min(
    width * 0.8,
    (window.height * PHOTO_HEIGHT_SHARE) / STICKER_RATIO,
  );
  const picture = useRef<View>(null);
  const [kind, setKind] = useState<TrackPhotoKind>("photo");
  const [photo, setPhoto] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function choose(source: ImageSource) {
    setProblem(null);
    const picked = await pick(source);
    if (picked.kind === "picked") {
      setReady(false);
      setPhoto(picked.base64);
    } else if (picked.kind === "denied") {
      setProblem(
        t(
          "The camera is off for this app. Allow it in Settings, or choose a picture instead.",
        ),
      );
    } else if (picked.kind === "too_large") {
      setProblem(t("This picture is too large. Choose a smaller one."));
    } else if (picked.kind === "pick_failed") {
      setProblem(t("Could not open the picture. Try again."));
    }
  }

  async function onShare() {
    setProblem(null);
    setSharing(true);
    const outcome = await share(picture);
    setSharing(false);
    setProblem(pictureProblem(outcome));
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable style={styles.close} onPress={onClose} accessibilityRole="button">
          <Text style={styles.link}>{t("Close")}</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          {t("Photo with track")}
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + space.xxl },
        ]}
      >
        <View style={styles.kinds} accessibilityRole="tablist">
          {(["photo", "sticker"] as const).map((one) => {
            const on = kind === one;
            return (
              <Pressable
                key={one}
                style={[styles.kind, on && styles.kindOn]}
                onPress={() => {
                  setProblem(null);
                  setKind(one);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.kindText, on && styles.kindTextOn]}>
                  {one === "photo" ? t("Photo") : t("Sticker")}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {kind === "sticker" ? (
          <>
            {/* A ground under the sticker, not in it: the PNG stays clear. */}
            <View style={[styles.center, styles.stickerGround]}>
              <TrackSticker
                ref={picture}
                run={run}
                username={username}
                width={stickerWidth}
              />
            </View>
            <View style={styles.buttons}>
              <PostButton
                text={sharing ? t("Making the picture…") : t("Share")}
                onPress={() => void onShare()}
                busy={sharing}
                main
              />
            </View>
            <Text style={styles.hint}>
              {t("Tap Copy, then paste it on your photo in an Instagram Story.")}
            </Text>
          </>
        ) : photo === null ? (
          <View style={styles.buttons}>
            <PostButton
              text={t("Choose a photo")}
              onPress={() => void choose("library")}
              main
            />
            <PostButton
              text={t("Take a photo")}
              onPress={() => void choose("camera")}
            />
          </View>
        ) : (
          <>
            <View style={styles.center}>
              <TrackPhoto
                ref={picture}
                source={{ uri: `data:image/jpeg;base64,${photo}` }}
                run={run}
                username={username}
                width={width}
                onLoad={() => setReady(true)}
                onError={() => setProblem(t("Could not open the picture. Try again."))}
              />
            </View>
            <View style={styles.buttons}>
              <PostButton
                text={sharing ? t("Making the picture…") : t("Share")}
                onPress={() => void onShare()}
                busy={sharing || !ready}
                main
              />
              <PostButton
                text={t("Change photo")}
                onPress={() => void choose("library")}
                busy={sharing}
              />
            </View>
            <Text style={styles.hint}>
              {t("Pick Instagram in the list: Story, Feed or Messages.")}
            </Text>
          </>
        )}
        {problem !== null && (
          <Text style={styles.problem} accessibilityRole="alert">
            {problem}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

// As SharePost's page.
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: color.background,
  },
  header: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
  },
  close: {
    position: "absolute",
    left: space.lg,
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  link: {
    color: color.accent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  title: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  center: {
    alignItems: "center",
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
  },
  hint: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  kinds: {
    flexDirection: "row",
    padding: 2,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  kind: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  // The chosen one is raised, as an Apple segmented control.
  kindOn: {
    backgroundColor: color.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.borderStrong,
  },
  kindText: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  kindTextOn: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  stickerGround: {
    paddingVertical: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surfaceRaised,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
});
