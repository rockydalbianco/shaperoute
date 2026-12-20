import detail from "@shaperoute/shared-types/fixtures/water-sport-spot.json";
import box from "@shaperoute/shared-types/fixtures/water-sport-spots.json";

import { answers } from "../account/testing";
import {
  fetchWaterSportSpot,
  isWaterSportSpotDetail,
  isWaterSportSpots,
  waterSportSpotsIn,
} from "./waterSportSpots";

const URL = "http://api";
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });
const BOX = { south: 45.951234, west: 10.95, north: 46.05, east: 11.050009 };
const headersOf = (fetchFn: jest.Mock, call = 0) =>
  fetchFn.mock.calls[call][1]?.headers as Record<string, string>;

test("the examples of the API are what the app reads", () => {
  expect(isWaterSportSpots(box)).toBe(true);
  expect(isWaterSportSpots({ spots: [], more: false, attribution: "©" })).toBe(true);
  expect(isWaterSportSpotDetail(detail)).toBe(true);
  expect(isWaterSportSpotDetail({ ...detail, outings_here: null })).toBe(true);
});

test("a body that is not spots is not read", () => {
  const spot = box.spots[0];
  const with_ = (changes: object) => ({ ...box, spots: [{ ...spot, ...changes }] });
  expect(isWaterSportSpots(null)).toBe(false);
  expect(isWaterSportSpots({ ...box, more: "no" })).toBe(false);
  expect(isWaterSportSpots(with_({ kind: "beach" }))).toBe(false);
  expect(isWaterSportSpots(with_({ sports: [] }))).toBe(false);
  expect(isWaterSportSpots(with_({ sports: ["running"] }))).toBe(false);
  expect(isWaterSportSpots(with_({ place: 3 }))).toBe(false);
  expect(isWaterSportSpots(with_({ osm_url: "https://example.com/1" }))).toBe(false);
  expect(isWaterSportSpotDetail({ ...detail, outings_here: -1 })).toBe(false);
  expect(isWaterSportSpotDetail({ ...detail, outings_here: 1.5 })).toBe(false);
});

test("a box is asked with its four sides, without a token", async () => {
  const fetchFn = answers({ status: 200, body: box });
  const outcome = await waterSportSpotsIn(URL, BOX, options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: box });
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/water-sport-spots?south=45.9512&west=10.9500&north=46.0500&east=11.0500",
  );
  expect(headersOf(fetchFn).Authorization).toBeUndefined();
});

test("a box may ask one sport and a limit; no sport is every spot", async () => {
  const fetchFn = answers({ status: 200, body: box }, { status: 200, body: box });
  await waterSportSpotsIn(URL, BOX, {
    ...options(fetchFn),
    sport: "kitesurfing",
    limit: 50,
  });
  await waterSportSpotsIn(URL, BOX, { ...options(fetchFn), sport: null });
  expect(fetchFn.mock.calls[0][0]).toMatch(/&sport=kitesurfing&limit=50$/);
  expect(fetchFn.mock.calls[1][0]).not.toMatch(/sport=/);
});

test("a spot by id, with the token when signed in", async () => {
  const fetchFn = answers({ status: 200, body: detail }, { status: 200, body: detail });
  expect(
    await fetchWaterSportSpot(URL, 201, { ...options(fetchFn), token: "abc" }),
  ).toEqual({ kind: "ok", value: detail });
  await fetchWaterSportSpot(URL, 201, { ...options(fetchFn), token: null });
  expect(fetchFn.mock.calls[0][0]).toBe("http://api/water-sport-spots/201");
  expect(headersOf(fetchFn, 0).Authorization).toBe("Bearer abc");
  expect(headersOf(fetchFn, 1).Authorization).toBeUndefined();
});
