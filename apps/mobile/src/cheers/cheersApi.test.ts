import request from "@shaperoute/shared-types/fixtures/live-cheer-request.json";
import sent from "@shaperoute/shared-types/fixtures/live-cheer-sent.json";

import { answers, apiError } from "../account/testing";
import { type CheersApi, isLiveCheerSent, sendCheer } from "./cheersApi";

// A cheer from who watches (TASK-592 part E1, ADR-0456): what the app sends
// and what it reads of the answer.

const TOKEN = "the-token";
const PERSON = "7d1c2a9e-1111-4c2b-9f00-2a3b4c5d6e7f";

function api(fetchFn: jest.Mock): CheersApi {
  return {
    baseUrl: "http://api",
    token: TOKEN,
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
}

test("the examples of the API are what the app sends and reads", () => {
  expect(isLiveCheerSent(sent)).toBe(true);
  expect(isLiveCheerSent({ ...sent, cheer: "boo" })).toBe(false);
  expect(isLiveCheerSent({ ...sent, again_at: "soon" })).toBe(false);
  expect(isLiveCheerSent({ cheer: "go" })).toBe(false);
});

test("a cheer goes to the person, one of the four, with the token", async () => {
  const fetchFn = answers({ status: 201, body: sent });
  expect(await sendCheer(api(fetchFn), PERSON, "bravo")).toEqual({
    kind: "ok",
    value: sent,
  });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`http://api/users/${PERSON}/live-cheers`);
  expect(init).toMatchObject({
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  expect(JSON.parse(String(init?.body))).toEqual(request);
});

test("too soon says when, nobody to cheer and no network say so", async () => {
  const fetchFn = answers(
    {
      status: 429,
      body: apiError("too_many_requests"),
      headers: { "Retry-After": "240" },
    },
    { status: 404, body: apiError("http_error") },
    new TypeError("Network request failed"),
  );
  const soon = await sendCheer(api(fetchFn), PERSON, "go");
  expect(soon).toMatchObject({ kind: "api_error", retryAfterS: 240 });
  expect(await sendCheer(api(fetchFn), PERSON, "clap")).toMatchObject({
    kind: "api_error",
    code: "http_error",
  });
  expect((await sendCheer(api(fetchFn), PERSON, "fire")).kind).toBe("unreachable");
});
