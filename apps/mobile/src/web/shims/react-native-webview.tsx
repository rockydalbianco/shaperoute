/**
 * `react-native-webview` in the browser (TASK-594, ADR-0460, part A2b).
 *
 * On the phone a map is a page in a WebView. A browser has no WebView: it
 * has `<iframe>`. Metro gives the web app this file wherever the app
 * imports the package (`src/web/standIns.js`), so the fifteen screens that
 * draw a page keep their code: `source={{ html }}`, `injectJavaScript`,
 * `onMessage`, `reload`.
 *
 * The page is put in the frame as text (`srcdoc`), with the few lines of
 * `frameBridge.ts` first: they give it the `ReactNativeWebView` it expects
 * and run what the app sends. The frame is sandboxed with scripts only
 * (`FRAME_SANDBOX`): the page runs as a stranger to the app, and reads
 * nothing of what the app keeps in the browser, the session least of all.
 *
 * What is here is what the app uses; anything else the phone's WebView
 * takes is the phone's, and is not looked at. A page given by address
 * (`source={{ uri }}`) is the route engine on the phone's own files, which
 * the browser does not have (`hiddenOnWeb.ts`): the frame stays empty. A
 * frame tells nothing of a page that died, so the handlers for that are
 * never called. A phone never loads this file.
 */

import {
  createElement,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

import {
  FRAME_SANDBOX,
  pageMessageData,
  runMessage,
  withPrelude,
} from "../frameBridge";

/** What `onMessage` is given, as on the phone. */
export type WebViewMessage = { nativeEvent: { data: string } };

/** What the app holds of a WebView through its `ref`. */
export type WebViewHandle = {
  /** Runs `script` in the page. */
  injectJavaScript(script: string): void;
  /** Loads the page again from the start. */
  reload(): void;
};

export type WebViewProps = {
  source?: { html: string } | { uri: string };
  onMessage?: (event: WebViewMessage) => void;
  onLoadStart?: (event: { nativeEvent: Record<string, never> }) => void;
  onLoad?: (event: { nativeEvent: Record<string, never> }) => void;
  onLoadEnd?: (event: { nativeEvent: Record<string, never> }) => void;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  pointerEvents?: ViewStyle["pointerEvents"];
  testID?: string;
  accessibilityLabel?: string;
};

/** What of a frame's element is used. */
type Frame = { contentWindow: unknown };

/** The window's events, where there is a window that has any. */
type Hears = {
  addEventListener?(type: "message", heard: (event: unknown) => void): void;
  removeEventListener?(type: "message", heard: (event: unknown) => void): void;
};

const NOTHING = { nativeEvent: {} };

let frames = 0;

/** A name no other frame of the page has. */
function nextFrame(): string {
  frames += 1;
  return `page-${frames}`;
}

/**
 * The text a message carries when it is from `frame`'s own page, else
 * null. Who sent it only the browser can tell (`source`): a message that
 * names this frame and comes from any other window is not its page's.
 */
export function heardFromFrame(
  frame: string,
  from: Frame | null,
  event: unknown,
): string | null {
  let source: unknown;
  let data: unknown;
  try {
    ({ source, data } = event as { source?: unknown; data?: unknown });
  } catch {
    return null;
  }
  if (
    from === null ||
    from.contentWindow === null ||
    from.contentWindow === undefined
  ) {
    return null;
  }
  if (source !== from.contentWindow) {
    return null;
  }
  return pageMessageData(frame, data);
}

export const WebView = forwardRef<WebViewHandle, WebViewProps>(function WebView(
  {
    source,
    onMessage,
    onLoadStart,
    onLoad,
    onLoadEnd,
    style,
    containerStyle,
    pointerEvents,
    testID,
    accessibilityLabel,
  },
  ref,
) {
  const [frame] = useState(nextFrame);
  // A page loaded again is a new frame: the old page stops, as on the phone.
  const [loads, setLoads] = useState(0);
  const element = useRef<Frame | null>(null);
  const hold = useCallback((made: unknown) => {
    element.current = made as Frame | null;
  }, []);

  const html = source !== undefined && "html" in source ? source.html : null;
  const page = useMemo(
    () => (typeof html === "string" ? withPrelude(html, frame) : null),
    [html, frame],
  );

  // The handlers as they are now, for listeners set up once.
  const handlers = useRef({ onMessage, onLoadStart, onLoad, onLoadEnd });
  useEffect(() => {
    handlers.current = { onMessage, onLoadStart, onLoad, onLoadEnd };
  });

  useImperativeHandle(
    ref,
    () => ({
      injectJavaScript(script) {
        const inside = element.current?.contentWindow as
          { postMessage(message: unknown, to: string): void } | null | undefined;
        // A sandboxed page has no origin to name: «*», to the one window
        // that holds it.
        inside?.postMessage(runMessage(frame, script), "*");
      },
      reload() {
        setLoads((count) => count + 1);
      },
    }),
    [frame],
  );

  useEffect(() => {
    const hears = globalThis as unknown as Hears;
    if (
      typeof hears.addEventListener !== "function" ||
      typeof hears.removeEventListener !== "function"
    ) {
      return undefined;
    }
    const heard = (event: unknown): void => {
      const data = heardFromFrame(frame, element.current, event);
      if (data !== null) {
        handlers.current.onMessage?.({ nativeEvent: { data } });
      }
    };
    hears.addEventListener("message", heard);
    return () => hears.removeEventListener?.("message", heard);
  }, [frame]);

  // A page starts loading: the first one, a new one, the same one again.
  useEffect(() => {
    handlers.current.onLoadStart?.(NOTHING);
  }, [page, loads]);

  return (
    <View
      style={[
        styles.container,
        containerStyle,
        pointerEvents ? { pointerEvents } : null,
      ]}
      testID={testID}
    >
      <View style={[styles.page, style]}>
        {createElement("iframe", {
          key: loads,
          ref: hold,
          title: accessibilityLabel ?? "",
          sandbox: FRAME_SANDBOX,
          srcDoc: page ?? "",
          style: FRAME_STYLE,
          onLoad: () => {
            handlers.current.onLoad?.(NOTHING);
            handlers.current.onLoadEnd?.(NOTHING);
          },
        })}
      </View>
    </View>
  );
});

/** The frame fills its place, with no border of the browser's. */
const FRAME_STYLE = { border: 0, width: "100%", height: "100%", display: "block" };

const styles = StyleSheet.create({
  container: { flex: 1, overflow: "hidden" },
  page: { flex: 1 },
});
