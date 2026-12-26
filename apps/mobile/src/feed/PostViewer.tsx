import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StatusBar,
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
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { NativeGlass } from "../ui/NativeGlass";
import { useOpenOver } from "../ui/openOver";
import { useGlassMode } from "../ui/useGlassMode";
import { cachedPhotoName, type Download, type PhotoSource } from "./PhotoViewer";
import { useDoubleTap } from "./useDoubleTap";

/** How far a finger may zoom into a photo (iOS), as in `PhotoViewer`. */
const MAX_ZOOM = 4;

/** The side of a dot, as under the photos in «Feed». */
const DOT = 6;

/**
 * A page of a post on the whole screen: one of its photos, or its activity
 * (what «Feed» shows on the drawing's page), drawn by who opens the viewer.
 * A list of things to show: a video can come as one more kind.
 */
export type PostViewerPage =
  | { kind: "photo"; n: number; source: PhotoSource }
  | { kind: "activity"; node: ReactNode };

const downloadFile: Download = async (url, fileUri, headers) => {
  await File.downloadFileAsync(url, new File(fileUri), { headers, idempotent: true });
};

async function shareFile(uri: string): Promise<void> {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: "image/jpeg",
      UTI: "public.jpeg",
      dialogTitle: t("Save"),
    });
  }
}

/** The page shown once a swipe has ended, among `count` pages `width` wide. */
export function pageAt(x: number, width: number, count: number): number {
  if (width <= 0 || count <= 0) {
    return 0;
  }
  return Math.min(count - 1, Math.max(0, Math.round(x / width)));
}

type Props = {
  /** The pages in the post's order, as «Feed» shows them. */
  pages: readonly PostViewerPage[];
  /** The page it opens on: the one that was tapped. */
  start: number;
  /** Which post: the name of its photos' files in the cache. */
  drawingId: string;
  /** The post's title, over the pages; none without. */
  title?: string;
  onClose: () => void;
  /** Two taps on a photo; without it two taps do nothing. */
  onSuperLike?: () => void;
  /** The tests' own. */
  download?: Download;
  share?: (uri: string) => Promise<void>;
};

/**
 * A post on the whole screen (TASK-671): its pages in a row, the photos and
 * the activity, a swipe to the right or to the left between them, opened on
 * the page that was tapped. A photo is whole, not cut, to zoom into with two
 * fingers on iOS; two taps on it are the post's super like. Over the pages,
 * on capsules of glass: which page of how many, the title, «Close» and, on
 * a photo, «Save», which downloads it into the cache and opens the phone's
 * sheet as `PhotoViewer` does. Android's back closes it.
 */
