import {
  type LiveVideo,
  type LiveVideoPlatform,
  PLATFORM_NAME,
  TWITCH_CHANNEL,
  YOUTUBE_VIDEO_ID,
} from "./liveVideoLink";

/**
 * The page of the platform's own player, written here and shown in a
 * WebView (TASK-667 part A, ADR-0486 points 3 and 7). Nothing but the
 * player's frame is in it: no script of MuW, nothing of the account, and of
 * the pasted link only an id that looks like one.
 */

/** MuW's site: where Twitch's player is told it sits (`parent`). */
export const SITE_DOMAIN = "getmuw.app";

/**
 * The app's id in each store. YouTube wants a player inside an app to say
 * who shows it with the Referer «https://<the app's id>» (Required Minimum
 * Functionality, «API Client Identity», read on 2026-12-22); a WebView
 * sends none by itself, and takes it from the base address of a page
 * written by the app.
 */
export const APP_ID = {
  ios: "com.lppl1316.sgrava",
  android: "app.getmuw.android",
} as const;

export type PlayerOs = keyof typeof APP_ID;

/**
 * What the trial can turn, to learn what the platforms take:
 * - `youtubeIdentity`: who the page says it is to YouTube: the app's id (as
 *   YouTube writes), MuW's site, or nobody (no Referer at all);
 * - `youtubeNoCookie`: YouTube's player from `youtube-nocookie.com`, which
 *   leaves no cookie before the video is played;
 * - `twitchLayout`: Twitch asks 400×300 at least. `min400` lays the page
 *   out 400 wide and lets the phone fit it to the screen; `screen` gives
 *   the player the screen's own width, less than 400 on most phones;
 * - `frame`: `sandboxed` holds the player's frame to `FRAME_SANDBOX`;
 *   `open` leaves it as any frame is;
 * - `storage`: `private` lets nothing of what the player stores (cookies,
 *   its own data) stay on the phone once the page closes, on iPhone only
 *   (`privateStore`); `kept` leaves it in the app's WebView store.
 */
export type PlayerSetup = {
  youtubeIdentity: "app" | "site" | "none";
  youtubeNoCookie: boolean;
  twitchLayout: "min400" | "screen";
  frame: "sandboxed" | "open";
  storage: "private" | "kept";
};

export const PLAYER_SETUP: PlayerSetup = {
  youtubeIdentity: "app",
  youtubeNoCookie: true,
  twitchLayout: "min400",
  frame: "sandboxed",
  storage: "private",
};

/**
 * What the player's frame may do when it is sandboxed: run its scripts as
 * its own site, cast to another screen, and ask for a new window, which is
 * how «Watch on YouTube» comes to the gate (`loadChoice`) and leaves MuW.
 *
 * Never `allow-top-navigation`, nor its «by user activation» form: the
 * player cannot move the page it sits in, even where the gate is not asked
 * in time (Android lets an address load when the app has not answered
 * within 250 ms). Never `allow-popups-to-escape-sandbox`: a window the
 * player asks for is held as the player is.
 */
export const FRAME_SANDBOX = [
  "allow-scripts",
  "allow-same-origin",
  "allow-presentation",
  "allow-popups",
] as const;

/**
 * Whether the player's cookies and data go as its page closes. On iPhone
 * only: on Android the WebView's own «incognito» clears the cookies of
 * every WebView of the app, so it is never asked for there.
 */
export function privateStore(os: PlayerOs, setup: PlayerSetup = PLAYER_SETUP): boolean {
  return os === "ios" && setup.storage === "private";
}

export type PlayerPage = {
  html: string;
  /** Where the page says it is; null leaves the WebView's blank address. */
  baseUrl: string | null;
  /** The player's own address, the only one the page's frame opens. */
  playerUrl: string;
};

/** The smallest player each platform allows, in the page's pixels. */
export const PLAYER_MIN: Record<LiveVideoPlatform, { width: number; height: number }> =
  {
    youtube: { width: 200, height: 200 },
    twitch: { width: 400, height: 300 },
  };

const SITE_URL = `https://${SITE_DOMAIN}`;

