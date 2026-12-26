/**
 * The video of a live share on the API (TASK-667 part B; docs/API.md «Il
 * video di una live»): the bodies of the shared fixtures, the paths, and
 * what the player is ever given.
 */
import request from "@shaperoute/shared-types/fixtures/live-video-request.json";
import state from "@shaperoute/shared-types/fixtures/live-video-state.json";
import view from "@shaperoute/shared-types/fixtures/live-view-video.json";

import { answers } from "../account/testing";
import {
  fetchLiveVideo,
  isVideoState,
  putLiveVideo,
  removeLiveVideo,
  videoFrom,
} from "./liveVideoApi";

const API = "http://api";
const SHARE = "0f8e2c1a-7d3b-4c55-9a10-3b2f6e1d4c77";

function options(fetchFn: ReturnType<typeof answers>) {
  return {
    baseUrl: API,
    token: "tok",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: "k",
  };
}

test("the owner's sheet reads the video and the word about the age", async () => {
  const fetchFn = answers({ status: 200, body: state });
  const answer = await fetchLiveVideo(options(fetchFn), SHARE);
  expect(answer).toEqual({ kind: "ok", value: state });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${API}/me/live-shares/${SHARE}/video`);
  expect(init?.method).toBe("GET");
  expect(init?.headers).toMatchObject({
    Authorization: "Bearer tok",
    "X-API-Key": "k",
  });
});

test("the link goes as the fixture's body, with the word said now", async () => {
  const fetchFn = answers({ status: 200, body: state });
  const answer = await putLiveVideo(options(fetchFn), SHARE, request.url, true);
  expect(answer).toEqual({ kind: "ok", value: state });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${API}/me/live-shares/${SHARE}/video`);
  expect(init?.method).toBe("PUT");
  expect(JSON.parse(String(init?.body))).toEqual(request);
});

test("an account that said it before sends the link alone", async () => {
  const fetchFn = answers({ status: 200, body: state });
  await putLiveVideo(options(fetchFn), SHARE, request.url, false);
  expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({
    url: request.url,
  });
});

test("a link the server does not take is «rejected», an ended share «ended»", async () => {
  expect(
    await putLiveVideo(options(answers({ status: 422 })), SHARE, "x", false),
  ).toEqual({ kind: "rejected", status: 422 });
  expect(
    await putLiveVideo(options(answers({ status: 410 })), SHARE, request.url, false),
  ).toEqual({ kind: "ended" });
  expect(
    await putLiveVideo(options(answers({ status: 429 })), SHARE, request.url, false),
  ).toEqual({ kind: "retry", status: 429 });
});

test("taking the video off is a DELETE, answered 204", async () => {
  const fetchFn = answers({ status: 204 });
  expect(await removeLiveVideo(options(fetchFn), SHARE)).toEqual({
    kind: "ok",
    value: null,
  });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${API}/me/live-shares/${SHARE}/video`);
  expect(init?.method).toBe("DELETE");
});

test("the player takes the fixtures' video", () => {
  expect(videoFrom(view.video)).toEqual({
    platform: view.video.platform,
    videoId: view.video.id,
  });
  expect(videoFrom(state.video)).toEqual({
    platform: "youtube",
    videoId: state.video.id,
  });
  expect(videoFrom({ platform: "twitch", id: "muw_live" })).toEqual({
    platform: "twitch",
    channel: "muw_live",
  });
});

test.each([
  null,
  undefined,
  "dQw4w9WgXcQ",
  {},
  { platform: "youtube" },
  { platform: "youtube", id: 7 },
  { platform: "youtube", id: "short" },
  { platform: "youtube", id: "live_stream" },
  { platform: "youtube", id: 'dQw4w9WgXc"' },
  { platform: "youtube", id: "dQw4w9WgXcQ?x=1" },
  { platform: "twitch", id: "Muw_Live" },
  { platform: "twitch", id: "a/b" },
  { platform: "vimeo", id: "dQw4w9WgXcQ" },
])("anything else is no video: %j", (value) => {
  expect(videoFrom(value)).toBeNull();
});

test("an answer that is not the state is not taken", async () => {
  expect(isVideoState(state)).toBe(true);
  expect(isVideoState({ video: null, adult_confirmed: false })).toBe(true);
  expect(isVideoState({ video: null })).toBe(false);
  expect(
    isVideoState({ video: { platform: "x", id: "y" }, adult_confirmed: true }),
  ).toBe(false);
  const fetchFn = answers({ status: 200, body: { video: "no" } });
  expect(await fetchLiveVideo(options(fetchFn), SHARE)).toEqual({
    kind: "retry",
    status: 200,
  });
});
