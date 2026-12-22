/// <reference types="node" />

/**
 * The page of the platform's own player (TASK-667 part A): one frame on
 * the player's address built from the id, the page's address that says who
 * shows it, the sizes the platforms ask, and where an address may load.
 */
import { readFileSync } from "fs";
import { join } from "path";

import type { LiveVideo } from "./liveVideoLink";
import {
  APP_ID,
  FRAME_SANDBOX,
  isOwnAddress,
  largeEnough,
  loadChoice,
  PLAYER_SETUP,
  playerPage,
  type PlayerPage,
  type PlayerSetup,
  playerSize,
  privateStore,
  SITE_DOMAIN,
} from "./playerHtml";

const ID = "dQw4w9WgXcQ";
const YOUTUBE: LiveVideo = { platform: "youtube", videoId: ID };
const TWITCH: LiveVideo = { platform: "twitch", channel: "muw_live" };
const BACKDROP = "#101010";

function page(
  video: LiveVideo,
  given: Partial<PlayerSetup> = {},
  os: "ios" | "android" = "ios",
) {
  const made = playerPage(video, os, BACKDROP, { ...PLAYER_SETUP, ...given });
  if (made === null) {
    throw new Error("no page");
  }
  return made;
}

/** The addresses the page's frames open. */
function frames(html: string): string[] {
  return [...html.matchAll(/<iframe src="([^"]*)"/g)].map((found) =>
    found[1].replace(/&amp;/g, "&"),
  );
}

/** What the page's frame is allowed, one word each; null with no sandbox. */
function allowed(html: string): string[] | null {
  const found = /<iframe [^>]*\ssandbox="([^"]*)"/.exec(html);
  return found === null ? null : found[1].split(" ");
}

test("the app's ids are the stores' own, as app.json has them", () => {
  const app = JSON.parse(
    readFileSync(join(__dirname, "..", "..", "app.json"), "utf8"),
  ) as {
    expo: { ios: { bundleIdentifier: string }; android: { package: string } };
  };
  expect(APP_ID.ios).toBe(app.expo.ios.bundleIdentifier);
  expect(APP_ID.android).toBe(app.expo.android.package);
  // YouTube's own example writes the id in small letters.
  expect(APP_ID.ios).toBe(APP_ID.ios.toLowerCase());
  expect(APP_ID.android).toBe(APP_ID.android.toLowerCase());
});

test("YouTube: one frame on the player without cookies, in the page, by the id", () => {
  const made = page(YOUTUBE);
  expect(made.playerUrl).toBe(
    `https://www.youtube-nocookie.com/embed/${ID}?playsinline=1`,
  );
  expect(frames(made.html)).toEqual([made.playerUrl]);
  expect(made.html).toContain('referrerpolicy="strict-origin-when-cross-origin"');
  expect(made.html).toContain("allowfullscreen");
  expect(made.html).toContain(`background:${BACKDROP}`);
});

test("YouTube's own host when the trial turns the cookies' player off", () => {
  expect(page(YOUTUBE, { youtubeNoCookie: false }).playerUrl).toBe(
    `https://www.youtube.com/embed/${ID}?playsinline=1`,
  );
});

test("YouTube: the page says it is the app, by its id in each store", () => {
  expect(page(YOUTUBE, {}, "ios").baseUrl).toBe("https://com.lppl1316.sgrava");
  expect(page(YOUTUBE, {}, "android").baseUrl).toBe("https://app.getmuw.android");
});

test("YouTube: the trial's other two identities, MuW's site and nobody", () => {
  expect(page(YOUTUBE, { youtubeIdentity: "site" }).baseUrl).toBe("https://getmuw.app");
  expect(page(YOUTUBE, { youtubeIdentity: "none" }).baseUrl).toBeNull();
});

