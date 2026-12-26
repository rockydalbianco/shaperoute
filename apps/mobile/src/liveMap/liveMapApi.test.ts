import liveMap from "@shaperoute/shared-types/fixtures/live-map.json";
import liveMapPref from "@shaperoute/shared-types/fixtures/live-map-pref.json";
import shareRequest from "@shaperoute/shared-types/fixtures/live-map-share-request.json";

import { answers, apiError } from "../account/testing";
import {
  boxOf,
  fetchLiveMap,
  fetchLiveMapPref,
  isLiveMapDot,
  isLiveMapPref,
  isLiveMapView,
  type LiveMapApi,
  putLiveOnMap,
  saveLiveMapPref,
  takeLiveOffMap,
} from "./liveMapApi";
import { LIVE_MAP_ON } from "./liveMapOn";

// The Live map's requests (TASK-592 part D, ADR-0456): what the app reads of
// the API's answers, what it sends, and the box it asks for.

const TOKEN = "the-token";
const AUTH = { Authorization: `Bearer ${TOKEN}` };
const SHARE = "0b6f6d0e-6c1b-4f0e-9a51-7f3f0c9f2a11";
const TRENTO = { south: 46.03, west: 11.08, north: 46.1, east: 11.16 };

function api(fetchFn: jest.Mock): LiveMapApi {
  return {
    baseUrl: "http://api",
    token: TOKEN,
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
}

test("the Live map stays off in the app until it is turned on (part G)", () => {
  expect(LIVE_MAP_ON).toBe(false);
});

test("the examples of the API are what the app reads", () => {
  expect(isLiveMapView(liveMap)).toBe(true);
  expect(isLiveMapPref(liveMapPref)).toBe(true);
  expect(isLiveMapPref({ audience: "nobody", adult_confirmed: false })).toBe(true);
  expect(isLiveMapPref({ audience: "friends", adult_confirmed: false })).toBe(false);
  expect(isLiveMapPref({ audience: "everyone" })).toBe(false);
  expect(isLiveMapView({ dots: [], more: false })).toBe(true);
  expect(isLiveMapView({ dots: [] })).toBe(false);
});

test("a dot without a place, a known sport or a state is no dot", () => {
  const [dot] = liveMap.dots;
  expect(isLiveMapDot(dot)).toBe(true);
  expect(isLiveMapDot({ ...dot, lat: null })).toBe(false);
  expect(isLiveMapDot({ ...dot, lat: 91 })).toBe(false);
  expect(isLiveMapDot({ ...dot, lon: 181 })).toBe(false);
  expect(isLiveMapDot({ ...dot, activity: "teleporting" })).toBe(false);
  expect(isLiveMapDot({ ...dot, state: "finished" })).toBe(false);
  expect(isLiveMapDot({ ...dot, exact: "yes" })).toBe(false);
  expect(isLiveMapDot({ ...dot, person: { username: "x" } })).toBe(false);
  // The numbers may be missing, or null.
  const bare: Record<string, unknown> = { ...dot };
  delete bare.distance_m;
  delete bare.duration_s;
  expect(isLiveMapDot(bare)).toBe(true);
  expect(isLiveMapDot({ ...dot, distance_m: null, duration_s: null })).toBe(true);
  // One answer with one bad dot is no answer: nothing half-read is drawn.
  expect(isLiveMapView({ dots: [dot, { ...dot, lat: "46" }], more: false })).toBe(
    false,
  );
});

test("the choice is read, and saved with «I am 18 or older» only when said", async () => {
  const fetchFn = answers(
    { status: 200, body: { audience: "nobody", adult_confirmed: false } },
    { status: 200, body: { audience: "followers", adult_confirmed: false } },
    { status: 200, body: liveMapPref },
    { status: 422, body: apiError("invalid_request") },
  );
  expect(await fetchLiveMapPref(api(fetchFn))).toEqual({
    kind: "ok",
    value: { audience: "nobody", adult_confirmed: false },
  });
  await saveLiveMapPref(api(fetchFn), "followers");
  expect(await saveLiveMapPref(api(fetchFn), "everyone", true)).toEqual({
    kind: "ok",
    value: liveMapPref,
  });
  expect((await saveLiveMapPref(api(fetchFn), "everyone")).kind).toBe("api_error");

  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/me/live-map");
  expect(init).toMatchObject({ method: "GET", headers: AUTH });
  expect(fetchFn.mock.calls[1][1]).toMatchObject({ method: "PUT", headers: AUTH });
  expect(JSON.parse(fetchFn.mock.calls[1][1]?.body as string)).toEqual({
    audience: "followers",
  });
  expect(JSON.parse(fetchFn.mock.calls[2][1]?.body as string)).toEqual({
    audience: "everyone",
    adult: true,
  });
  expect(JSON.parse(fetchFn.mock.calls[3][1]?.body as string)).toEqual({
    audience: "everyone",
  });
});

test("a live goes on the map and off it by its id, with no body", async () => {
  const fetchFn = answers(
    { status: 204 },
    { status: 204 },
    { status: 422, body: apiError("invalid_request") },
    new Error("no network"),
  );
  expect(await putLiveOnMap(api(fetchFn), SHARE)).toEqual({ kind: "ok", value: null });
  expect(await takeLiveOffMap(api(fetchFn), SHARE)).toEqual({
    kind: "ok",
    value: null,
  });
  expect((await putLiveOnMap(api(fetchFn), SHARE)).kind).toBe("api_error");
  expect((await putLiveOnMap(api(fetchFn), SHARE)).kind).toBe("unreachable");

  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`http://api/me/live-shares/${SHARE}/map`);
  expect(init).toMatchObject({ method: "PUT", headers: AUTH });
  expect(init?.body).toBeUndefined();
  expect(fetchFn.mock.calls[1][1]).toMatchObject({ method: "DELETE", headers: AUTH });
});