/** A text inside an attribute's quotes. */
function quoted(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function youtubePlayer(videoId: string, setup: PlayerSetup): string {
  const host = setup.youtubeNoCookie ? "www.youtube-nocookie.com" : "www.youtube.com";
  // `playsinline=1`: the video stays in the page on an iPhone, with the
  // data and the chat under it; without, it takes the whole screen.
  return `https://${host}/embed/${videoId}?playsinline=1`;
}

function twitchPlayer(channel: string): string {
  // `parent` is the page's own domain, without «https://». No start by
  // itself: on a phone the video wants a touch anyway.
  return `https://player.twitch.tv/?channel=${channel}&parent=${SITE_DOMAIN}&autoplay=false`;
}

function youtubeBase(os: PlayerOs, setup: PlayerSetup): string | null {
  if (setup.youtubeIdentity === "none") {
    return null;
  }
  return setup.youtubeIdentity === "site" ? SITE_URL : `https://${APP_ID[os]}`;
}

/**
 * The player's page for `video`, or null when its id is not one: the id is
 * read again here, so that no text reaches the page by another way.
 *
 * `backdrop` is the colour behind the player, from the theme. The frame
 * fills the page; the size is the WebView's (`playerSize`).
 */
export function playerPage(
  video: LiveVideo,
  os: PlayerOs,
  backdrop: string,
  setup: PlayerSetup = PLAYER_SETUP,
): PlayerPage | null {
  let playerUrl: string;
  let baseUrl: string | null;
  let viewport = "width=device-width, initial-scale=1";
  if (video.platform === "youtube") {
    if (!YOUTUBE_VIDEO_ID.test(video.videoId)) {
      return null;
    }
    playerUrl = youtubePlayer(video.videoId, setup);
    baseUrl = youtubeBase(os, setup);
  } else {
    if (!TWITCH_CHANNEL.test(video.channel)) {
      return null;
    }
    playerUrl = twitchPlayer(video.channel);
    // Twitch checks `parent` against the page: always MuW's site.
    baseUrl = SITE_URL;
    if (setup.twitchLayout === "min400") {
      viewport = `width=${PLAYER_MIN.twitch.width}`;
    }
  }
  const sandbox =
    setup.frame === "sandboxed" ? ` sandbox="${quoted(FRAME_SANDBOX.join(" "))}"` : "";
  const html = [
    "<!DOCTYPE html>",
    '<html><head><meta charset="utf-8">',
    `<meta name="viewport" content="${quoted(viewport)}">`,
    // YouTube's own advice; never a policy that hides the Referer.
    '<meta name="referrer" content="strict-origin-when-cross-origin">',
    `<style>html,body{margin:0;height:100%;overflow:hidden;background:${quoted(backdrop)}}`,
    "iframe{display:block;width:100%;height:100%;border:0}</style>",
    "</head><body>",
    `<iframe src="${quoted(playerUrl)}" title="${quoted(PLATFORM_NAME[video.platform])}"`,
    sandbox,
    ' referrerpolicy="strict-origin-when-cross-origin"',
    ' allow="autoplay; encrypted-media; fullscreen; picture-in-picture"',
    " allowfullscreen></iframe>",
    "</body></html>",
  ].join("");
  return { html, baseUrl, playerUrl };
}

/**
 * The player's size on the screen, in points, `width` wide.
 *
 * YouTube: 16:9, never under its 200 of height. Twitch with `min400`: the
 * 400×300 page fitted to the width, so 4:3; with `screen`: 16:9, never
 * under its 300 of height.
 */
export function playerSize(
  platform: LiveVideoPlatform,
  width: number,
  setup: PlayerSetup = PLAYER_SETUP,
): { width: number; height: number } {
  const least = PLAYER_MIN[platform];
  if (platform === "twitch" && setup.twitchLayout === "min400") {
    return { width, height: Math.round((width * least.height) / least.width) };
  }
  return { width, height: Math.max(Math.round((width * 9) / 16), least.height) };
}

/** Whether a player this large on the screen, in points, is as large as
 * its platform asks. */
export function largeEnough(
  platform: LiveVideoPlatform,
  size: { width: number; height: number },
): boolean {
  const least = PLAYER_MIN[platform];
  return size.width >= least.width && size.height >= least.height;
}

/** The platforms' own sites, which a link in a player may open: outside. */
const OUTSIDE_HOSTS: ReadonlySet<string> = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "twitch.tv",
  "www.twitch.tv",
  "m.twitch.tv",
]);

/** The host of an «https://» address with no user and no port in it. */
function httpsHost(url: string): string | null {
  const found = /^https:\/\/([^/?#@:\s]+)(?:[/?#]|$)/i.exec(url);
  return found === null ? null : found[1].toLowerCase();
}

/** A frame with nothing in it yet, as a player makes before it fills it. */
const EMPTY_FRAMES: ReadonlySet<string> = new Set(["about:blank", "about:srcdoc"]);

export type LoadChoice = "inside" | "outside" | "nowhere";

/** Whether `url` is the address the page itself says it is at. */
export function isOwnAddress(url: string, page: PlayerPage): boolean {
  const own = page.baseUrl ?? "about:blank";
  return url === own || url === `${own}/`;
}

/**
 * What the WebView does with an address it is about to load:
 *
 * - the page itself is the only one the WebView shows: its own address
 *   loads `inside` once, as the WebView is given the page, and never
 *   again. `loaded` says the page is there already: a second load of the
 *   same address would be a real one («https://getmuw.app» is MuW's site,
 *   and a player could send the WebView there);
 * - a link of the player to YouTube's or Twitch's own site («Watch on
 *   YouTube») opens `outside`, in the phone's browser or the platform's
 *   app, as the platforms want their links to work;
 * - every other address goes `nowhere`;
 * - a frame inside the page (`isTopFrame` false, told by iOS alone) is the
 *   player and what the player itself loads: «https://» only, and the
 *   empty frames a player starts from.
 *
 * Android tells no frame and does not ask about the page it is given: there
 * every address is taken as the page's, and `loaded` is true from the start.
 */
export function loadChoice(
  request: { url: string; isTopFrame?: boolean },
  page: PlayerPage,
  loaded: boolean,
): LoadChoice {
  const host = httpsHost(request.url);
  if (request.isTopFrame === false) {
    return host !== null || EMPTY_FRAMES.has(request.url) ? "inside" : "nowhere";
  }
  if (isOwnAddress(request.url, page)) {
    return loaded ? "nowhere" : "inside";
  }
  return host !== null && OUTSIDE_HOSTS.has(host) ? "outside" : "nowhere";
}