test("Twitch: the channel's player with MuW's site as parent, on a page of that site", () => {
  const made = page(TWITCH);
  expect(made.playerUrl).toBe(
    `https://player.twitch.tv/?channel=muw_live&parent=${SITE_DOMAIN}&autoplay=false`,
  );
  expect(frames(made.html)).toEqual([made.playerUrl]);
  // Written as HTML wants an «&» inside an attribute.
  expect(made.html).toContain("&amp;parent=getmuw.app&amp;autoplay=false");
  expect(made.baseUrl).toBe("https://getmuw.app");
});

test("Twitch's page is MuW's site whatever YouTube's identity is", () => {
  expect(page(TWITCH, { youtubeIdentity: "app" }, "android").baseUrl).toBe(
    "https://getmuw.app",
  );
  expect(page(TWITCH, { youtubeIdentity: "none" }).baseUrl).toBe("https://getmuw.app");
});

test("Twitch: a page 400 wide that the phone fits, or the screen's own width", () => {
  expect(page(TWITCH).html).toContain('<meta name="viewport" content="width=400">');
  expect(page(TWITCH, { twitchLayout: "screen" }).html).toContain(
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
  );
  expect(page(YOUTUBE).html).toContain(
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
  );
});

test("the player's frame is sandboxed: these four words and no other", () => {
  for (const made of [page(YOUTUBE), page(TWITCH), page(YOUTUBE, {}, "android")]) {
    expect(allowed(made.html)).toEqual([
      "allow-scripts",
      "allow-same-origin",
      "allow-presentation",
      "allow-popups",
    ]);
    // Written once, on the one frame.
    expect(made.html.match(/sandbox=/g)).toHaveLength(1);
  }
  expect([...FRAME_SANDBOX]).toEqual(allowed(page(YOUTUBE).html));
});

test("the sandbox never lets the player move the page, nor a window out of it", () => {
  for (const made of [page(YOUTUBE), page(TWITCH)]) {
    const words = allowed(made.html) ?? [];
    expect(words).not.toContain("allow-top-navigation");
    expect(words).not.toContain("allow-top-navigation-by-user-activation");
    expect(words).not.toContain("allow-top-navigation-to-custom-protocols");
    expect(words).not.toContain("allow-popups-to-escape-sandbox");
    // Not by another spelling either.
    expect(made.html).not.toMatch(/top-navigation|escape-sandbox/i);
  }
});

test("the trial can leave the frame open: no sandbox at all then", () => {
  const open = page(YOUTUBE, { frame: "open" });
  expect(allowed(open.html)).toBeNull();
  expect(open.html).not.toContain("sandbox");
  // The same frame otherwise.
  expect(frames(open.html)).toEqual(frames(page(YOUTUBE).html));
});

test("the player's data go with the page on iPhone, and are never asked to on Android", () => {
  expect(PLAYER_SETUP.frame).toBe("sandboxed");
  expect(PLAYER_SETUP.storage).toBe("private");
  expect(privateStore("ios")).toBe(true);
  expect(privateStore("ios", { ...PLAYER_SETUP, storage: "kept" })).toBe(false);
  // Android's «incognito» clears the cookies of every WebView of the app.
  expect(privateStore("android")).toBe(false);
  expect(privateStore("android", { ...PLAYER_SETUP, storage: "private" })).toBe(false);
  expect(privateStore("android", { ...PLAYER_SETUP, storage: "kept" })).toBe(false);
});

