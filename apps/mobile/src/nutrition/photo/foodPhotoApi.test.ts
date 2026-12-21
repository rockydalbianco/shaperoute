import readingExample from "@shaperoute/shared-types/fixtures/food-photo-reading.json";

import { answers, apiError } from "../../account/testing";
import {
  fetchFoodPhotoReading,
  FOOD_PHOTO_LIMITS,
  isFoodPhotoReading,
  refusalOf,
  sendFoodPhoto,
} from "./foodPhotoApi";
import { FOOD_PHOTO_ON } from "./foodPhotoOn";

// The photos of food on the API (TASK-489 part M): docs/API.md «Le foto
// del cibo», with the body of the shared fixture.

const URL = "http://api";
const TOKEN = "the-token";
const QUEUED = { id: readingExample.id, status: "queued", items: null };

test("«Add from a photo» is off", () => {
  expect(FOOD_PHOTO_ON).toBe(false);
});

test("the fixture is a reading; the limits are the API's", () => {
  expect(isFoodPhotoReading(readingExample)).toBe(true);
  expect(FOOD_PHOTO_LIMITS).toMatchObject({ side: 1024, bytes: 1_000_000, items: 8 });
});

test("POST /me/food-photo-readings carries the JPEG with the session; 202 is the reading in the queue", async () => {
  const fetchFn: jest.Mock = answers({ status: 202, body: QUEUED });
  const outcome = await sendFoodPhoto(URL, TOKEN, "QUJD", { fetchFn, key: null });
  expect(outcome).toEqual({ kind: "ok", value: QUEUED });
  expect(refusalOf(outcome)).toBeNull();
  const [url, init] = fetchFn.mock.calls[0];
  expect([url, init.method]).toEqual([`${URL}/me/food-photo-readings`, "POST"]);
  expect(init).toMatchObject({ headers: { Authorization: `Bearer ${TOKEN}` } });
  expect(JSON.parse(init.body)).toEqual({ image: "QUJD" });
});

test("GET /me/food-photo-readings/{id} gives the reading as it is now", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { ...QUEUED, status: "reading" } },
    { status: 200, body: readingExample },
  );
  const options = { fetchFn, key: null };
  expect(await fetchFoodPhotoReading(URL, TOKEN, QUEUED.id, options)).toEqual({
    kind: "ok",
    value: { ...QUEUED, status: "reading" },
  });
  expect(await fetchFoodPhotoReading(URL, TOKEN, QUEUED.id, options)).toEqual({
    kind: "ok",
    value: readingExample,
  });
  const [url, init] = fetchFn.mock.calls[1];
  expect([url, init.method]).toEqual([
    `${URL}/me/food-photo-readings/${QUEUED.id}`,
    "GET",
  ]);
});

test("a reading forgotten by the server is a 404 with its code", async () => {
  const fetchFn: jest.Mock = answers({ status: 404, body: apiError("http_error") });
  expect(
    await fetchFoodPhotoReading(URL, TOKEN, "gone", { fetchFn, key: null }),
  ).toMatchObject({ kind: "api_error", code: "http_error" });
});

test("a list comes with «done» and only then", () => {
  expect(isFoodPhotoReading({ id: "a", status: "done", items: [] })).toBe(true);
  expect(isFoodPhotoReading({ id: "a", status: "done", items: null })).toBe(false);
  expect(isFoodPhotoReading({ id: "a", status: "failed", items: null })).toBe(true);
  expect(isFoodPhotoReading({ id: "a", status: "reading", items: [] })).toBe(false);
  expect(isFoodPhotoReading({ id: "", status: "queued", items: null })).toBe(false);
  expect(isFoodPhotoReading({ id: "a", status: "later", items: null })).toBe(false);
});

test("a list that is not foods and grams as the API promises is no reading", () => {
  const done = (items: unknown) => ({ id: "a", status: "done", items });
  expect(isFoodPhotoReading(done([{ name: "rice", grams: 1500 }]))).toBe(true);
  expect(isFoodPhotoReading(done([{ name: "rice", grams: 1501 }]))).toBe(false);
  expect(isFoodPhotoReading(done([{ name: "rice", grams: 0 }]))).toBe(false);
  expect(isFoodPhotoReading(done([{ name: "rice", grams: 12.5 }]))).toBe(false);
  expect(isFoodPhotoReading(done([{ name: " ", grams: 10 }]))).toBe(false);
  expect(isFoodPhotoReading(done([{ name: "rice", grams: 10, kcal: 13 }]))).toBe(true);
  expect(
    isFoodPhotoReading(
      done(Array.from({ length: 9 }, () => ({ name: "a", grams: 1 }))),
    ),
  ).toBe(false);
});

test("a 429 is the day's limit, or the last photo still being read", async () => {
  const fetchFn: jest.Mock = answers(
    {
      status: 429,
      body: apiError("too_many_requests"),
      headers: { "Retry-After": "30" },
    },
    {
      status: 429,
      body: apiError("too_many_requests"),
      headers: { "Retry-After": "41000" },
    },
    { status: 429, body: apiError("too_many_requests") },
  );
  const options = { fetchFn, key: null };
  expect(refusalOf(await sendFoodPhoto(URL, TOKEN, "QUJD", options))).toBe(
    "own_reading",
  );
  expect(refusalOf(await sendFoodPhoto(URL, TOKEN, "QUJD", options))).toBe("day_limit");
  expect(refusalOf(await sendFoodPhoto(URL, TOKEN, "QUJD", options))).toBe("day_limit");
});

test("a server that is off, busy, away or unreadable is «unavailable»", async () => {
  const fetchFn: jest.Mock = answers(
    {
      status: 503,
      body: apiError("ai_unavailable"),
      headers: { "Retry-After": "180" },
    },
    { status: 422, body: apiError("invalid_request") },
    new Error("Network request failed"),
    { status: 202, body: { id: "a" } },
  );
  const options = { fetchFn, key: null };
  for (let call = 0; call < 4; call += 1) {
    expect(refusalOf(await sendFoodPhoto(URL, TOKEN, "QUJD", options))).toBe(
      "unavailable",
    );
  }
});
