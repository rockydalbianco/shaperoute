import post from "@shaperoute/shared-types/fixtures/match-post.json";

import { answers } from "../account/testing";
import { fetchMatchPost, isMatchPost } from "./matchPosts";

// TASK-552 part G1: the match of a post, GET /drawings/{id}/match.

const URL = "http://api";
const TOKEN = "the-token";
const options = (fetchFn: jest.Mock) => ({ fetchFn });
const INDOORS = { ...post, indoor: true, format: null, pitch: null, heat: null };

test("the example is a match of a post, outdoors and indoors", () => {
  expect(isMatchPost(post)).toBe(true);
  expect(isMatchPost(INDOORS)).toBe(true);
  expect(isMatchPost({ ...INDOORS, team: null, opponent: null, goals: [] })).toBe(true);
});

test.each([
  ["another sport", { activity: "golf" }],
  ["no indoor", { indoor: undefined }],
  ["a format of none", { format: "five" }],
  ["a score not whole", { score_us: 1.5 }],
  ["a minute of none", { goals: [0] }],
  ["a minute not whole", { goals: [12.5] }],
  ["no goals", { goals: undefined }],
  [
    "a pitch of three corners",
    { pitch: { ...post.pitch, corners: post.pitch.corners.slice(1) } },
  ],
  ["a pitch of no source", { pitch: { ...post.pitch, source: "gps" } }],
  ["a heat map of a zone less", { heat: post.heat.slice(1) }],
  ["a heat map below zero", { heat: post.heat.map(() => -1) }],
])("%s is not", (_name, changes) => {
  expect(isMatchPost({ ...post, ...changes })).toBe(false);
});

test("it is asked by the post's drawing, with the account's token", async () => {
  const fetchFn = answers({ status: 200, body: post });
  const outcome = await fetchMatchPost(URL, TOKEN, "a b", options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: post });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/drawings/a%20b/match");
  expect(init?.method).toBe("GET");
  expect((init?.headers as Record<string, string>).Authorization).toBe(
    `Bearer ${TOKEN}`,
  );
});

test("a post without its match answers 404", async () => {
  const fetchFn = answers({ status: 404, body: { error: { code: "http_error" } } });
  const outcome = await fetchMatchPost(URL, TOKEN, "d1", options(fetchFn));
  expect(outcome.kind).not.toBe("ok");
});
