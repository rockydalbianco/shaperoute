/**
 * The platform's player in a WebView (TASK-667 part A): it is given the
 * page written by MuW and never an address, no way into the phone's files,
 * and a gate that keeps the page in place and sends the player's own links
 * outside.
 */
import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { LiveVideo } from "./liveVideoLink";
import { LiveVideoPlayer, MOST_REMAKES } from "./LiveVideoPlayer";
import { PLAYER_SETUP, playerPage } from "./playerHtml";
import { color } from "../theme/tokens";

const ID = "dQw4w9WgXcQ";
const YOUTUBE: LiveVideo = { platform: "youtube", videoId: ID };
const TWITCH: LiveVideo = { platform: "twitch", channel: "muw_live" };

type Asked = { url: string; isTopFrame?: boolean };

function webView() {
  return screen.getByTestId("live-video-webview");
}

function ask(request: Asked): boolean {
  return (webView().props.onShouldStartLoadWithRequest as (request: Asked) => boolean)(
    request,
  );
}

test("the WebView is given MuW's page of the player, at the app's own address", async () => {
  await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="ios" />);
  const page = playerPage(YOUTUBE, "ios", color.background);
  expect(webView().props.source).toEqual({
    html: page?.html,
    baseUrl: "https://com.lppl1316.sgrava",
  });
  expect(webView().props.source).not.toHaveProperty("uri");
  expect(webView().props.accessibilityLabel).toBe("YouTube");
});

test("on Android the page's address is the app's id in Google Play", async () => {
  await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="android" />);
  expect(webView().props.source.baseUrl).toBe("https://app.getmuw.android");
});

test("Twitch: the page sits on MuW's site, the channel's player in it", async () => {
  await render(<LiveVideoPlayer video={TWITCH} width={393} os="ios" />);
  expect(webView().props.source.baseUrl).toBe("https://getmuw.app");
  expect(webView().props.source.html).toContain(
    "https://player.twitch.tv/?channel=muw_live&amp;parent=getmuw.app",
  );
  expect(webView().props.accessibilityLabel).toBe("Twitch");
});

test("with nobody as identity the page has no address at all", async () => {
  await render(
    <LiveVideoPlayer
      video={YOUTUBE}
      width={393}
      os="ios"
      setup={{ ...PLAYER_SETUP, youtubeIdentity: "none" }}
    />,
  );
  expect(webView().props.source).toEqual({
    html: expect.stringContaining(`/embed/${ID}?playsinline=1`),
  });
});

test("no way into the phone's files, no script of MuW, no account", async () => {
  await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="ios" />);
  const props = webView().props;
  for (const name of [
    "allowFileAccess",
    "allowFileAccessFromFileURLs",
    "allowUniversalAccessFromFileURLs",
    "allowingReadAccessToURL",
    "injectedJavaScript",
    "injectedJavaScriptBeforeContentLoaded",
    "injectedJavaScriptObject",
    "onMessage",
    "sharedCookiesEnabled",
  ]) {
    expect(props[name]).toBeUndefined();
  }
  // A link that asks for a new window comes to the gate as any other.
  expect(props.setSupportMultipleWindows).toBe(false);
});

test("the player's frame is sandboxed, and cannot move the page it sits in", async () => {
  await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="ios" />);
  const html: string = webView().props.source.html;
  expect(html).toContain(
    ' sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"',
  );
  expect(html).not.toMatch(/top-navigation|escape-sandbox/);
});

test("on iPhone what the player stores goes with the page, unless the trial keeps it", async () => {
  const shown = await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="ios" />);
  expect(webView().props.incognito).toBe(true);
  await shown.rerender(
    <LiveVideoPlayer
      video={YOUTUBE}
      width={393}
      os="ios"
      setup={{ ...PLAYER_SETUP, storage: "kept" }}
    />,
  );
  expect(webView().props.incognito).toBe(false);
});

test.each(["private", "kept"] as const)(
  "on Android the WebView is never asked to forget («%s»): it would clear every WebView's cookies",
  async (storage) => {
    await render(
      <LiveVideoPlayer
        video={YOUTUBE}
        width={393}
        os="android"
        setup={{ ...PLAYER_SETUP, storage }}
      />,
    );
    expect(webView().props.incognito).toBe(false);
  },
);

