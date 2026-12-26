import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";

import { parseFeedMapMessage } from "../../feed/feedMapPage";
import { useLanguage } from "../../i18n/useLanguage";
import { withMapLibre } from "../../map/mapPage";
import type { Palette } from "../../theme/tokens";
import { lookMapPage, lookMapScript, type LookMapShot } from "./lookMap";

/** A map that has not come by now is given up on, as the video's
 * (`MAP_WAIT_MS`): the look is shared on its plain ground. */
export const LOOK_MAP_WAIT_MS = 15_000;

type Props = {
  shot: LookMapShot;
  palette: Palette;
  /** Once for each `shot`: its picture, as a `data:` address an `Image`
   * shows, or null when the map did not come. */
  onPicture: (key: string, image: string | null) => void;
};

/**
 * Takes the picture of a look's map with a page nobody sees. It must be laid
 * out, under something opaque: a page off the screen or see-through may get
 * nothing drawn on a phone (TASK-351). Mounted while a picture is wanted.
 */
export function LookMapShooter({ shot, palette, onPicture }: Props) {
  const webView = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const language = useLanguage();
  const page = useMemo(
    () => withMapLibre(lookMapPage(palette, language)),
    [palette, language],
  );
  const callback = useRef(onPicture);
  useEffect(() => {
    callback.current = onPicture;
  });
  // The key answered last: the page and the timer may both speak of one.
  const answered = useRef<string | null>(null);

  function answer(key: string, image: string | null) {
    if (key === shot.key && answered.current !== key) {
      answered.current = key;
      callback.current(key, image);
    }
  }

  // The wait counts from the asking, a page that never gets ready included.
  useEffect(() => {
    answered.current = null;
    const timer = setTimeout(() => {
      if (answered.current === null) {
        answered.current = shot.key;
        callback.current(shot.key, null);
      }
    }, LOOK_MAP_WAIT_MS);
    return () => clearTimeout(timer);
  }, [shot]);

  useEffect(() => {
    if (ready) {
      webView.current?.injectJavaScript(lookMapScript(shot));
    }
  }, [ready, shot]);

  return (
    <View
      style={[styles.page, { width: shot.width, height: shot.height }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <WebView
        ref={webView}
        testID="look-map-page"
        style={[styles.web, { backgroundColor: palette.map.background }]}
        source={{ html: page }}
        originWhitelist={["*"]}
        scrollEnabled={false}
        onLoadStart={() => setReady(false)}
        onMessage={(event) => {
          const message = parseFeedMapMessage(event.nativeEvent.data);
          if (message?.type === "ready") {
            setReady(true);
          } else if (message?.type === "shot") {
            answer(message.key, message.image);
          } else if (message?.type === "miss") {
            answer(message.key, null);
          } else if (message?.type === "error") {
            answer(shot.key, null);
          }
        }}
        onError={() => answer(shot.key, null)}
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
  },
});
