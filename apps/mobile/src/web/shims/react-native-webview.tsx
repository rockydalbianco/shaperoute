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
 * The door is the page's, not the frame's (`frameBridge.ts`): each page
 * loaded has its own key, and the app writes to it only through the port
 * that page gave with its key. Scripts injected before the port is there
 * wait for it. The page says itself when it has loaded, and only then is
 * the app told: the frame's own «load» comes for any page. A frame that
 * loads a second time, or loads without its page's word (waited for a
 * moment, and a little more for a word already on its way), was taken
 * elsewhere: its page is put back, a few times, and then the frame is
 * emptied and the app told (`onError`), so that nobody else's page stays
 * inside the app. What took its place never had the key nor the port. A
 * link touched in the page is asked to
 * `onShouldStartLoadWithRequest`, as on the phone, and never loads in the
 * frame: allowed, it opens in a new tab.
 *
 * What is here is what the app uses; anything else the phone's WebView
 * takes is the phone's, and is not looked at. A page given by address
 * (`source={{ uri }}`) is the route engine on the phone's own files, which
 * the browser does not have (`hiddenOnWeb.ts`): the frame stays empty. A
 * frame tells nothing of a page that died, so `onError` is only for a
 * page taken away. A phone never loads this file.
 */

import {
  createElement,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

import {
  FRAME_SANDBOX,
  frameKey,
  type PageMessage,
  pageMessage,
  runMessage,
  withPrelude,
} from "../frameBridge";

/** What `onMessage` is given, as on the phone. */
export type WebViewMessage = { nativeEvent: { data: string } };

/** What `onShouldStartLoadWithRequest` is given of a link touched. */
export type WebViewRequest = {
  url: string;
  navigationType: "click";
  mainDocumentURL: string;
  isTopFrame: boolean;
  title: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  lockIdentifier: number;
};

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
  /** False keeps a link touched in the page from opening anywhere. */
  onShouldStartLoadWithRequest?: (request: WebViewRequest) => boolean;
  /** The page is gone for good: the frame was taken elsewhere too often. */
  onError?: (event: { nativeEvent: { description: string } }) => void;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  pointerEvents?: ViewStyle["pointerEvents"];
  testID?: string;
  accessibilityLabel?: string;
};

/** What of a frame's element is used. */
type Frame = { contentWindow: unknown };

/** What of a page's port is used. */
export type Port = { postMessage(message: unknown): void; close(): void };

/** The window's events, where there is a window that has any. */
type Hears = {
  addEventListener?(type: "message", heard: (event: unknown) => void): void;
  removeEventListener?(type: "message", heard: (event: unknown) => void): void;
  open?(url: string, target: string, features: string): unknown;
};

/** The door of the page now in the frame. */
type Door = {
  /** The page's key; null when there is no page of the app's to talk to. */
  key: string | null;
  /** Where the app writes, once the page gave it. */
  port: Port | null;
  /** Scripts injected before the port was there. */
  waiting: string[];
  /** How many times the frame said something loaded in it. */
  loads: number;
  /** True once the page itself said it has loaded. */
  loaded: boolean;
  /** Stops waiting for the page's word, while it is waited for. */
  callOff: (() => void) | null;
};

const shut = (key: string | null): Door => ({
  key,
  port: null,
  waiting: [],
  loads: 0,
  loaded: false,
  callOff: null,
});

/** How long after the frame's «load» the page's own word is waited for.
 * The page says it first, so this is only the browser's delay. */
export const LOADED_WORD_MS = 1_000;

/** One more short turn once that time is up. An app too busy to hear
 * anything for a while (a slow phone starting) may be given the timer
 * before the word that was already waiting behind it: the map would load
 * again for nothing, and be emptied after a few times. */
export const LOADED_WORD_GRACE_MS = 250;

/** What `onError` is told when the frame is emptied. */
export const PAGE_TAKEN = "The page was replaced by another one";

