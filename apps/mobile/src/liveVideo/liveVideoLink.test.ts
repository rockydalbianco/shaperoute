/**
 * From a pasted link to the video MuW keeps (TASK-667 part A): only
 * YouTube's and Twitch's own hosts, only an id that looks like one, and the
 * address of the button that opens it outside built from that id.
 */
import shared from "@shaperoute/shared-types/fixtures/live-video-links.json";

import {
  liveVideoOf,
  liveVideoUrl,
  MAX_LINK_LENGTH,
  YOUTUBE_VIDEO_ID,
  type LiveVideo,
} from "./liveVideoLink";

const ID = "dQw4w9WgXcQ";
const YOUTUBE: LiveVideo = { platform: "youtube", videoId: ID };

test.each([
  `https://www.youtube.com/watch?v=${ID}`,
  `https://youtube.com/watch?v=${ID}`,
  `https://m.youtube.com/watch?v=${ID}`,
  `https://www.youtube.com/watch?feature=share&v=${ID}&t=42s`,
  `https://youtu.be/${ID}`,
  `https://youtu.be/${ID}?si=AbCdEf123`,
  `https://www.youtube.com/live/${ID}`,
  `https://youtube.com/live/${ID}?si=AbCdEf123`,
  `https://www.youtube.com/embed/${ID}`,
  `http://www.youtube.com/watch?v=${ID}`,
  `youtube.com/watch?v=${ID}`,
  `HTTPS://WWW.YouTube.com/watch?v=${ID}`,
  `  https://youtu.be/${ID}\n`,
  `https://www.youtube.com/watch?v=${ID}#t=10`,
])("a video of YouTube: %s", (link) => {
  expect(liveVideoOf(link)).toEqual(YOUTUBE);
});

test.each([
  ["https://www.twitch.tv/muw_live", "muw_live"],
  ["https://twitch.tv/muw_live", "muw_live"],
  ["https://m.twitch.tv/muw_live", "muw_live"],
  ["https://www.twitch.tv/muw_live/", "muw_live"],
  ["https://www.twitch.tv/MuW_Live?sr=a", "muw_live"],
  ["twitch.tv/muw_live", "muw_live"],
])("a channel of Twitch: %s", (link, channel) => {
  expect(liveVideoOf(link)).toEqual({ platform: "twitch", channel });
});

test.each([
  "",
  "   ",
  "hello",
  // Other hosts, and hosts dressed as the two.
  `https://vimeo.com/${ID}`,
  `https://www.youtube.com.evil.example/watch?v=${ID}`,
  `https://evil.example/www.youtube.com/watch?v=${ID}`,
  `https://evil.example/?u=https://youtu.be/${ID}`,
  `https://youtube.com@evil.example/watch?v=${ID}`,
  `https://www.youtube.com:8080/watch?v=${ID}`,
  `https://notyoutube.com/watch?v=${ID}`,
  `https://www.youtube-nocookie.com/embed/${ID}`,
  `https://music.youtube.com/watch?v=${ID}`,
  "https://player.twitch.tv/?channel=muw_live",
  "https://clips.twitch.tv/muw_live",
  "https://twitch.tv.evil.example/muw_live",
  // Other ways to write an address.
  `javascript:alert(1)//youtu.be/${ID}`,
  `file:///youtu.be/${ID}`,
  `data:text/html,https://youtu.be/${ID}`,
  `ftp://youtu.be/${ID}`,
  `https://youtu.be/${ID} https://evil.example`,
  // Not a video, or an id that is not one.
  "https://www.youtube.com/",
  "https://www.youtube.com/@muw/live",
  "https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv/live",
  "https://www.youtube.com/playlist?list=PL1234567890",
  `https://www.youtube.com/shorts/${ID}`,
  "https://www.youtube.com/watch",
  "https://www.youtube.com/watch?v=",
  "https://www.youtube.com/watch?v=short",
  `https://www.youtube.com/watch?v=${ID}x`,
  `https://www.youtube.com/watch?vv=${ID}`,
  'https://youtu.be/abc"onload="x',
  "https://youtu.be/%3Cscript%3E",
  `https://youtu.be/${ID}/more`,
  "https://www.twitch.tv/",
  "https://www.twitch.tv/videos/123456789",
  "https://www.twitch.tv/directory",
  "https://www.twitch.tv/settings",
  "https://www.twitch.tv/muw_live/clip/Abc",
  "https://www.twitch.tv/muw_live/videos",
  "https://www.twitch.tv/abc",
  "https://www.twitch.tv/_muw_live",
  "https://www.twitch.tv/muw-live",
  `https://www.twitch.tv/${"a".repeat(26)}`,
  'https://www.twitch.tv/muw"x',
])("refused: %s", (link) => {
  expect(liveVideoOf(link)).toBeNull();
});

/**
 * The cases the server reads too (TASK-667 part B1,
 * services/api/tests/test_live_video_link.py): the link the owner pastes is
 * read here before it is sent and there before it is kept, and the two agree
 * on every one.
 */
const SHARED: [string, { platform: string; id: string } | null][] = shared.cases.map(
  (c) => [c.link, c.video],
);

test.each(SHARED)("the server's reader agrees on %j", (link, video) => {
  const read = liveVideoOf(link);
  const kept =
    read === null
      ? null
      : {
          platform: read.platform,
          id: read.platform === "youtube" ? read.videoId : read.channel,
        };
  expect(kept).toEqual(video);
});

test("the shared cases are many, of both platforms and of neither", () => {
  expect(SHARED.length).toBeGreaterThanOrEqual(60);
  for (const platform of ["youtube", "twitch"]) {
    expect(SHARED.some(([, video]) => video?.platform === platform)).toBe(true);
  }
  expect(SHARED.some(([, video]) => video === null)).toBe(true);
});

test.each(["live_stream", "videoseries"])(
  "YouTube's player of a channel or of a playlist is not a video: %s",
  (name) => {
    // As long as an id, and where one sits.
    expect(name).toHaveLength(11);
    expect(YOUTUBE_VIDEO_ID.test(name)).toBe(false);
    expect(liveVideoOf(`https://www.youtube.com/embed/${name}`)).toBeNull();
    expect(liveVideoOf(`https://youtu.be/${name}`)).toBeNull();
    expect(liveVideoUrl({ platform: "youtube", videoId: name })).toBeNull();
  },
);

test("a text longer than a link is not read", () => {
  const long = `https://youtu.be/${ID}?si=${"a".repeat(MAX_LINK_LENGTH)}`;
  expect(liveVideoOf(long)).toBeNull();
});

test("the page outside MuW is built from the id, on the platform's own site", () => {
  expect(liveVideoUrl(YOUTUBE)).toBe(`https://www.youtube.com/watch?v=${ID}`);
  expect(liveVideoUrl({ platform: "twitch", channel: "muw_live" })).toBe(
    "https://www.twitch.tv/muw_live",
  );
});

test("no page outside for an id that is not one", () => {
  expect(liveVideoUrl({ platform: "youtube", videoId: "x&list=evil" })).toBeNull();
  expect(liveVideoUrl({ platform: "twitch", channel: "../evil" })).toBeNull();
});
