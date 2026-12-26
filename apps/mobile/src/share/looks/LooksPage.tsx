import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  PixelRatio,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { t } from "../../i18n";
import { useLanguage } from "../../i18n/useLanguage";
import { useMessagesDoor } from "../../messages/messagesDoor";
import type { ImageSource } from "../../route/pickImage";
import { phonePhotoUri } from "../../social/drawingPhotos";
import { pickDrawingPhoto } from "../../social/pickDrawingPhoto";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { FormatTabs } from "../editor/FormatTabs";
import { PostButton } from "../PostButton";
import type { PostRun } from "../postRun";
import { pictureProblem, sharePicture } from "../sharePicture";
import { lookMapShot, lookPalette } from "./lookMap";
import { LookMapShooter } from "./LookMapShooter";
import { LOOK_RATIO, type LookFormat, SHARE_LOOKS, type ShareLook } from "./lookModel";
import { lookName } from "./lookNames";
import { LookPicture } from "./LookPicture";

const CLOSE_ICON = require("../../../assets/ui/icons/x.png");

/** What Instagram takes, in pixels: the picture is laid out at this width
 * whatever size the page shows it at, as a workout's card is (TASK-669). */
export const LOOK_PIXELS = 1080;

/** The share of the screen's height the picture takes: the looks fit under. */
const PICTURE_HEIGHT_SHARE = 0.56;
/** And with «Change photo» between the two. */
const PHOTO_HEIGHT_SHARE = 0.49;

/** A look in the row, in points. */
const THUMB_WIDTH = 60;
/** It is laid out this wide and shown small: its words, laid out at their
 * tiny size, were cut with dots. */
const THUMB_LAID = 240;
const THUMB_SCALE = THUMB_WIDTH / THUMB_LAID;

/** How far the words around the picture grow with the phone's text size:
 * four names and two formats share a row. */
const WORDS_GROW = 1.3;

const FORMATS: readonly LookFormat[] = ["story", "post"];

type Props = {
  run: PostRun;
  onClose: () => void;
  /** «Edit»: the editor with its tools, the video and the sticker. */
  onEdit: () => void;
  /** For the photos of TASK-698 alone. */
  start?: { look: ShareLook; format: LookFormat; photo: string | null };
};

/**
 * «Share» on an activity with a line (TASK-699 part A2, ADR-0508): the
 * picture is ready when the page opens, on the night map; the runner picks
 * another look or format and taps «Share». The editor of before is under
 * «Edit». The photo stays on the phone, in this page; nothing of a look goes
 * to the server.
 */