export function PostViewer(props: Props) {
  useOpenOver();
  return (
    <Modal
      visible
      animationType="fade"
      onRequestClose={props.onClose}
      supportedOrientations={["portrait", "landscape"]}
    >
      {/* Its own edges, as the page of a post has them: inside a Modal the
          app's are none, and the capsules sat under the clock. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <Pages {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}

function Pages({
  pages,
  start,
  drawingId,
  title,
  onClose,
  onSuperLike,
  download = downloadFile,
  share = shareFile,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const mode = useGlassMode();
  const first = pageAt(start, 1, pages.length);
  const [page, setPage] = useState(first);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const pager = useRef<ScrollView>(null);
  const tap = useDoubleTap(onSuperLike);

  // A turned phone has pages of another width: the one shown stays shown.
  const shown = useRef(page);
  useEffect(() => {
    shown.current = page;
  }, [page]);
  const laidAt = useRef(width);
  useEffect(() => {
    if (laidAt.current !== width) {
      laidAt.current = width;
      pager.current?.scrollTo({ x: shown.current * width, y: 0, animated: false });
    }
  }, [width]);

  function onPaged(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, layoutMeasurement } = event.nativeEvent;
    const next = pageAt(
      contentOffset.x,
      layoutMeasurement?.width ?? width,
      pages.length,
    );
    if (next !== page) {
      setPage(next);
      setProblem(null);
    }
  }

  const current = pages[page];
  const photo = current !== undefined && current.kind === "photo" ? current : null;

  function saveIt() {
    if (photo === null) {
      return;
    }
    setSaving(true);
    setProblem(null);
    const uri = `${Paths.cache.uri}${cachedPhotoName(drawingId, photo.n)}`;
    void (async () => {
      try {
        await download(photo.source.uri, uri, photo.source.headers);
      } catch {
        setSaving(false);
        setProblem(t("No connection. Try again when you are online."));
        return;
      }
      try {
        await share(uri);
      } catch {
        // The sheet closed or could not open: nothing to say.
      }
      setSaving(false);
    })();
  }

  return (
    <>
      {/* A photo lies on the dark: the clock is light over it, whatever the
          app's tone. Off a photo, and once closed, the app's own is back. */}
      {photo !== null && <StatusBar barStyle="light-content" animated />}
      <View style={styles.screen} testID="post-viewer">
        <ScrollView
          ref={pager}
          style={styles.pager}
          horizontal
          pagingEnabled
          contentOffset={{ x: first * width, y: 0 }}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onPaged}
          testID="post-viewer-pages"
        >
          {pages.map((item, i) => {
            if (item.kind === "activity") {
              return (
                <View
                  key="activity"
                  style={[
                    styles.activity,
                    { width, paddingTop: insets.top, paddingBottom: insets.bottom },
                  ]}
                  testID="post-viewer-activity"
                >
                  {item.node}
                </View>
              );
            }
            // Loaded beside the page shown, never further on: the phone's
            // data is the runner's.
            if (Math.abs(i - page) > 1) {
              return (
                <View
                  key={item.n}
                  style={[styles.fill, { width }]}
                  testID="post-viewer-photo-later"
                />
              );
            }
            return (
              <ScrollView
                key={item.n}
                style={{ width }}
                contentContainerStyle={styles.mediaContent}
                maximumZoomScale={MAX_ZOOM}
                minimumZoomScale={1}
                centerContent
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
              >
                {/* Not a button: one tap does nothing, two are the super
                    like; a screen reader finds the photo by its name. */}
                <Pressable
                  style={styles.fill}
                  onPress={() => tap(() => {})}
                  accessible={false}
                  testID="post-viewer-photo-taps"
                >
                  <Image
                    testID="post-viewer-photo"
                    style={styles.fill}
                    resizeMode="contain"
                    source={item.source}
                    accessibilityLabel={t("Photo {n}", { n: item.n })}
                  />
                </Pressable>
              </ScrollView>
            );
          })}
        </ScrollView>

        <View
          style={[styles.top, { top: insets.top + space.sm }]}
          pointerEvents="box-none"
          testID="post-viewer-top"
        >
          <NativeGlass
            mode={mode}
            style={styles.counter}
            accessible
            accessibilityLiveRegion="polite"
            testID="post-viewer-counter"
          >
            <Text style={styles.label}>{`${page + 1}/${pages.length}`}</Text>
          </NativeGlass>
          {title !== undefined && title !== "" ? (
            <NativeGlass mode={mode} style={styles.title} testID="post-viewer-title">
              <Text style={styles.label} numberOfLines={1} accessibilityRole="header">
                {title}
              </Text>
            </NativeGlass>
          ) : (
            <View style={styles.gap} pointerEvents="none" />
          )}
          <Pressable
            style={({ pressed }) => pressed && styles.pressed}
            onPress={onClose}
            accessibilityRole="button"
            testID="post-viewer-close"
          >
            <NativeGlass mode={mode} style={styles.button}>
              <Text style={styles.label}>{t("Close")}</Text>
            </NativeGlass>
          </Pressable>
        </View>

        <View
          style={[styles.bottom, { bottom: insets.bottom + space.lg }]}
          pointerEvents="box-none"
          testID="post-viewer-bottom"
        >
          {problem !== null && (
            <NativeGlass mode={mode} corner={radius.lg} style={styles.problem}>
              <Text style={styles.problemText} accessibilityRole="alert">
                {problem}
              </Text>
            </NativeGlass>
          )}
          {photo !== null && (
            <Pressable
              style={({ pressed }) => (pressed || saving) && styles.pressed}
              onPress={saveIt}
              disabled={saving}
              accessibilityRole="button"
              accessibilityState={{ disabled: saving }}
              testID="post-viewer-save"
            >
              <NativeGlass mode={mode} style={styles.button}>
                <Text style={styles.label}>{t("Save")}</Text>
              </NativeGlass>
            </Pressable>
          )}
          {pages.length > 1 && (
            <NativeGlass
              mode={mode}
              style={styles.dots}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              testID="post-viewer-dots"
            >
              {pages.map((item, i) => (
                <View
                  key={item.kind === "activity" ? "activity" : item.n}
                  testID={i === page ? "post-viewer-dot-on" : "post-viewer-dot"}
                  style={[styles.dot, i === page && styles.dotOn]}
                />
              ))}
            </NativeGlass>
          )}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // Dark whatever the tone: a photo reads best on it.
  screen: {
    flex: 1,
    backgroundColor: color.scrim,
  },
  pager: {
    flex: 1,
  },
  mediaContent: {
    flexGrow: 1,
  },
  fill: {
    flex: 1,
    alignSelf: "stretch",
    backgroundColor: color.scrim,
  },
  // The activity as «Feed» draws it, on the tone's own background.
  activity: {
    justifyContent: "center",
    backgroundColor: color.background,
  },
  top: {
    position: "absolute",
    left: space.md,
    right: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  bottom: {
    position: "absolute",
    left: space.md,
    right: space.md,
    alignItems: "center",
    gap: space.md,
  },
  counter: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  title: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: space.md,
  },
  gap: {
    flex: 1,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    minWidth: MIN_TAP_SIZE * 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
  },
  // On the glass the full text colour: the secondary does not keep 4.5:1.
  label: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  problem: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  problemText: {
    color: color.text,
    fontSize: fontSize.body,
    textAlign: "center",
  },
  dots: {
    flexDirection: "row",
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: color.borderStrong,
  },
  dotOn: {
    backgroundColor: color.text,
  },
  pressed: {
    opacity: 0.6,
  },
});
