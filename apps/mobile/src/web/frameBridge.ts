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
 */

/** Marks a message as one of these, among all a window may receive. */
export const FRAME_CHANNEL = "muw-frame";

/** The `sandbox` of the frame: scripts, and nothing of the app's origin. */
export const FRAME_SANDBOX = "allow-scripts";

/** From the app to the page: JavaScript to run, as `injectJavaScript`. */
export type RunMessage = { channel: typeof FRAME_CHANNEL; frame: string; run: string };

/** From the page to the app: what `ReactNativeWebView.postMessage` was given. */
export type PageMessage = {
  channel: typeof FRAME_CHANNEL;
  frame: string;
  data: string;
};

/** What the app posts to a frame to run `script` in its page. */
export function runMessage(frame: string, script: string): RunMessage {
  return { channel: FRAME_CHANNEL, frame, run: script };
}

/**
 * The text a page sent, or null when the message is not this frame's: a
 * window hears every message posted to it, an advert's, an extension's,
 * another map's on the same screen. The frame that calls this also checks
 * who sent the message (`event.source`), which only the browser can tell.
 */
export function pageMessageData(frame: string, message: unknown): string | null {
  if (typeof message !== "object" || message === null) {
    return null;
  }
  const { channel, frame: from, data } = message as Record<string, unknown>;
  if (channel !== FRAME_CHANNEL || from !== frame || typeof data !== "string") {
    return null;
  }
  return data;
}

/**
 * The lines that go first in a page: `window.ReactNativeWebView`, and a
 * listener that runs what the app sends. Only the window that holds the
 * frame is listened to. What the page posts is made text, as on the phone.
 */
export function framePrelude(frame: string): string {
  // `<` escaped: a name with `</script>` in it cannot close the tag early.
  const id = JSON.stringify(frame).replace(/</g, "\\u003c");
  const channel = JSON.stringify(FRAME_CHANNEL);
  return [
    "(function () {",
    `  var frame = ${id};`,
    `  var channel = ${channel};`,
    "  window.ReactNativeWebView = {",
    "    postMessage: function (data) {",
    "      window.parent.postMessage(",
    '        { channel: channel, frame: frame, data: String(data) }, "*");',
    "    }",
    "  };",
    '  window.addEventListener("message", function (event) {',
    "    var message = event.data;",
    "    if (event.source !== window.parent || !message) { return; }",
    "    if (message.channel !== channel || message.frame !== frame) { return; }",
    '    if (typeof message.run !== "string") { return; }',
    "    (0, eval)(message.run);",
    "  });",
    "})();",
  ].join("\n");
}

/**
 * A page with the prelude as its first script: right after `<head>` when
 * the page has one, else before everything, so that it runs before any
 * script of the page.
 */
export function withPrelude(html: string, frame: string): string {
  const script = `<script>${framePrelude(frame)}</script>`;
  const head = /<head(\s[^>]*)?>/i.exec(html);
  if (head === null) {
    return `${script}${html}`;
  }
  const after = head.index + head[0].length;
  return `${html.slice(0, after)}${script}${html.slice(after)}`;
}