export function LooksPage({ run, onClose, onEdit, start }: Props) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const language = useLanguage();
  const { state } = useMessagesDoor().account;
  const username = state.status === "signedIn" ? state.session.user.username : null;
  const [look, setLook] = useState<ShareLook>(start?.look ?? "night");
  const [format, setFormat] = useState<LookFormat>(start?.format ?? "story");
  // The maps taken, by their key; null, one that did not come.
  const [maps, setMaps] = useState<Readonly<Record<string, string | null>>>({});
  const [photo, setPhoto] = useState<string | null>(start?.photo ?? null);
  // The photo the picture last drew: «Share» waits for the one on the page.
  const [drawn, setDrawn] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const picture = useRef<View>(null);
  // A choice of a photo begun earlier never replaces a later one's.
  const choices = useRef(0);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const changes = look === "photo" && photo !== null;
  const own = LOOK_PIXELS / PixelRatio.get();
  const ownHeight = Math.round(own * LOOK_RATIO[format]);
  const scale = Math.min(
    (window.width - 2 * space.lg) / own,
    (window.height * (changes ? PHOTO_HEIGHT_SHARE : PICTURE_HEIGHT_SHARE)) / ownHeight,
  );
  const palette = lookPalette(look);
  const shot = useMemo(
    () => lookMapShot(run, look, format, own, language),
    [run, look, format, own, language],
  );
  const map = shot === null ? null : maps[shot.key];
  const mapWanted = shot !== null && map === undefined;
  const source = useMemo(
    () => (photo === null ? null : { uri: phonePhotoUri(photo) }),
    [photo],
  );

  function chooseLook(next: ShareLook) {
    setProblem(null);
    if (next !== look) {
      setLook(next);
      setDrawn(null);
    }
    // A map that did not come is asked again when its look is tapped.
    setMaps((now) =>
      Object.fromEntries(Object.entries(now).filter(([, image]) => image !== null)),
    );
  }

  function chooseFormat(next: string) {
    if (next === "story" || next === "post") {
      setProblem(null);
      setFormat(next);
    }
  }

  async function choosePhoto(from: ImageSource) {
    setProblem(null);
    choices.current += 1;
    const mine = choices.current;
    const picked = await pickDrawingPhoto(from);
    if (!live.current || mine !== choices.current) {
      return;
    }
    switch (picked.kind) {
      case "picked":
        setPhoto(picked.base64);
        break;
      case "denied":
        setProblem(
          t(
            "The camera is off for this app. Allow it in Settings, or choose a picture instead.",
          ),
        );
        break;
      case "too_large":
        setProblem(t("This picture is too large. Choose a smaller one."));
        break;
      case "pick_failed":
        setProblem(t("Could not open the picture. Try again."));
        break;
    }
  }

  async function share() {
    setProblem(null);
    setSharing(true);
    const outcome = await sharePicture(picture);
    if (live.current) {
      setSharing(false);
      setProblem(pictureProblem(outcome));
    }
  }

  const noPhoto = look === "photo" && source === null;
  const busy =
    sharing || mapWanted || (look === "photo" && (photo === null || drawn !== photo));
  const box = { width: own * scale, height: ownHeight * scale };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {mapWanted && palette !== null && (
        <>
          <LookMapShooter
            shot={shot}
            palette={palette}
            onPicture={(key, image) => setMaps((now) => ({ ...now, [key]: image }))}
          />
          {/* Over the map page, which must be laid out and not be seen. */}
          <View style={styles.cover} />
        </>
      )}
      <View style={styles.header}>
        <Pressable
          style={styles.close}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("Close")}
          testID="share-close"
        >
          <Image
            source={CLOSE_ICON}
            style={styles.closeIcon}
            accessibilityIgnoresInvertColors
          />
        </Pressable>
        <View style={styles.formats}>
          <FormatTabs formats={FORMATS} format={format} onChange={chooseFormat} />
        </View>
        <Pressable
          style={styles.edit}
          onPress={onEdit}
          disabled={sharing}
          accessibilityRole="button"
          testID="looks-edit"
        >
          <Text style={styles.editText} maxFontSizeMultiplier={WORDS_GROW}>
            {t("Edit")}
          </Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.frame, box]} testID="look-frame">
          {noPhoto ? (
            <View style={styles.noPhoto} testID="look-no-photo">
              <PhotoButtons onChoose={(from) => void choosePhoto(from)} />
            </View>
          ) : (
            // At Instagram's own pixels, shown as large as there is room for:
            // the picture taken of it does not see the scale.
            <View
              style={[
                styles.scaled,
                { width: own, height: ownHeight },
                { transform: fromCorner(own, ownHeight, scale) },
              ]}
            >
              <LookPicture
                ref={picture}
                run={run}
                look={look}
                format={format}
                width={own}
                username={username}
                map={map ?? null}
                photo={source}
                onPhotoLoad={() => setDrawn(photo)}
                onPhotoError={() => {
                  setPhoto(null);
                  setProblem(t("Could not open the picture. Try again."));
                }}
              />
            </View>
          )}
          {/* Over the picture, not in it: «Night map» on the dark page, and
              «Print» on the light one, had no edge to see. */}
          <View style={styles.rim} pointerEvents="none" />
          {mapWanted && (
            <View style={styles.waiting} pointerEvents="none">
              <ActivityIndicator color={color.text} testID="look-waiting" />
            </View>
          )}
        </View>
        {problem !== null && (
          <Text style={styles.problem} accessibilityRole="alert">
            {problem}
          </Text>
        )}
        {changes && (
          <PostButtonRow>
            <PostButton
              text={t("Change photo")}
              onPress={() => void choosePhoto("library")}
              busy={sharing}
            />
          </PostButtonRow>
        )}
        <View style={styles.looks}>
          {SHARE_LOOKS.map((each) => (
            <LookThumb
              key={each}
              run={run}
              look={each}
              on={each === look}
              photo={source}
              disabled={sharing}
              onPress={() => chooseLook(each)}
            />
          ))}
        </View>
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + space.md }]}>
        <PostButton
          text={sharing ? t("Making the picture…") : t("Share")}
          onPress={() => void share()}
          busy={busy}
          main
        />
      </View>
    </View>
  );
}