test("the page has no script and nothing but the frame", () => {
  for (const made of [page(YOUTUBE), page(TWITCH)]) {
    expect(made.html).not.toMatch(/<script/i);
    expect(made.html).not.toMatch(/javascript:/i);
    expect(made.html).not.toMatch(/\son[a-z]+=/i);
    expect(made.html.match(/<iframe/g)).toHaveLength(1);
    expect(made.html.match(/https?:\/\/[^"'\s<)]+/g)).toEqual([
      made.playerUrl.replace(/&/g, "&amp;"),
    ]);
  }
});

test.each([
  { platform: "youtube", videoId: 'x"><script>alert(1)</script>' },
  { platform: "youtube", videoId: `${ID}&autoplay=1` },
  { platform: "youtube", videoId: `../watch?v=${ID}` },
  { platform: "youtube", videoId: "" },
  { platform: "twitch", channel: 'muw"onload="x' },
  { platform: "twitch", channel: "muw_live&parent=evil.example" },
  { platform: "twitch", channel: "MuW_Live" },
  { platform: "twitch", channel: "" },
] as LiveVideo[])("no page for an id that is not one: %j", (video) => {
  expect(playerPage(video, "ios", BACKDROP)).toBeNull();
});

test("YouTube's player: 16:9, never under 200 of height", () => {
  expect(playerSize("youtube", 393)).toEqual({ width: 393, height: 221 });
  expect(playerSize("youtube", 440)).toEqual({ width: 440, height: 248 });
  expect(playerSize("youtube", 320)).toEqual({ width: 320, height: 200 });
  expect(largeEnough("youtube", playerSize("youtube", 320))).toBe(true);
});

test("Twitch's player: the 400×300 page fitted to the width, or 16:9 never under 300", () => {
  expect(playerSize("twitch", 393)).toEqual({ width: 393, height: 295 });
  expect(playerSize("twitch", 400)).toEqual({ width: 400, height: 300 });
  const screen: PlayerSetup = { ...PLAYER_SETUP, twitchLayout: "screen" };
  expect(playerSize("twitch", 393, screen)).toEqual({ width: 393, height: 300 });
  expect(playerSize("twitch", 800, screen)).toEqual({ width: 800, height: 450 });
});

test("a screen under 400 points is under Twitch's smallest player, 400 is not", () => {
  expect(largeEnough("twitch", playerSize("twitch", 393))).toBe(false);
  expect(
    largeEnough(
      "twitch",
      playerSize("twitch", 393, { ...PLAYER_SETUP, twitchLayout: "screen" }),
    ),
  ).toBe(false);
  expect(largeEnough("twitch", playerSize("twitch", 400))).toBe(true);
  expect(largeEnough("twitch", playerSize("twitch", 440))).toBe(true);
});

describe("where an address may load", () => {
  const youtube: PlayerPage = page(YOUTUBE);
  const blank: PlayerPage = page(YOUTUBE, { youtubeIdentity: "none" });
  const twitch: PlayerPage = page(TWITCH);
  // Whether the WebView has been given the page already.
  const FIRST = false;
  const LOADED = true;

  test("the page itself loads once, as the WebView is given it", () => {
    for (const url of ["https://com.lppl1316.sgrava/", "https://com.lppl1316.sgrava"]) {
      expect(loadChoice({ url, isTopFrame: true }, youtube, FIRST)).toBe("inside");
    }
    expect(loadChoice({ url: "about:blank", isTopFrame: true }, blank, FIRST)).toBe(
      "inside",
    );
    expect(
      loadChoice({ url: "https://getmuw.app/", isTopFrame: true }, twitch, FIRST),
    ).toBe("inside");
    // Another page's address is not this page's.
    expect(loadChoice({ url: "about:blank", isTopFrame: true }, youtube, FIRST)).toBe(
      "nowhere",
    );
    expect(
      loadChoice({ url: "https://getmuw.app/", isTopFrame: true }, youtube, FIRST),
    ).toBe("nowhere");
    expect(
      loadChoice(
        { url: "https://com.lppl1316.sgrava/else", isTopFrame: true },
        youtube,
        FIRST,
      ),
    ).toBe("nowhere");
  });

  test("a second load of the page's address is refused: it would be the real site", () => {
    for (const url of ["https://getmuw.app/", "https://getmuw.app"]) {
      expect(loadChoice({ url, isTopFrame: true }, twitch, LOADED)).toBe("nowhere");
      // As Android asks, with no frame told.
      expect(loadChoice({ url }, twitch, LOADED)).toBe("nowhere");
    }
    expect(
      loadChoice(
        { url: "https://com.lppl1316.sgrava/", isTopFrame: true },
        youtube,
        LOADED,
      ),
    ).toBe("nowhere");
    expect(loadChoice({ url: "about:blank", isTopFrame: true }, blank, LOADED)).toBe(
      "nowhere",
    );
    expect(isOwnAddress("https://getmuw.app/", twitch)).toBe(true);
    expect(isOwnAddress("https://getmuw.app/privacy", twitch)).toBe(false);
    expect(isOwnAddress("https://getmuw.app.evil.example/", twitch)).toBe(false);
  });

  test.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    "https://m.youtube.com/",
    "https://www.twitch.tv/muw_live",
    "https://twitch.tv",
    // A host is the same in capital letters.
    `HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`,
    `https://YOUTU.BE/${ID}`,
  ])("a link of the player to the platform's site opens outside: %s", (url) => {
    for (const loaded of [FIRST, LOADED]) {
      expect(loadChoice({ url, isTopFrame: true }, youtube, loaded)).toBe("outside");
      // Android tells no frame: every address it asks about is the page's.
      expect(loadChoice({ url }, youtube, loaded)).toBe("outside");
    }
  });

  test.each([
    "https://evil.example/",
    "https://www.youtube.com.evil.example/watch",
    "https://www.youtube.com@evil.example/",
    "https://www.youtube.com:8443/",
    // A dot after the host is another name.
    "https://www.youtube.com./",
    "https://youtu.be./x",
    "https://accounts.google.com/",
    `https://www.youtube-nocookie.com/embed/${ID}`,
    "https://player.twitch.tv/?channel=muw_live",
    `http://www.youtube.com/watch?v=${ID}`,
    "intent://www.youtube.com/watch#Intent;end",
    "vnd.youtube://watch",
    "twitch://stream/muw_live",
    "file:///etc/hosts",
    "data:text/html,<p>x</p>",
    "javascript:alert(1)",
    "tel:112",
    "",
  ])("any other address in the page's place goes nowhere: %s", (url) => {
    for (const loaded of [FIRST, LOADED]) {
      expect(loadChoice({ url, isTopFrame: true }, youtube, loaded)).toBe("nowhere");
      expect(loadChoice({ url }, youtube, loaded)).toBe("nowhere");
    }
  });

  test("Android tells no frame: the player's own address in the page's place is refused", () => {
    expect(loadChoice({ url: youtube.playerUrl }, youtube, LOADED)).toBe("nowhere");
    expect(loadChoice({ url: twitch.playerUrl }, twitch, LOADED)).toBe("nowhere");
    expect(loadChoice({ url: "about:blank" }, youtube, LOADED)).toBe("nowhere");
  });

  test("a frame inside the page: the player and what it loads, https only", () => {
    for (const loaded of [FIRST, LOADED]) {
      expect(
        loadChoice({ url: youtube.playerUrl, isTopFrame: false }, youtube, loaded),
      ).toBe("inside");
      expect(
        loadChoice(
          { url: "https://player.twitch.tv/?channel=x", isTopFrame: false },
          youtube,
          loaded,
        ),
      ).toBe("inside");
      expect(
        loadChoice({ url: "about:blank", isTopFrame: false }, youtube, loaded),
      ).toBe("inside");
      expect(
        loadChoice({ url: "about:srcdoc", isTopFrame: false }, youtube, loaded),
      ).toBe("inside");
      expect(
        loadChoice({ url: "http://evil.example/", isTopFrame: false }, youtube, loaded),
      ).toBe("nowhere");
      expect(
        loadChoice({ url: "file:///etc/hosts", isTopFrame: false }, youtube, loaded),
      ).toBe("nowhere");
      expect(
        loadChoice({ url: "javascript:alert(1)", isTopFrame: false }, youtube, loaded),
      ).toBe("nowhere");
    }
  });
});
