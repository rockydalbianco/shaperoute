import drawingGallery from "@shaperoute/shared-types/fixtures/drawing-gallery.json";
import gallerySwitch from "@shaperoute/shared-types/fixtures/gallery-switch.json";

import { answers, apiError } from "../account/testing";
import {
  fetchDrawingGallery,
  fetchGallery,
  GALLERY_ON,
  isDrawingGallery,
  isGallerySwitch,
  saveDrawingGallery,
  saveGallery,
} from "./gallery";

const URL = "http://api";
const TOKEN = "the-token";
const AUTH = { Authorization: `Bearer ${TOKEN}` };
const ID = "11111111-2222-3333-4444-555555555555";

test("the gallery stays off in the app until its server step (part E)", () => {
  expect(GALLERY_ON).toBe(false);
});

test("the examples of the API are what the app reads", () => {
  expect(isGallerySwitch(gallerySwitch)).toBe(true);
  expect(isDrawingGallery(drawingGallery)).toBe(true);
  expect(isDrawingGallery({ gallery: null })).toBe(true);
  for (const state of ["in", "out", "waiting", "kept_out"]) {
    expect(isDrawingGallery({ gallery: state })).toBe(true);
  }
  expect(isDrawingGallery({ gallery: "maybe" })).toBe(false);
  expect(isDrawingGallery({})).toBe(false);
  expect(isGallerySwitch({ gallery: "yes" })).toBe(false);
});

test("the switch is read, turned on with «I'm 18 or older», and off with nothing", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { gallery: false } },
    { status: 200, body: { gallery: true } },
    { status: 200, body: { gallery: false } },
  );
  expect(await fetchGallery(URL, TOKEN, { fetchFn, key: null })).toEqual({
    kind: "ok",
    value: { gallery: false },
  });
  expect(await saveGallery(URL, TOKEN, true, { fetchFn, key: null })).toEqual({
    kind: "ok",
    value: { gallery: true },
  });
  await saveGallery(URL, TOKEN, false, { fetchFn, key: null });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/me/gallery");
  expect(init).toMatchObject({ method: "GET", headers: AUTH });
  expect(fetchFn.mock.calls[1][1]).toMatchObject({ method: "PUT", headers: AUTH });
  expect(JSON.parse(fetchFn.mock.calls[1][1].body)).toEqual({
    gallery: true,
    adult: true,
  });
  expect(JSON.parse(fetchFn.mock.calls[2][1].body)).toEqual({ gallery: false });
});

test("one's own post is read and taken out or put back", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { gallery: "in" } },
    { status: 200, body: { gallery: "out" } },
  );
  expect(await fetchDrawingGallery(URL, TOKEN, ID, { fetchFn, key: null })).toEqual({
    kind: "ok",
    value: { gallery: "in" },
  });
  expect(
    await saveDrawingGallery(URL, TOKEN, ID, false, { fetchFn, key: null }),
  ).toEqual({
    kind: "ok",
    value: { gallery: "out" },
  });
  expect(fetchFn.mock.calls[0][0]).toBe(`http://api/drawings/${ID}/gallery`);
  expect(fetchFn.mock.calls[1][1]).toMatchObject({ method: "PUT", headers: AUTH });
  expect(JSON.parse(fetchFn.mock.calls[1][1].body)).toEqual({ in_gallery: false });
});

test("an API of before answers 404, and what is refused comes back with its code", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 404, body: apiError("http_error", "Not Found") },
    {
      status: 422,
      body: apiError("invalid_request", "Confirm that you are 18 or older."),
    },
    { status: 404, body: apiError("not_found", "No drawing with this id.") },
    new Error("Network request failed"),
  );
  expect(await fetchGallery(URL, TOKEN, { fetchFn, key: null })).toMatchObject({
    kind: "api_error",
    code: "http_error",
  });
  expect(await saveGallery(URL, TOKEN, true, { fetchFn, key: null })).toMatchObject({
    kind: "api_error",
    code: "invalid_request",
  });
  expect(
    await fetchDrawingGallery(URL, TOKEN, ID, { fetchFn, key: null }),
  ).toMatchObject({
    kind: "api_error",
    code: "not_found",
  });
  expect(await fetchGallery(URL, TOKEN, { fetchFn, key: null })).toEqual({
    kind: "unreachable",
    url: URL,
  });
});
