import assert from "node:assert/strict";
import { test } from "node:test";

import request from "../fixtures/live-share-request.json" with { type: "json" };
import update from "../fixtures/live-share-update.json" with { type: "json" };
import send from "../fixtures/live-share-send-request.json" with { type: "json" };
import videoLinks from "../fixtures/live-video-links.json" with { type: "json" };
import videoRequest from "../fixtures/live-video-request.json" with { type: "json" };
import videoState from "../fixtures/live-video-state.json" with { type: "json" };
import view from "../fixtures/live-view.json" with { type: "json" };
import viewVideo from "../fixtures/live-view-video.json" with { type: "json" };
import {
  LIVE_AFTER_FINISH_S,
  LIVE_AUDIENCES,
  LIVE_RECIPIENTS_MAX,
  LIVE_LINK_LIFE_S,
  LIVE_PAGE,
  LIVE_POINT_EVERY_S,
  LIVE_POINTS_PER_UPDATE_MAX,
  type LiveShareRequest,
  type LiveShareSend,
  type LiveShareVideo,
  type LiveUpdate,
  type LiveVideoRequest,
  type LiveVideoState,
  type LiveView,
  RUN_ACTIVITIES,
} from "../src/index.ts";

// The same fixtures are checked by the API's test_live_shares.py (TASK-424,
// ADR-0352).

test("the example request is of an activity the API knows", () => {
  const body = request as LiveShareRequest;
  assert.ok((RUN_ACTIVITIES as readonly string[]).includes(body.activity));
});

test("the example update is within the limits", () => {
  const body = update as LiveUpdate;
  assert.ok(body.points.length <= LIVE_POINTS_PER_UPDATE_MAX);
  const times = body.points.map((p) => Date.parse(p.at));
  for (let i = 1; i < times.length; i++) {
    assert.ok(times[i] - times[i - 1] >= LIVE_POINT_EVERY_S * 1000);
  }
  assert.ok(["live", "paused", "finished"].includes(body.state));
});

test("the example view lists the points of the update, in seconds", () => {
  const body = view as LiveView;
  assert.equal(body.points.length, update.points.length);
  body.points.forEach(([lat, lon, t], i) => {
    assert.equal(lat, update.points[i].lat);
    assert.equal(lon, update.points[i].lon);
    assert.equal(t * 1000, Date.parse(update.points[i].at));
  });
  assert.equal(
    Date.parse(body.expires_at ?? "") - Date.parse(body.started_at ?? ""),
    LIVE_LINK_LIFE_S * 1000,
  );
});

test("the link's page is the site's, the token after the #", () => {
  assert.ok(LIVE_PAGE.startsWith("https://getmuw.app/"));
  assert.ok(LIVE_PAGE.endsWith("#"));
  assert.ok(LIVE_AFTER_FINISH_S < LIVE_LINK_LIFE_S);
});

test("the example send names people by public_id, within the limit", () => {
  const body = send as LiveShareSend;
  assert.ok(body.to.length >= 1 && body.to.length <= LIVE_RECIPIENTS_MAX);
  for (const id of body.to) {
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  }
  assert.equal(new Set(body.to).size, body.to.length);
});

test("a share is in nobody's Feed unless its owner says so", () => {
  const body = request as LiveShareRequest;
  assert.equal(body.audience_feed ?? "none", "none");
  assert.equal(body.heart_visible ?? false, false);
  assert.deepEqual([...LIVE_AUDIENCES], ["none", "followers", "everyone"]);
});

// The video of a live share (TASK-667 part B1, ADR-0486). The same fixtures
// are checked by the API's test_live_videos.py and test_live_video_link.py,
// and the link cases by the app's liveVideoLink.test.ts.

test("the view with a video is the example view and where its video is", () => {
  const { video, ...rest } = viewVideo as LiveView;
  assert.deepEqual(rest, view);
  assert.deepEqual(video, { platform: "youtube", id: "dQw4w9WgXcQ", mine: false });
});

test("the example link is one of the shared cases and reads as the state", () => {
  const asked = videoRequest as LiveVideoRequest;
  const state = videoState as LiveVideoState;
  const read = videoLinks.cases.find((c) => c.link === asked.url)?.video ?? null;
  assert.ok(read !== null);
  assert.deepEqual(state.video, { ...read, mine: true });
  assert.equal(state.adult_confirmed, asked.adult);
});

test("a link case keeps only the platform and an id that looks like one", () => {
  const looks: Record<LiveShareVideo["platform"], RegExp> = {
    youtube: /^[A-Za-z0-9_-]{11}$/,
    twitch: /^[a-z0-9][a-z0-9_]{3,24}$/,
  };
  const links = videoLinks.cases.map((c) => c.link);
  assert.ok(links.length >= 60);
  assert.equal(new Set(links).size, links.length);
  for (const { video } of videoLinks.cases) {
    if (video === null) {
      continue;
    }
    assert.deepEqual(Object.keys(video).sort(), ["id", "platform"]);
    assert.ok(video.platform === "youtube" || video.platform === "twitch");
    assert.match(video.id, looks[video.platform]);
  }
});
