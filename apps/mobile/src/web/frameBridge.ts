/**
 * How the app and a page inside it talk in the browser (TASK-594, ADR-0460).
 *
 * On the phone a map, or the engine, is a page in a WebView: the app runs
 * JavaScript in it (`injectJavaScript`) and the page answers with
 * `window.ReactNativeWebView.postMessage(text)`. A browser has no WebView;
 * it has `<iframe>`, and the only door between a page and a frame is
 * `postMessage`. This file is that door, made so that the pages themselves
 * do not change: a few lines put at the top of the page give it the
 * `ReactNativeWebView` it expects and run what the app sends.
 *
 * Nothing here touches the browser: the frame itself comes with the part
 * that compiles the app for the web. What is here can be checked without
 * one: the lines for the page, and which messages are whose.
 *
 * The frame is sandboxed with scripts only (`FRAME_SANDBOX`): the page
 * runs, but as a stranger to the app. It cannot read what the app keeps in
 * the browser, the session least of all.
 *
 * A frame can be taken elsewhere: a link touched in the page loads another
 * site in it, and the window the app holds stays the same one. So the door
 * belongs to the page, never to the window (review of part A2b, point 1):
 *
 * - each page loaded has a key of its own (`frameKey`), written in its
 *   lines and nowhere else. A message without it is nobody's: a site that
 *   took the frame cannot speak as the app's page;
 * - what the app sends goes through a port the page itself made and gave
 *   with its key. A port ends with its page: what is sent after reaches
 *   nobody, and no other document can ever hold it;
 * - the lines keep the frame where it is: a link touched is told to the
 *   app and not followed, and anything else that would load a page opens
 *   «a new window», which the sandbox refuses.
 */

/** Marks a message as one of these, among all a window may receive. */
export const FRAME_CHANNEL = "muw-frame";

/** The `sandbox` of the frame: scripts, and nothing of the app's origin.
 * No popups either: what asks for a new window gets none. */
export const FRAME_SANDBOX = "allow-scripts";

/** From the app to the page, on the page's port: JavaScript to run, as
 * `injectJavaScript`. */
export type RunMessage = { channel: typeof FRAME_CHANNEL; run: string };

/** From the page to the app. */
export type PageMessage =
  /** The page is there: it comes with the port the app is to write to. */
  | { kind: "open" }
  /** What `ReactNativeWebView.postMessage` was given. */
  | { kind: "data"; data: string }
  /** A link touched in the page, which the page did not follow. */
  | { kind: "link"; url: string };

export function runMessage(script: string): RunMessage {
  return { channel: FRAME_CHANNEL, run: script };
}

/**
 * What a message says when it is from the page that has `key` in the frame
 * `frame`, else null. Who sent it only the browser can tell (`source`):
 * the caller checks that too.
 */
export function pageMessage(
  frame: string,
  key: string,
  message: unknown,
): PageMessage | null {
  if (typeof message !== "object" || message === null) {
    return null;
  }
  const {
    channel,
    frame: from,
    key: given,
    data,
    link,
    open,
  } = message as Record<string, unknown>;
  if (channel !== FRAME_CHANNEL || from !== frame) {
    return null;
  }
  if (key === "" || typeof given !== "string" || given !== key) {
    return null;
  }
  if (typeof data === "string") {
    return { kind: "data", data };
  }
  if (typeof link === "string") {
    return { kind: "link", url: link };
  }
  return open === true ? { kind: "open" } : null;
}

/** The browser's own random numbers. */
type Random = { getRandomValues(into: Uint8Array): unknown };

/**
 * A key for one page loaded in a frame: 128 bits nobody can guess. Null
 * where the browser gives no random numbers: a page without a key has no
 * door at all.
 */
export function frameKey(
  random: Random | undefined = (globalThis as { crypto?: Random }).crypto,
): string | null {
  try {
    if (random === undefined || typeof random.getRandomValues !== "function") {
      return null;
    }
    const bytes = new Uint8Array(16);
    random.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

/** Text written inside a script: it cannot close the tag. */
function written(text: string): string {
  return JSON.stringify(text).replace(/</g, "\\u003c");
}

/**
 * The lines put at the top of a page: the `ReactNativeWebView` it expects,
 * the port the app writes to, and the links kept from loading in the
 * frame. They name `window` only, and run the same in a real page.
 *
 * The page answers its parent, whoever frames the app: a frame's parent is
 * the app's page for as long as the frame lives, so «*» reaches nobody
 * else, and a sandboxed page knows no origin to name.
 */
export function framePrelude(frame: string, key: string): string {
  return [
    "(function () {",
    `  var frame = ${written(frame)};`,
    `  var key = ${written(key)};`,
    `  var channel = ${written(FRAME_CHANNEL)};`,
    "  var app = window.parent;",
    "  function tell(what, ports) {",
    "    what.channel = channel;",
    "    what.frame = frame;",
    "    what.key = key;",
    '    app.postMessage(what, "*", ports || []);',
    "  }",
    "  window.ReactNativeWebView = {",
    "    postMessage: function (data) { tell({ data: String(data) }); }",
    "  };",
    "  var pipe = new window.MessageChannel();",
    "  pipe.port1.onmessage = function (event) {",
    "    var message = event.data;",
    "    if (!message || message.channel !== channel) { return; }",
    '    if (typeof message.run !== "string") { return; }',
    "    (0, eval)(message.run);",
    "  };",
    "  tell({ open: true }, [pipe.port2]);",
    '  window.addEventListener("click", function (event) {',
    "    var at = event.target;",
    '    var link = at && at.closest ? at.closest("a[href], area[href]") : null;',
    "    if (!link) { return; }",
    '    if (String(link.getAttribute("href") || "").charAt(0) === "#") {',
    "      // A place in this same page: the one link that stays here.",
    '      link.setAttribute("target", "_self");',
    "      return;",
    "    }",
    "    event.preventDefault();",
    "    tell({ link: String(link.href) });",
    "  }, true);",
    "})();",
  ].join("\n");
}

/**
 * `html` with the bridge's lines first: before the page's own scripts,
 * which may post as they load. With them a `<base>` that sends whatever
 * would load a page (a link the lines did not see, a form) to a new
 * window, which the sandbox does not give.
 */
export function withPrelude(html: string, frame: string, key: string): string {
  const first = `<base target="_blank"><script>${framePrelude(frame, key)}</script>`;
  const head = /<head(\s[^>]*)?>/i.exec(html);
  if (head === null) {
    return `${first}${html}`;
  }
  const after = head.index + head[0].length;
  return `${html.slice(0, after)}${first}${html.slice(after)}`;
}