/** Something to run later; a test puts its own in its place. */
export const frameClock = {
  later(ms: number, run: () => void): () => void {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};

/** Scripts kept for a page that has not opened yet: more are a page that
 * never will. */
export const WAITING_LIMIT = 200;

/** How many times a frame taken elsewhere is given the same page back: a
 * browser that says «loaded» twice for one page must not load it for ever. */
export const PUT_BACK_LIMIT = 3;

const NOTHING = { nativeEvent: {} };

let frames = 0;

/** A name no other frame of the page has. */
function nextFrame(): string {
  frames += 1;
  return `page-${frames}`;
}

function isPort(one: unknown): one is Port {
  return (
    typeof one === "object" &&
    one !== null &&
    typeof (one as Port).postMessage === "function" &&
    typeof (one as Port).close === "function"
  );
}

/**
 * What a message says when it is from the page of `frame` that has `key`,
 * else null. It must come from the frame's own window (only the browser
 * can tell, `source`) and carry the key: the window alone is not enough,
 * since a frame taken to another site keeps its window.
 */
export function heardFromFrame(
  frame: string,
  key: string | null,
  from: Frame | null,
  event: unknown,
): { message: PageMessage; port: Port | null } | null {
  let source: unknown;
  let data: unknown;
  let ports: unknown;
  try {
    ({ source, data, ports } = event as {
      source?: unknown;
      data?: unknown;
      ports?: unknown;
    });
  } catch {
    return null;
  }
  if (
    key === null ||
    from === null ||
    from.contentWindow === null ||
    from.contentWindow === undefined
  ) {
    return null;
  }
  if (source !== from.contentWindow) {
    return null;
  }
  try {
    const message = pageMessage(frame, key, data);
    if (message === null) {
      return null;
    }
    const first = message.kind === "open" ? (ports as ArrayLike<unknown>)?.[0] : null;
    return { message, port: isPort(first) ? first : null };
  } catch {
    return null;
  }
}

function send(port: Port, script: string): void {
  try {
    port.postMessage(runMessage(script));
  } catch {
    // A port that is gone: its page is, too.
  }
}

export const WebView = forwardRef<WebViewHandle, WebViewProps>(function WebView(
  {
    source,
    onMessage,
    onLoadStart,
    onLoad,
    onLoadEnd,
    onShouldStartLoadWithRequest,
    onError,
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

  const given = source !== undefined && "html" in source ? source.html : null;
  // The page the frame was emptied of: no longer shown, until the app
  // gives another or loads this one again.
  const [lostFor, setLostFor] = useState<string | null>(null);
  const lost = lostFor !== null && lostFor === given;
  const html = lost ? null : given;
  // Each page loaded has its own key: a new page, and the same one again.
  const page = useMemo(() => {
    const key = typeof html === "string" ? frameKey() : null;
    return {
      key,
      loads,
      text:
        typeof html === "string" && key !== null ? withPrelude(html, frame, key) : "",
    };
  }, [html, frame, loads]);

  // The handlers as they are now, for listeners set up once.
  const handlers = useRef({
    onMessage,
    onLoadStart,
    onLoad,
    onLoadEnd,
    onShouldStartLoadWithRequest,
    onError,
  });
  useEffect(() => {
    handlers.current = {
      onMessage,
      onLoadStart,
      onLoad,
      onLoadEnd,
      onShouldStartLoadWithRequest,
      onError,
    };
  });

  // Before the browser runs anything of the new page: its door, and none
  // of the page before.
  const door = useRef<Door>(shut(null));
  useLayoutEffect(() => {
    door.current = shut(page.key);
    return () => {
      door.current.callOff?.();
      door.current.port?.close();
      door.current = shut(null);
    };
  }, [page]);

  // How many times the frame was given this page back.
  const putBack = useRef(0);
  useEffect(() => {
    putBack.current = 0;
  }, [given]);

  /**
   * The frame holds a page that is not the app's: it was taken elsewhere.
   * Whatever is there has no key and no port. The app's page is put back;
   * when that keeps happening the frame is emptied and the app told, so
   * that no page of somebody else's stays inside the app, where it could
   * ask for a password in the app's name (second review of point 1, N2).
   */
  const taken = (): void => {
    if (putBack.current < PUT_BACK_LIMIT) {
      putBack.current += 1;
      setLoads((count) => count + 1);
      return;
    }
    setLostFor(given);
    handlers.current.onError?.({ nativeEvent: { description: PAGE_TAKEN } });
  };

  useImperativeHandle(
    ref,
    () => ({
      injectJavaScript(script) {
        const now = door.current;
        if (now.key === null) {
          return;
        }
        if (now.port !== null) {
          send(now.port, script);
        } else if (now.waiting.length < WAITING_LIMIT) {
          now.waiting.push(script);
        }
      },
      reload() {
        putBack.current = 0;
        setLostFor(null);
        setLoads((count) => count + 1);
      },
    }),
    [],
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
      const now = door.current;
      const got = heardFromFrame(frame, now.key, element.current, event);
      if (got === null) {
        return;
      }
      const { message, port } = got;
      if (message.kind === "data") {
        handlers.current.onMessage?.({ nativeEvent: { data: message.data } });
      } else if (message.kind === "loaded") {
        // The page's own word: only this says the app's page has loaded.
        if (!now.loaded) {
          now.loaded = true;
          now.callOff?.();
          now.callOff = null;
          handlers.current.onLoad?.(NOTHING);
          handlers.current.onLoadEnd?.(NOTHING);
        }
      } else if (message.kind === "open") {
        // One port a page: the first it gives, with its key.
        if (now.port === null && port !== null) {
          now.port = port;
          now.waiting.splice(0).forEach((script) => send(port, script));
        }
      } else {
        const { url } = message;
        let go = true;
        try {
          go =
            handlers.current.onShouldStartLoadWithRequest?.({
              url,
              navigationType: "click",
              mainDocumentURL: url,
              isTopFrame: true,
              title: "",
              loading: false,
              canGoBack: false,
              canGoForward: false,
              lockIdentifier: 0,
            }) !== false;
        } catch {
          go = false;
        }
        if (go && /^https?:\/\//i.test(url)) {
          try {
            hears.open?.(url, "_blank", "noopener,noreferrer");
          } catch {
            // A browser that opens no tab: the link does nothing.
          }
        }
      }
    };
    hears.addEventListener("message", heard);
    return () => hears.removeEventListener?.("message", heard);
  }, [frame]);

  // A page starts loading: the first one, a new one, the same one again.
  useEffect(() => {
    handlers.current.onLoadStart?.(NOTHING);
  }, [page]);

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
          // A frame of its own for each page loaded: one load is its page.
          key: `${page.loads}:${page.key ?? ""}`,
          ref: hold,
          title: accessibilityLabel ?? "",
          sandbox: FRAME_SANDBOX,
          srcDoc: page.text,
          style: FRAME_STYLE,
          onLoad: () => {
            const now = door.current;
            now.loads += 1;
            if (now.key === null) {
              // No page of the app's to hear from: a page given by
              // address has loaded what little it is; an emptied frame
              // has loaded nothing.
              if (!lost && now.loads === 1) {
                handlers.current.onLoad?.(NOTHING);
                handlers.current.onLoadEnd?.(NOTHING);
              }
              return;
            }
            if (now.loads > 1) {
              // Loaded again, and not by the app.
              taken();
              return;
            }
            if (!now.loaded) {
              // Something loaded, and the page has not said it was itself:
              // a page taken elsewhere before it had loaded never will.
              now.callOff = frameClock.later(LOADED_WORD_MS, () => {
                // Time is up: a word already on its way is heard first.
                now.callOff = frameClock.later(LOADED_WORD_GRACE_MS, () => {
                  now.callOff = null;
                  if (door.current === now && !now.loaded) {
                    taken();
                  }
                });
              });
            }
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