test.each([
  { twitchLayout: "screen" },
  { frame: "open" },
  { storage: "kept" },
] as const)(
  "what the trial turns makes another WebView, given its page once: %j",
  async (turned) => {
    const shown = await render(<LiveVideoPlayer video={TWITCH} width={393} os="ios" />);
    expect(ask({ url: "https://getmuw.app/", isTopFrame: true })).toBe(true);
    expect(ask({ url: "https://getmuw.app/", isTopFrame: true })).toBe(false);
    // The same WebView would refuse the new page as a second load.
    await shown.rerender(
      <LiveVideoPlayer
        video={TWITCH}
        width={393}
        os="ios"
        setup={{ ...PLAYER_SETUP, ...turned }}
      />,
    );
    expect(ask({ url: "https://getmuw.app/", isTopFrame: true })).toBe(true);
    expect(ask({ url: "https://getmuw.app/", isTopFrame: true })).toBe(false);
  },
);

test("every address comes to the gate: the WebView's own list lets all through", async () => {
  await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="ios" />);
  // With a list of hosts here the WebView would send the player's own
  // frames to the phone's browser by itself: the gate is `loadChoice`.
  expect(webView().props.originWhitelist).toEqual(["*"]);
  expect(typeof webView().props.onShouldStartLoadWithRequest).toBe("function");
});

test("the video plays in the page and starts at a touch, never by itself", async () => {
  await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="ios" />);
  expect(webView().props.allowsInlineMediaPlayback).toBe(true);
  // Left as the WebView has it: a touch is needed.
  expect(webView().props.mediaPlaybackRequiresUserAction).toBeUndefined();
  expect(webView().props.source.html).not.toContain("autoplay=1");
});

test("the gate: the page stays, the player's link to its platform opens outside", async () => {
  const openOutside = jest.fn();
  await render(
    <LiveVideoPlayer video={YOUTUBE} width={393} os="ios" openOutside={openOutside} />,
  );
  // The page itself, and the player's frame in it.
  expect(ask({ url: "https://com.lppl1316.sgrava/", isTopFrame: true })).toBe(true);
  expect(
    ask({
      url: `https://www.youtube-nocookie.com/embed/${ID}?playsinline=1`,
      isTopFrame: false,
    }),
  ).toBe(true);
  expect(openOutside).not.toHaveBeenCalled();

  // «Watch on YouTube»: not in the WebView, in the phone's browser or app.
  const watch = `https://www.youtube.com/watch?v=${ID}`;
  expect(ask({ url: watch, isTopFrame: true })).toBe(false);
  expect(openOutside).toHaveBeenCalledTimes(1);
  expect(openOutside).toHaveBeenCalledWith(watch);
});

test("the gate: the page's own address loads once, then never again (iPhone)", async () => {
  const openOutside = jest.fn();
  const shown = await render(
    <LiveVideoPlayer video={TWITCH} width={393} os="ios" openOutside={openOutside} />,
  );
  const given = webView().props.source;
  // As the WebView is given the page.
  expect(ask({ url: "https://getmuw.app/", isTopFrame: true })).toBe(true);
  // The player sending the WebView to MuW's real site: refused.
  expect(ask({ url: "https://getmuw.app/", isTopFrame: true })).toBe(false);
  expect(ask({ url: "https://getmuw.app", isTopFrame: true })).toBe(false);
  expect(ask({ url: "https://getmuw.app/privacy", isTopFrame: true })).toBe(false);
  // The player's frame still loads.
  expect(
    ask({
      url: "https://player.twitch.tv/?channel=muw_live&parent=getmuw.app&autoplay=false",
      isTopFrame: false,
    }),
  ).toBe(true);

  // Drawn again, the page is the same one: not given a second time.
  await shown.rerender(
    <LiveVideoPlayer video={TWITCH} width={393} os="ios" openOutside={openOutside} />,
  );
  expect(webView().props.source).toBe(given);
  expect(ask({ url: "https://getmuw.app/", isTopFrame: true })).toBe(false);

  // Another video is another page, given once as well.
  await shown.rerender(
    <LiveVideoPlayer
      video={{ platform: "twitch", channel: "other_live" }}
      width={393}
      os="ios"
      openOutside={openOutside}
    />,
  );
  expect(webView().props.source).not.toBe(given);
  expect(ask({ url: "https://getmuw.app/", isTopFrame: true })).toBe(true);
  expect(ask({ url: "https://getmuw.app/", isTopFrame: true })).toBe(false);
  expect(openOutside).not.toHaveBeenCalled();
});

