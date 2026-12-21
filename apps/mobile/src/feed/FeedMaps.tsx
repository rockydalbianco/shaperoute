import type { LatLon } from "@shaperoute/shared-types";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";

import { subscribeLanguage } from "../i18n/language";
import { useLanguage } from "../i18n/useLanguage";
import { withMapLibre } from "../map/mapPage";
import { color } from "../theme/tokens";
import {
  buildFeedMapPage,
  feedMapScript,
  lineCamera,
  parseFeedMapMessage,
  type Shoot,
} from "./feedMapPage";
import {
  forgetMapPictures,
  keepMapPicture,
  mapPictureOf,
  onMapPicturesForgotten,
  touchMapPicture,
} from "./mapPictureFiles";

/** A picture that has not come by now is given up on: the next one is asked. */
export const SHOT_TIMEOUT_MS = 20_000;
/** The page stays this long after its last picture (TASK-502): a page made
 * again takes 2–4 s to be ready in the simulator, before any picture. */
export const KEEP_PAGE_MS = 30_000;

type Want = Omit<Shoot, "type">;

// The pictures still to take, in the order they were asked for. The pictures
// taken are files on the phone (`mapPictureFiles`, TASK-502): a picture is
// not taken twice, not even after the app opens again.
let queue: readonly Want[] = [];
// How many on screen want each picture: one that leaves the screen before
// its picture is taken is not waited for (TASK-502).
const wanted = new Map<string, number>();
const listeners = new Set<() => void>();
// The shooters on screen, in the order they came. The first takes the
// pictures and the others wait: one map page at a time, wherever it is
// (TASK-332). The tab shell has one, laid out whatever page is on screen
// (TASK-480); a profile over the big map, where the shell is taken down, has
// its own. The first must be laid out: a map page under `display: none`
// never says it is ready, and every picture waits for as long as it is there.
let shooters: readonly object[] = [];

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function tell() {
  listeners.forEach((listener) => listener());
}

// Every picture let go with an account's data: the drawings show none.
onMapPicturesForgotten(tell);

function want(shot: Want) {
  wanted.set(shot.key, (wanted.get(shot.key) ?? 0) + 1);
  touchMapPicture(shot.key);
  if (mapPictureOf(shot.key) !== null || queue.some((each) => each.key === shot.key)) {
    return;
  }
  queue = [...queue, shot];
  tell();
}

/** Nothing on screen wants the picture of `key` any more: it is not taken. */
function unwant(key: string) {
  const left = (wanted.get(key) ?? 1) - 1;
  if (left > 0) {
    wanted.set(key, left);
    return;
  }
  wanted.delete(key);
  if (queue.some((each) => each.key === key)) {
    queue = queue.filter((each) => each.key !== key);
    tell();
  }
}

/** The picture came (or, with null, did not): on to the next one. */
function settle(key: string, image: string | null) {
  if (image !== null) {
    keepMapPicture(key, image);
  }
  queue = queue.filter((each) => each.key !== key);
  tell();
}

/** The page cannot take pictures: nobody waits for one. A drawing that comes
 * back on screen asks again. */
function giveUp() {
  queue = [];
  tell();
}

/** For tests: no picture taken, none to take. */
export function forgetFeedMaps() {
  queue = [];
  wanted.clear();
  forgetMapPictures();
}

/** Whether this shooter is the one that takes the pictures now. */
function useTurn(): boolean {
  const [me] = useState(() => ({}));
  useEffect(() => {
    shooters = [...shooters, me];
    tell();
    return () => {
      shooters = shooters.filter((each) => each !== me);
      tell();
    };
  }, [me]);
  return useSyncExternalStore(subscribe, () => shooters[0] === me);
}

