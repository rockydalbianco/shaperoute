import post from "@shaperoute/shared-types/fixtures/court-match-post.json";

import { answers } from "../account/testing";
import {
  fetchCourtMatchPost,
  isCourtMatchPost,
  sayingCourtHeat,
} from "./courtMatchPosts";
import { READS_HEADER, readsHeaders } from "./reads";

// TASK-552 part L: the match of a basketball, tennis or padel post,
// GET /drawings/{id}/court-match.

const URL = "http://api";
const TOKEN = "the-token";
const options = (fetchFn: jest.Mock) => ({ fetchFn });
const { court: _court, heat: _heat, ...WITHOUT_COURT } = post;
const BASKETBALL = {
  ...WITHOUT_COURT,
  activity: "basketball",
  indoor: true,
  format: null,
  score_us: 58,
  score_them: 52,
  sets: null,
  points: 8,
};

test("the example is a match of a post, of tennis and of basketball", () => {
  expect(isCourtMatchPost(post)).toBe(true);
  expect(isCourtMatchPost(BASKETBALL)).toBe(true);
  expect(isCourtMatchPost(WITHOUT_COURT)).toBe(true);
  // A court kept without its heat map, of padel too.
  expect(isCourtMatchPost({ ...post, heat: undefined })).toBe(true);
  expect(
    isCourtMatchPost({ ...post, activity: "padel", format: null, heat: undefined }),
  ).toBe(true);
  expect(isCourtMatchPost({ ...WITHOUT_COURT, activity: "padel", format: null })).toBe(
    true,
  );
  expect(isCourtMatchPost({ ...BASKETBALL, team: null, opponent: null })).toBe(true);
});

test.each([
  ["football", { activity: "football" }],
  ["golf", { activity: "golf" }],
  ["no indoor", { indoor: undefined }],
  ["a format of none", { format: "mixed" }],
  ["a score not whole", { score_us: 1.5 }],
  ["a score below zero", { score_them: -1 }],
  ["a set of no games", { sets: [{ us: 6 }] }],
  ["a set below zero", { sets: [{ us: -1, them: 6 }] }],
  ["sets not a list", { sets: { us: 6, them: 4 } }],
  ["points not whole", { points: 2.5 }],
  ["no points", { points: undefined }],
  ["a heat map without its court", { court: undefined }],
  ["a heat map of a zone less", { heat: post.heat.slice(1) }],
  ["a heat map below zero", { heat: post.heat.map(() => -1) }],
  [
    "a court of three corners",
    { court: { ...post.court, corners: post.court.corners.slice(1) } },
  ],
  ["a court of no source", { court: { ...post.court, source: "gps" } }],
  ["a heat map of padel", { activity: "padel", format: null }],
])("%s is not", (_name, changes) => {
  expect(isCourtMatchPost({ ...post, ...changes })).toBe(false);
});

test("it is asked by the post's drawing, with the account's token", async () => {
  const fetchFn = answers({ status: 200, body: post });
  const outcome = await fetchCourtMatchPost(URL, TOKEN, "a b", options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: post });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/drawings/a%20b/court-match");
  expect(init?.method).toBe("GET");
  expect((init?.headers as Record<string, string>).Authorization).toBe(
    `Bearer ${TOKEN}`,
  );
});

test("it says court_heat, after what the app reads", async () => {
  const fetchFn = answers({ status: 200, body: post });
  await fetchCourtMatchPost(URL, TOKEN, "d1", options(fetchFn));
  const said = (fetchFn.mock.calls[0][1]?.headers as Record<string, string>)[
    READS_HEADER
  ];
  expect(said).toBe(`${readsHeaders()[READS_HEADER]},court_heat`);
});

test("court_heat alone when nothing else is said", async () => {
  const fetchFn = jest.fn().mockResolvedValue(new Response("{}"));
  await sayingCourtHeat(fetchFn)("http://api/x", { method: "GET" });
  expect(fetchFn.mock.calls[0][1].headers).toEqual({ [READS_HEADER]: "court_heat" });
});

test("a post without its match answers 404", async () => {
  const fetchFn = answers({ status: 404, body: { error: { code: "http_error" } } });
  const outcome = await fetchCourtMatchPost(URL, TOKEN, "d1", options(fetchFn));
  expect(outcome.kind).not.toBe("ok");
});