test("the live the app made for the map is said to be so, any other is not", async () => {
  const fetchFn = answers({ status: 204 }, { status: 204 });
  await putLiveOnMap(api(fetchFn), SHARE, true);
  await putLiveOnMap(api(fetchFn), SHARE, false);
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`http://api/me/live-shares/${SHARE}/map`);
  expect(init).toMatchObject({ method: "PUT", headers: AUTH });
  expect(JSON.parse(init?.body as string)).toEqual(shareRequest);
  expect(fetchFn.mock.calls[1][1]?.body).toBeUndefined();
});

test("the map asks for the box on screen, and reads who is in it", async () => {
  const fetchFn = answers({ status: 200, body: liveMap });
  const answer = await fetchLiveMap(api(fetchFn), TRENTO);
  expect(answer).toEqual({ kind: "ok", value: liveMap });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/live-map?south=46.03&west=11.08&north=46.1&east=11.16");
  expect(init).toMatchObject({ method: "GET", headers: AUTH });
});

test("a sport the app does not know leaves out that dot, not the others", async () => {
  // A newer API with a sport this version has no name or colour for.
  const [first, second] = liveMap.dots;
  const unknown = { ...first, activity: "teleporting" };
  const fetchFn = answers({
    status: 200,
    body: { dots: [first, unknown, second], more: true },
  });
  expect(await fetchLiveMap(api(fetchFn), TRENTO)).toEqual({
    kind: "ok",
    value: { dots: [first, second], more: true },
  });
  // Alone on the map: nobody is drawn, and it is still an answer.
  const alone = answers({ status: 200, body: { dots: [unknown], more: false } });
  expect(await fetchLiveMap(api(alone), TRENTO)).toEqual({
    kind: "ok",
    value: { dots: [], more: false },
  });
});

test("a dot wrong in any other way is still no answer", async () => {
  const [first] = liveMap.dots;
  for (const bad of [
    { ...first, lat: "46.07" },
    { ...first, lat: 91 },
    { ...first, activity: 7 },
    { ...first, activity: null },
    { ...first, state: "finished" },
    { ...first, person: { username: "x" } },
    null,
  ]) {
    const fetchFn = answers({ status: 200, body: { dots: [first, bad], more: false } });
    expect(await fetchLiveMap(api(fetchFn), TRENTO)).toEqual({
      kind: "bad_answer",
      status: 200,
    });
  }
});

test("too many requests keep their wait, and nothing else is read", async () => {
  const fetchFn = answers({
    status: 429,
    body: apiError("rate_limited"),
    headers: { "Retry-After": "20" },
  });
  expect(await fetchLiveMap(api(fetchFn), TRENTO)).toMatchObject({
    kind: "api_error",
    retryAfterS: 20,
  });
});

test("the box is the one the API takes", () => {
  // As the map gives it, to about a metre.
  expect(
    boxOf({ south: 46.0300004, west: 11.0799996, north: 46.1, east: 11.16 }),
  ).toEqual(TRENTO);
  // Past the poles there is nothing.
  expect(boxOf({ south: -95, west: -10, north: 95, east: 10 })).toEqual({
    south: -90,
    west: -10,
    north: 90,
    east: 10,
  });
  // A map that shows the world more than once asks for all of it.
  expect(boxOf({ south: -60, west: -300, north: 70, east: 200 })).toEqual({
    south: -60,
    west: -180,
    north: 70,
    east: 180,
  });
  // Moved past the 180° meridian: a box across it, west greater than east.
  expect(boxOf({ south: -20, west: 170, north: -10, east: 190 })).toEqual({
    south: -20,
    west: 170,
    north: -10,
    east: -170,
  });
  expect(boxOf({ south: -20, west: -190, north: -10, east: -170 })).toEqual({
    south: -20,
    west: 170,
    north: -10,
    east: -170,
  });
});

test("what is no box asks the API nothing", () => {
  const fetchFn = answers();
  for (const box of [
    { south: 46.1, west: 11, north: 46.1, east: 11.2 },
    { south: 46.2, west: 11, north: 46.1, east: 11.2 },
    { south: 46, west: 11.2, north: 46.1, east: 11.2 },
    { south: Number.NaN, west: 11, north: 46.1, east: 11.2 },
    { south: 46, west: 11, north: Number.POSITIVE_INFINITY, east: 11.2 },
  ]) {
    expect(boxOf(box)).toBeNull();
    expect(fetchLiveMap(api(fetchFn), box)).toBeNull();
  }
  expect(fetchFn).not.toHaveBeenCalled();
});