/**
 * The map to lay under `line` drawn by `thumbSegments` in a box `width` ×
 * `height` with `pad`: a picture, or null until `FeedMapShooter` has taken
 * it. Without a map the drawing is as it was, a line on the dark. With a
 * `bearing` the map is turned (TASK-232): it lies under
 * `turnedLine(line, bearing)`, and is another picture than the one north up.
 * In another language than English the places are named in it (TASK-210):
 * another picture too.
 */
export function useFeedMap(
  id: string,
  line: LatLon[],
  width: number,
  height: number,
  pad: number,
  bearing: number = 0,
): string | null {
  const turned = bearing === 0 ? "" : `@${bearing}`;
  const language = useLanguage();
  const named = language === "en" ? "" : `/${language}`;
  const key = `${id}:${width}x${height}${turned}${named}`;
  const camera = useMemo(
    () => lineCamera(line, width, height, pad, bearing),
    [line, width, height, pad, bearing],
  );
  useEffect(() => {
    if (camera === null) {
      return;
    }
    want({ key, ...camera, width, height });
    return () => unwant(key);
  }, [key, camera, width, height]);
  return useSyncExternalStore(subscribe, () => mapPictureOf(key));
}

type Props = {
  /** How large the page is: as a drawing of the list above it. */
  width: number;
  height: number;
};

/**
 * Takes the pictures `useFeedMap` asks for (TASK-162, ADR-0131), one at a
 * time, with a map page that nobody sees: it goes under something opaque,
 * and is there while a picture is waited for and `KEEP_PAGE_MS` after the
 * last (TASK-502). With another shooter on screen since before, that one
 * takes them and this one waits (TASK-332).
 */
export function FeedMapShooter({ width, height }: Props) {
  // A new language: the pictures still to take are asked again in it.
  useEffect(() => subscribeLanguage(giveUp), []);
  const mine = useTurn();
  const next = useSyncExternalStore(subscribe, () => queue[0] ?? null);
  // The page has taken a picture, and stays a while for the next ones.
  const [kept, setKept] = useState(false);
  const working = next !== null;
  if (working && !kept) {
    setKept(true);
  }
  useEffect(() => {
    if (working || !kept) {
      return;
    }
    const timer = setTimeout(() => setKept(false), KEEP_PAGE_MS);
    return () => clearTimeout(timer);
  }, [working, kept]);
  if (!mine || (!working && !kept)) {
    return null;
  }
  return (
    <Page next={next} width={width} height={height} broken={() => setKept(false)} />
  );
}

type PageProps = Props & {
  /** The picture to take now; null while the page only waits. */
  next: Want | null;
  /** The page cannot take pictures: it goes at once. */
  broken: () => void;
};

function Page({ next, width, height, broken }: PageProps) {
  const webView = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const language = useLanguage();
  const page = useMemo(() => withMapLibre(buildFeedMapPage(language)), [language]);

  useEffect(() => {
    if (!ready || next === null) {
      return;
    }
    webView.current?.injectJavaScript(feedMapScript({ type: "shoot", ...next }));
    const timer = setTimeout(() => settle(next.key, null), SHOT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready, next]);

  return (
    <View
      style={[styles.page, { width, height }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <WebView
        ref={webView}
        testID="feed-map-page"
        style={styles.web}
        source={{ html: page }}
        originWhitelist={["*"]}
        scrollEnabled={false}
        onLoadStart={() => setReady(false)}
        onMessage={(event) => {
          const message = parseFeedMapMessage(event.nativeEvent.data);
          if (message?.type === "ready") {
            setReady(true);
          } else if (message?.type === "shot") {
            settle(message.key, message.image);
          } else if (message?.type === "miss") {
            settle(message.key, null);
          } else if (message?.type === "error") {
            giveUp();
            broken();
          }
        }}
        onError={() => {
          giveUp();
          broken();
        }}
        // iOS may stop the page to free memory: loaded again, it is asked again.
        onContentProcessDidTerminate={() => webView.current?.reload()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  web: {
    flex: 1,
    backgroundColor: color.map.background,
  },
});