/** A View is scaled about its middle: this keeps its corner in place. */
function fromCorner(width: number, height: number, scale: number) {
  return [
    { translateX: (width * (scale - 1)) / 2 },
    { translateY: (height * (scale - 1)) / 2 },
    { scale },
  ];
}

function PostButtonRow({ children }: { children: ReactNode }) {
  return <View style={styles.buttonRow}>{children}</View>;
}

function PhotoButtons({ onChoose }: { onChoose: (from: ImageSource) => void }) {
  return (
    <>
      <PostButtonRow>
        <PostButton text={t("Choose a photo")} onPress={() => onChoose("library")} />
      </PostButtonRow>
      <PostButtonRow>
        <PostButton text={t("Take a photo")} onPress={() => onChoose("camera")} />
      </PostButtonRow>
    </>
  );
}

/** A look in the row: small, on its plain ground, with its name. */
function LookThumb({
  run,
  look,
  on,
  photo,
  disabled,
  onPress,
}: {
  run: PostRun;
  look: ShareLook;
  on: boolean;
  photo: { uri: string } | null;
  disabled: boolean;
  onPress: () => void;
}) {
  const name = lookName(look);
  return (
    <Pressable
      style={styles.thumb}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected: on, disabled }}
      testID={`look-choice-${look}`}
    >
      <View
        style={[styles.thumbRing, on && styles.thumbRingOn]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.thumbPicture}>
          <View style={styles.thumbLaid}>
            <LookPicture
              run={run}
              look={look}
              format="post"
              width={THUMB_LAID}
              photo={look === "photo" ? photo : null}
            />
          </View>
          <View style={[styles.rim, styles.thumbRim]} pointerEvents="none" />
        </View>
      </View>
      <Text
        style={[styles.thumbName, on && styles.thumbNameOn]}
        numberOfLines={2}
        maxFontSizeMultiplier={WORDS_GROW}
      >
        {name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: color.background,
  },
  cover: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: color.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  close: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: MIN_TAP_SIZE / 2,
    backgroundColor: color.surface,
  },
  closeIcon: {
    width: 22,
    height: 22,
    tintColor: color.text,
  },
  formats: {
    flex: 1,
  },
  edit: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
  },
  editText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  content: {
    alignItems: "center",
    gap: space.md,
    paddingTop: space.sm,
    paddingBottom: space.lg,
  },
  frame: {
    overflow: "hidden",
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  scaled: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  noPhoto: {
    flex: 1,
    justifyContent: "center",
    gap: space.sm,
    padding: space.lg,
  },
  waiting: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  problem: {
    paddingHorizontal: space.lg,
    color: color.error,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  buttonRow: {
    flexDirection: "row",
    paddingHorizontal: space.lg,
  },
  looks: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: space.xs,
    paddingHorizontal: space.sm,
  },
  thumb: {
    alignItems: "center",
    gap: space.xs,
    width: THUMB_WIDTH + 3 * space.sm,
  },
  thumbRing: {
    padding: 2,
    borderWidth: 2,
    borderColor: "transparent",
    borderRadius: radius.md,
  },
  thumbRingOn: {
    borderColor: color.text,
  },
  thumbLaid: {
    position: "absolute",
    left: 0,
    top: 0,
    transform: fromCorner(THUMB_LAID, THUMB_LAID * LOOK_RATIO.post, THUMB_SCALE),
  },
  rim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 1,
    borderColor: color.hairline,
    borderRadius: radius.md,
  },
  thumbRim: {
    borderRadius: radius.sm,
  },
  thumbPicture: {
    width: THUMB_WIDTH,
    height: THUMB_WIDTH * LOOK_RATIO.post,
    overflow: "hidden",
    borderRadius: radius.sm,
  },
  thumbName: {
    color: color.textMuted,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  thumbNameOn: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  bottom: {
    flexDirection: "row",
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.hairline,
  },
});