test("the gate on Android: the page is never asked about, so its address never loads", async () => {
  const openOutside = jest.fn();
  await render(
    <LiveVideoPlayer
      video={TWITCH}
      width={393}
      os="android"
      openOutside={openOutside}
    />,
  );
  // Android tells no frame: whatever it asks about would take the page's place.
  expect(ask({ url: "https://getmuw.app/" })).toBe(false);
  expect(ask({ url: "https://getmuw.app" })).toBe(false);
  expect(
    ask({
      url: "https://player.twitch.tv/?channel=muw_live&parent=getmuw.app&autoplay=false",
    }),
  ).toBe(false);
  expect(openOutside).not.toHaveBeenCalled();
  // The link to Twitch's own site still leaves MuW.
  expect(ask({ url: "https://www.twitch.tv/muw_live" })).toBe(false);
  expect(openOutside).toHaveBeenCalledWith("https://www.twitch.tv/muw_live");
});

test("the gate: any other address neither loads nor leaves MuW", async () => {
  const openOutside = jest.fn();
  await render(
    <LiveVideoPlayer
      video={TWITCH}
      width={393}
      os="android"
      openOutside={openOutside}
    />,
  );
  for (const url of [
    "https://evil.example/",
    "https://www.twitch.tv.evil.example/muw_live",
    "http://www.twitch.tv/muw_live",
    "intent://stream/muw_live#Intent;scheme=twitch;end",
    "file:///data/data/app.getmuw.android/files/x",
    "javascript:alert(1)",
  ]) {
    expect(ask({ url })).toBe(false);
  }
  expect(openOutside).not.toHaveBeenCalled();
});

test("as wide as told: 16:9 for YouTube, the 400×300 page fitted for Twitch", async () => {
  const shown = await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="ios" />);
  expect(
    StyleSheet.flatten(screen.getByTestId("live-video-player").props.style),
  ).toMatchObject({
    width: 393,
    height: 221,
  });
  await shown.rerender(<LiveVideoPlayer video={TWITCH} width={393} os="ios" />);
  expect(
    StyleSheet.flatten(screen.getByTestId("live-video-player").props.style),
  ).toMatchObject({
    width: 393,
    height: 295,
  });
});

test("nothing is shown for an id that is not one", async () => {
  await render(
    <LiveVideoPlayer
      video={{ platform: "youtube", videoId: 'x"><script>alert(1)</script>' }}
      width={393}
      os="ios"
    />,
  );
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  expect(screen.toJSON()).toBeNull();
});

// TASK-667 part B: a page the phone took away is made again.
test.each(["onContentProcessDidTerminate", "onRenderProcessGone"] as const)(
  "when the page's process is gone the WebView is a new one (%s)",
  async (event) => {
    await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="ios" />);
    // The page's own address loads once: a second load is refused.
    const own = { url: "https://com.lppl1316.sgrava/", isTopFrame: true };
    expect(ask(own)).toBe(true);
    expect(ask(own)).toBe(false);
    const source = webView().props.source;
    await act(async () => (webView().props[event] as () => void)());
    // The same page, in a WebView that takes its address as a first load.
    expect(webView().props.source).toEqual(source);
    expect(ask(own)).toBe(true);
    expect(ask(own)).toBe(false);
  },
);

test("a page that keeps dying is not made again for ever", async () => {
  await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="ios" />);
  const own = { url: "https://com.lppl1316.sgrava/", isTopFrame: true };
  for (let died = 0; died < MOST_REMAKES; died += 1) {
    expect(ask(own)).toBe(true);
    await act(async () =>
      (webView().props.onContentProcessDidTerminate as () => void)(),
    );
  }
  expect(ask(own)).toBe(true);
  await act(async () => (webView().props.onContentProcessDidTerminate as () => void)());
  // The same WebView as before: its address was given already.
  expect(ask(own)).toBe(false);
});

test("no cookie of another site through the player's frame (Android)", async () => {
  await render(<LiveVideoPlayer video={YOUTUBE} width={393} os="android" />);
  expect(webView().props.thirdPartyCookiesEnabled).toBe(false);
});
