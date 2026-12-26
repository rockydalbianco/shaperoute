/**
 * A live video on another platform, as MuW keeps it (TASK-667, ADR-0486
 * point 7): the platform and the id of the video or the name of the
 * channel. Never the link that was pasted: the player's address is built
 * from these, so no address of somebody's choice is ever opened.
 */
export type LiveVideo =
  { platform: "youtube"; videoId: string } | { platform: "twitch"; channel: string };

export type LiveVideoPlatform = LiveVideo["platform"];

/** The platforms' names: names, not translated. */
export const PLATFORM_NAME: Record<LiveVideoPlatform, string> = {
  youtube: "YouTube",
  twitch: "Twitch",
};

/**
 * A video of YouTube: eleven letters, digits, «-» or «_». Not the two names
 * of YouTube's own player that are as long as an id and sit where one does:
 * «/embed/live_stream» (the live of a channel) and «/embed/videoseries» (a
 * playlist) are not a video.
 */
export const YOUTUBE_VIDEO_ID = /^(?!live_stream$|videoseries$)[A-Za-z0-9_-]{11}$/;

/** A channel of Twitch, in small letters: 4 to 25 letters, digits or «_»,
 * not «_» first. */
export const TWITCH_CHANNEL = /^[a-z0-9][a-z0-9_]{3,24}$/;

/** The longest link read: a longer text is not a link to a video. */
export const MAX_LINK_LENGTH = 500;

const YOUTUBE_HOSTS: ReadonlySet<string> = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
]);
const YOUTUBE_SHORT_HOST = "youtu.be";
const TWITCH_HOSTS: ReadonlySet<string> = new Set([
  "twitch.tv",
  "www.twitch.tv",
  "m.twitch.tv",
]);

/** Pages of Twitch that sit where a channel's name does. */
const TWITCH_NOT_CHANNELS: ReadonlySet<string> = new Set([
  "directory",
  "downloads",
  "drops",
  "friends",
  "inventory",
  "jobs",
  "login",
  "moderator",
  "popout",
  "prime",
  "privacy",
  "search",
  "settings",
  "signup",
  "store",
  "subscriptions",
  "team",
  "turbo",
  "videos",
  "wallet",
]);

// «https://» or «http://» (or neither, as people type it), the host with no
// «user@» before it and no port after it, the path, the question, the rest.
const LINK = /^(?:https?:\/\/)?([^/?#@:\s]+)(\/[^?#\s]*)?(?:\?([^#\s]*))?(?:#\S*)?$/i;

function asked(query: string | undefined, name: string): string | null {
  for (const part of (query ?? "").split("&")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at) === name) {
      return part.slice(at + 1);
    }
  }
  return null;
}

function youtubeId(host: string, steps: string[], query: string | undefined) {
  if (host === YOUTUBE_SHORT_HOST) {
    return steps.length === 1 ? steps[0] : null;
  }
  if (steps.length === 1 && steps[0] === "watch") {
    return asked(query, "v");
  }
  if (steps.length === 2 && (steps[0] === "live" || steps[0] === "embed")) {
    return steps[1];
  }
  return null;
}

/**
 * The video a pasted link is about, or null when it is not a link to a
 * video of YouTube or to a channel of Twitch.
 *
 * Only `youtube.com`, `youtu.be` and `twitch.tv` (with «www.» or «m.»):
 * every other host is refused, as is a link with a user or a port in it.
 * The id must look like one (`YOUTUBE_VIDEO_ID`, `TWITCH_CHANNEL`), so that
 * nothing of the link but letters, digits, «-» and «_» ever gets into the
 * player's page. A channel of YouTube («/@name/live») is not taken: the
 * player wants the video's own link.
 */
export function liveVideoOf(link: string): LiveVideo | null {
  const text = link.trim();
  if (text.length === 0 || text.length > MAX_LINK_LENGTH) {
    return null;
  }
  const found = LINK.exec(text);
  if (found === null) {
    return null;
  }
  const host = found[1].toLowerCase();
  const steps = (found[2] ?? "").split("/").filter((step) => step.length > 0);
  if (YOUTUBE_HOSTS.has(host) || host === YOUTUBE_SHORT_HOST) {
    const videoId = youtubeId(host, steps, found[3]);
    return videoId !== null && YOUTUBE_VIDEO_ID.test(videoId)
      ? { platform: "youtube", videoId }
      : null;
  }
  if (TWITCH_HOSTS.has(host) && steps.length === 1) {
    const channel = steps[0].toLowerCase();
    return TWITCH_CHANNEL.test(channel) && !TWITCH_NOT_CHANNELS.has(channel)
      ? { platform: "twitch", channel }
      : null;
  }
  return null;
}

/**
 * The video's page on its own platform, for the button that opens it
 * outside MuW (ADR-0486 point 3, the way kept beside the player): built
 * from the id, never the pasted link. Null when the id is not one.
 */
export function liveVideoUrl(video: LiveVideo): string | null {
  if (video.platform === "youtube") {
    return YOUTUBE_VIDEO_ID.test(video.videoId)
      ? `https://www.youtube.com/watch?v=${video.videoId}`
      : null;
  }
  return TWITCH_CHANNEL.test(video.channel)
    ? `https://www.twitch.tv/${video.channel}`
    : null;
}
