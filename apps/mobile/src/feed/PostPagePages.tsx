import { type ReactNode, useState } from "react";
import {
  Image,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { drawingPhotoSource } from "../api/drawings";
import { t } from "../i18n";
import { segmentTrackFace } from "../screens/Segmented";
import { itemsOf } from "../social/composer/postOrder";
import { useFollowsDoor } from "../social/followsDoor";
import { color, font, fontWeight, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { useGlassMode } from "../ui/useGlassMode";
import type { ShownPost } from "./feedPosts";
import { pageAt, PostViewer, type PostViewerPage } from "./PostViewer";
import { drawingHeight } from "./RouteMap";
import { useDoubleTap } from "./useDoubleTap";

/** The side of a dot, as under the photos in «Feed». */
const DOT = 6;

/** Whether the page of `post` has pages to swipe: a post with photos. */
export function hasPostPages(post: ShownPost): boolean {
  return (post.drawing.photos ?? []).length > 0;
}

type Props = {
  post: ShownPost;
  width: number;
  /** The post's title: the name of its map and of its viewer. */
  title: string;
  /** The drawing on its map, as the page draws it; none where the page has
   * no map (a workout at the gym, a swim in a pool): the photos alone. */
  map: ReactNode | null;
  /** Opens the drawing whole on the map; none, the map is not a button. */
  onMap?: () => void;
  /** Two taps on a page: the post's super like. */
  onSuperLike: () => void;
};

/**
 * At the top of the page of a post with photos (TASK-671 part D, the
 * user's «aggiungi lo swipe anche dalla pagina del post», 2026-12-23): the
 * pages «Feed» shows in its card, the photos and the map, in the same
 * order, a whole width each, to swipe sideways there; over them which of
 * how many, under them a dot each. A tap on a page, a photo or the map,
 * opens the post on the whole screen (`PostViewer`) on that page (the
 * user's «anche la mappa apre il visore», 2026-12-23); there a tap on the
 * map opens it on the map, with «Start» and «Export GPX». Two taps are the
 * super like on either.
 *
 * The photos are the ones of the post the page was opened with, read with
 * the member's token as in «Feed»: nothing is asked again, and nobody sees
 * here a photo the list did not give them. It bounces at its ends, as by
 * default, and scrolls sideways only: the page still scrolls up and down.
 */
export function PostPagePages({ post, width, title, map, onMap, onSuperLike }: Props) {
  const mode = useGlassMode();
  const { apiUrl, account } = useFollowsDoor();
  const { state } = account;
  // Which page is shown, and the furthest reached: the photos up to the
  // one after it are loaded, and stay.
  const [page, setPage] = useState(0);
  const [reached, setReached] = useState(0);
  // The page of the viewer on the whole screen; null when it is closed.
  const [viewing, setViewing] = useState<number | null>(null);
  const tap = useDoubleTap(onSuperLike);

  const photos =
    apiUrl !== null && state.status === "signedIn"
      ? (post.drawing.photos ?? []).map((photo) => ({
          n: photo.n,
          source: drawingPhotoSource(apiUrl, state.session.token, photo),
        }))
      : [];
  if (photos.length === 0) {
    // Nobody to read them for: the map alone, as before.
    return map === null ? null : (
      <ActivityPage {...{ map, onMap, title, tap, width }} />
    );
  }
  const pages = itemsOf(
    post.drawing.order,
    photos.map((photo) => photo.n),
  ).filter((item) => item.kind !== "drawing" || map !== null);
  const height = drawingHeight(width);

  function onPaged({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = pageAt(nativeEvent.contentOffset.x, width, pages.length);
    setPage(next);
    setReached((before) => Math.max(before, next));
  }

  const viewerPages: PostViewerPage[] =
    viewing === null
      ? []
      : pages.flatMap((item): PostViewerPage[] => {
          if (item.kind === "drawing") {
            return [
              {
                kind: "activity",
                node: (
                  <ViewerMap
                    map={map}
                    title={title}
                    onSuperLike={onSuperLike}
                    // The way to the route, «Start» and «Export GPX»: the
                    // viewer goes first, as the page does (TASK-410).
                    onMap={
                      onMap === undefined
                        ? undefined
                        : () => {
                            setViewing(null);
                            onMap();
                          }
                    }
                  />
                ),
              },
            ];
          }
          const one = photos.find((photo) => photo.n === item.n);
          return one === undefined
            ? []
            : [{ kind: "photo", n: one.n, source: one.source }];
        });

  return (
    <>
      <View>
        <ScrollView
          style={{ width, height }}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onPaged}
          testID="post-pages"
        >
          {pages.map((item, i) => {
            if (item.kind === "drawing") {
              return (
                <ActivityPage
                  key="drawing"
                  {...{ map, title, tap, width }}
                  onMap={() => setViewing(i)}
                  opensViewer
                />
              );
            }
            const photo = photos.find((one) => one.n === item.n);
            // Loaded once the page before it was shown, never further on
            // (the phone's data is the runner's).
            if (photo === undefined || i > reached + 1) {
              return (
                <View
                  key={item.n}
                  style={[styles.photo, { width, height }]}
                  testID="post-pages-photo-later"
                />
              );
            }
            return (
              <Pressable
                key={item.n}
                style={{ width, height }}
                onPress={() => tap(() => setViewing(i))}
                accessibilityRole="button"
                accessibilityLabel={t("Photo {n}", { n: item.n })}
                testID="post-pages-photo-tap"
              >
                <Image
                  testID="post-pages-photo"
                  style={[StyleSheet.absoluteFill, styles.photo]}
                  source={photo.source}
                  resizeMode="cover"
                  accessible={false}
                />
              </Pressable>
            );
          })}
        </ScrollView>
        {/* Which page of how many, as on the card in «Feed». */}
        <View
          style={[styles.counter, segmentTrackFace(mode)]}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="post-pages-counter"
        >
          <Text style={styles.counterText}>{`${page + 1}/${pages.length}`}</Text>
        </View>
      </View>
      <View style={styles.dots} testID="post-pages-dots">
        {pages.map((item, i) => (
          <View
            key={item.kind === "drawing" ? "drawing" : item.n}
            testID={i === page ? "post-pages-dot-on" : "post-pages-dot"}
            style={[styles.dot, i === page && styles.dotOn]}
          />
        ))}
      </View>
      {viewing !== null && viewerPages.length > 0 && (
        <PostViewer
          pages={viewerPages}
          start={viewing}
          drawingId={post.drawing.id}
          title={title}
          onClose={() => setViewing(null)}
          onSuperLike={onSuperLike}
        />
      )}
    </>
  );
}

type ActivityProps = {
  map: ReactNode;
  onMap?: () => void;
  title: string;
  tap: (alone: () => void) => void;
  width?: number;
  /** Among the pages a tap opens the post on the whole screen, not the
   * route: no hint says otherwise. */
  opensViewer?: boolean;
};

/** The map as a page of the viewer: a tap opens it on the map, with
 * «Start» and «Export GPX»; two are the super like. */
function ViewerMap({
  map,
  onMap,
  title,
  onSuperLike,
}: Pick<ActivityProps, "map" | "onMap" | "title"> & { onSuperLike: () => void }) {
  const tap = useDoubleTap(onSuperLike);
  return <ActivityPage {...{ map, onMap, title, tap }} />;
}

/** The map among the pages, as the page of a post draws it alone: a tap
 * opens it on the map, two are the super like. */
function ActivityPage({
  map,
  onMap,
  title,
  tap,
  width,
  opensViewer = false,
}: ActivityProps) {
  if (onMap === undefined) {
    // Not a button: nothing opens. Two taps are still the super like.
    return (
      <Pressable
        style={{ width }}
        onPress={() => tap(() => {})}
        accessible={false}
        testID="post-map-taps"
      >
        {map}
      </Pressable>
    );
  }
  return (
    <Tap
      style={{ width }}
      onPress={() => tap(onMap)}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={opensViewer ? undefined : t("Opens the route on the map")}
      testID="post-map"
    >
      {map}
    </Tap>
  );
}

const styles = StyleSheet.create({
  photo: {
    backgroundColor: color.surfaceRaised,
  },
  // A capsule of glass laid on the page, as in «Feed»: `segmentTrackFace`.
  counter: {
    position: "absolute",
    top: space.md,
    left: space.md,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  counterText: {
    ...font.small,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: space.xs,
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
});
