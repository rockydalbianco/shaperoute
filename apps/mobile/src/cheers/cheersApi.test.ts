import pref from "@shaperoute/shared-types/fixtures/live-cheer-pref.json";
import request from "@shaperoute/shared-types/fixtures/live-cheer-request.json";
import sent from "@shaperoute/shared-types/fixtures/live-cheer-sent.json";
import cheers from "@shaperoute/shared-types/fixtures/live-cheers.json";

import { answers, apiError } from "../account/testing";
import {
  type CheersApi,
  isLiveCheerPref,
  isLiveCheers,
  isLiveCheerSent,
  muteCheers,
  readCheerPref,
  readCheers,
  saveCheerPref,
  sayThanks,
  sendCheer,
} from "./cheersApi";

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

// Who is active (part E2): the cheers of the live, «Mute cheers», «Say
// thanks» and the switch of «Settings».

const SHARE = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

test("the examples of the cheers and of the switch are what the app reads", () => {
  expect(isLiveCheers(cheers)).toBe(true);
  expect(isLiveCheers({ ...cheers, people: -1 })).toBe(false);
  expect(isLiveCheers({ ...cheers, people: 1.5 })).toBe(false);
  expect(
    isLiveCheers({ ...cheers, cheers: [{ ...cheers.cheers[0], cheer: "boo" }] }),
  ).toBe(false);
  expect(isLiveCheers({ cheers: [], people: 0, muted: false })).toBe(false);
  expect(isLiveCheerPref(pref)).toBe(true);
  expect(isLiveCheerPref({ muted: "no" })).toBe(false);
});

test("the cheers are read after the last one, with the token", async () => {
  const fetchFn = answers({ status: 200, body: cheers }, { status: 200, body: cheers });
  expect(await readCheers(api(fetchFn), SHARE, null)).toEqual({
    kind: "ok",
    value: cheers,
  });
  await readCheers(api(fetchFn), SHARE, "a/b");
  expect(fetchFn.mock.calls.map(([url]) => url)).toEqual([
    `http://api/me/live-shares/${SHARE}/cheers`,
    `http://api/me/live-shares/${SHARE}/cheers?after=a%2Fb`,
  ]);
  expect(fetchFn.mock.calls[0][1]).toMatchObject({
    method: "GET",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("mute, unmute and thanks are empty answers", async () => {
  const fetchFn = answers(
    { status: 204 },
    { status: 204 },
    { status: 204 },
    { status: 404, body: apiError("http_error") },
  );
  expect(await muteCheers(api(fetchFn), SHARE, true)).toEqual({
    kind: "ok",
    value: null,
  });
  expect(await muteCheers(api(fetchFn), SHARE, false)).toEqual({
    kind: "ok",
    value: null,
  });
  expect(await sayThanks(api(fetchFn), SHARE)).toEqual({ kind: "ok", value: null });
  expect((await sayThanks(api(fetchFn), SHARE)).kind).toBe("api_error");
  expect(fetchFn.mock.calls.map(([url, init]) => `${init?.method} ${url}`)).toEqual([
    `PUT http://api/me/live-shares/${SHARE}/cheers/mute`,
    `DELETE http://api/me/live-shares/${SHARE}/cheers/mute`,
    `POST http://api/me/live-shares/${SHARE}/cheers/thanks`,
    `POST http://api/me/live-shares/${SHARE}/cheers/thanks`,
  ]);
});

test("the switch of «Settings» is read and saved", async () => {
  const fetchFn = answers(
    { status: 200, body: pref },
    { status: 200, body: { muted: true } },
  );
  expect(await readCheerPref(api(fetchFn))).toEqual({ kind: "ok", value: pref });
  expect(await saveCheerPref(api(fetchFn), true)).toEqual({
    kind: "ok",
    value: { muted: true },
  });
  const [url, init] = fetchFn.mock.calls[1];
  expect(url).toBe("http://api/me/live-cheers");
  expect(init?.method).toBe("PUT");
  expect(JSON.parse(String(init?.body))).toEqual({ muted: true });
});
