/**
 * A «Prevention» routine done as a post (TASK-634 part D, ADR-0481): the
 * call of docs/API.md «Prevention posts», and the post kept on the phone
 * until the API has it.
 */
import myPost from "@shaperoute/shared-types/fixtures/my-prevention-post.json";
import request from "@shaperoute/shared-types/fixtures/prevention-post-request.json";
import type { MyPreventionPost, PreventionPostRequest } from "@shaperoute/shared-types";

import { answers, apiError } from "../account/testing";
import {
  isMyPreventionPost,
  isPreventionDone,
  keepPreventionPost,
  loadPreventionPosts,
  MAX_PREVENTION_POSTS_WAITING,
  savePreventionPost,
  sendWaitingPreventionPosts,
} from "./preventionPosts";

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const URL = "http://api";
const TOKEN = "the-token";
const OWNER = 7;
const KEY = "pv4n8s2k7d1q";
const REQUEST = request as PreventionPostRequest;
const POST = myPost as MyPreventionPost;
const via = (fetchFn: jest.Mock) => ({ fetchFn: fetchFn as unknown as typeof fetch });

beforeEach(() => {
  files.clear();
});

test("the API's example is what the app reads; nothing else passes", () => {
  expect(isMyPreventionPost(POST)).toBe(true);
  expect(isMyPreventionPost({ ...POST, visibility: "only_me" })).toBe(false);
  const done = POST.prevention;
  expect(isPreventionDone(done)).toBe(true);
  expect(isPreventionDone({ ...done, zone: "neck" })).toBe(false);
  expect(isPreventionDone({ ...done, minutes: 0 })).toBe(false);
  expect(isPreventionDone({ ...done, minutes: 61 })).toBe(false);
  expect(isPreventionDone({ ...done, exercises: [] })).toBe(false);
  expect(isPreventionDone({ ...done, exercises: ["with space"] })).toBe(false);
  expect(isPreventionDone(null)).toBe(false);
});

test("it posts a routine by the phone's key", async () => {
  const saving = answers({ status: 200, body: POST });
  expect(
    await savePreventionPost(URL, TOKEN, KEY, REQUEST, { ...via(saving), key: null }),
  ).toEqual({ kind: "ok", value: POST });
  const [url, init] = saving.mock.calls[0];
  expect(String(url)).toBe(`${URL}/me/prevention-posts/${KEY}`);
  expect(init?.method).toBe("PUT");
  expect(JSON.parse(String(init?.body))).toEqual(REQUEST);
});

test("without a network it waits on the phone and goes later, once", async () => {
  expect(keepPreventionPost(OWNER, KEY, REQUEST, 1000)).toBe("kept");
  const offline = answers(new TypeError("Network request failed"));
  expect(await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(offline))).toEqual({
    sent: false,
    stopped: true,
  });
  expect(loadPreventionPosts()).toMatchObject([{ owner: OWNER, key: KEY }]);

  const online = answers({ status: 200, body: POST });
  expect(await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(online))).toEqual({
    sent: true,
    stopped: false,
  });
  // On the API: it leaves the file, and nothing is sent again.
  expect(loadPreventionPosts()).toEqual([]);
  const none = answers();
  await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(none));
  expect(none).not.toHaveBeenCalled();
});

test("only the account's own posts go, the oldest first", async () => {
  keepPreventionPost(OWNER, "second", REQUEST, 2000);
  keepPreventionPost(OWNER, "first", REQUEST, 1000);
  keepPreventionPost(8, "other", REQUEST, 500);
  const online = answers({ status: 200, body: POST }, { status: 200, body: POST });
  await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(online));
  expect(online.mock.calls.map(([url]) => String(url).split("/").pop())).toEqual([
    "first",
    "second",
  ]);
  expect(loadPreventionPosts()).toMatchObject([{ owner: 8, key: "other" }]);
});

test("a post the API refuses is not sent again, and the next still goes", async () => {
  keepPreventionPost(OWNER, "taken", REQUEST, 1000);
  keepPreventionPost(OWNER, "good", REQUEST, 2000);
  const online = answers(
    { status: 409, body: apiError("key_taken") },
    { status: 200, body: POST },
  );
  expect(await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(online))).toEqual({
    sent: true,
    stopped: false,
  });
  expect(loadPreventionPosts()).toMatchObject([{ key: "taken", refused: "key_taken" }]);
  const again = answers();
  await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(again));
  expect(again).not.toHaveBeenCalled();
});

test("an API without the route yet keeps every post waiting, then they go", async () => {
  keepPreventionPost(OWNER, "first", REQUEST, 1000);
  keepPreventionPost(OWNER, "second", REQUEST, 2000);
  // An app newer than the API: what it says of a path it does not know.
  const older = answers({ status: 404, body: apiError("http_error", "Not Found") });
  expect(await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(older))).toEqual({
    sent: false,
    stopped: true,
  });
  // One question is enough: the next post would fare no better.
  expect(older).toHaveBeenCalledTimes(1);
  expect(loadPreventionPosts().map((one) => one.refused)).toEqual([
    undefined,
    undefined,
  ]);

  const updated = answers({ status: 200, body: POST }, { status: 200, body: POST });
  expect(await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(updated))).toEqual({
    sent: true,
    stopped: false,
  });
  expect(loadPreventionPosts()).toEqual([]);
});

test("the same code with other words is a refusal: a key already taken", async () => {
  keepPreventionPost(OWNER, KEY, REQUEST, 1000);
  const taken = answers({
    status: 409,
    body: apiError("http_error", "Another post of yours has this key."),
  });
  expect(await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(taken))).toEqual({
    sent: false,
    stopped: false,
  });
  expect(loadPreventionPosts()).toMatchObject([{ key: KEY, refused: "http_error" }]);
});

test.each([
  ["a proxy's 404", 404],
  ["the page of a public Wi-Fi", 200],
])("%s is not the API's word: the post waits, the next goes", async (_, status) => {
  keepPreventionPost(OWNER, "first", REQUEST, 1000);
  keepPreventionPost(OWNER, "second", REQUEST, 2000);
  const page = answers({ status, body: "a page" }, { status: 200, body: POST });
  expect(await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(page))).toEqual({
    sent: true,
    stopped: false,
  });
  expect(loadPreventionPosts()).toMatchObject([{ key: "first" }]);
  expect(loadPreventionPosts()[0].refused).toBeUndefined();
});

test("a session that ended keeps the post waiting", async () => {
  keepPreventionPost(OWNER, KEY, REQUEST, 1000);
  const ended = answers({ status: 401, body: apiError("session_expired") });
  expect(await sendWaitingPreventionPosts(URL, TOKEN, OWNER, via(ended))).toEqual({
    sent: false,
    stopped: true,
  });
  expect(loadPreventionPosts()).toHaveLength(1);
  expect(loadPreventionPosts()[0].refused).toBeUndefined();
});

test("too many waiting: the next is not kept", () => {
  for (let i = 0; i < MAX_PREVENTION_POSTS_WAITING; i += 1) {
    expect(keepPreventionPost(OWNER, `k${i}`, REQUEST, i)).toBe("kept");
  }
  expect(keepPreventionPost(OWNER, "one-more", REQUEST, 99)).toBe("full");
});
