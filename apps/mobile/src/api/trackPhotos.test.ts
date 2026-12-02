import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";

import { answers } from "../account/testing";
import { fetchTrackPhotos, isTrackPhotosSwitch, saveTrackPhotos } from "./trackPhotos";

// «Photos of my activities» (TASK-525 part A, ADR-0422): the switch as the
// API keeps it, read and turned with the session token.

const URL = "http://api";
const TOKEN = (session as Session).token;

test("the switch is read with the session token", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: { track_photos: true } });
  const outcome = await fetchTrackPhotos(URL, TOKEN, { fetchFn, key: null });
  expect(outcome).toMatchObject({ kind: "ok", value: { track_photos: true } });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/me/track-photos`);
  expect(init).toMatchObject({
    method: "GET",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("it is turned with one thing in the body", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: { track_photos: false } });
  const outcome = await saveTrackPhotos(URL, TOKEN, false, { fetchFn, key: null });
  expect(outcome).toMatchObject({ kind: "ok", value: { track_photos: false } });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/me/track-photos`);
  expect(init.method).toBe("PUT");
  expect(JSON.parse(init.body)).toEqual({ track_photos: false });
});

test("an API older than the switch answers 404, said as such", async () => {
  const fetchFn: jest.Mock = answers({ status: 404, body: { detail: "Not Found" } });
  const outcome = await fetchTrackPhotos(URL, TOKEN, { fetchFn, key: null });
  expect(outcome.kind).not.toBe("ok");
});

test("an answer that is not the switch is not taken for one", () => {
  expect(isTrackPhotosSwitch({ track_photos: false })).toBe(true);
  expect(isTrackPhotosSwitch({ track_photos: "yes" })).toBe(false);
  expect(isTrackPhotosSwitch({ post_links: true })).toBe(false);
  expect(isTrackPhotosSwitch(null)).toBe(false);
});
