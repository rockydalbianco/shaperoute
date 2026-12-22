import near from "@shaperoute/shared-types/fixtures/courts.json";

import { answers as answered } from "../account/testing";
import { fetchCourts, isCourt, isCourts, roughly } from "./courts";

// The courts near a point (TASK-552 part J2), with the contract's example.

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);

test("GET /courts near a point rounded to three decimals, with the sport", async () => {
  const fetchFn = answers({ status: 200, body: near });
  const got = await fetchCourts("http://api", "t", [46.06712, 11.12146], "tennis", {
    fetchFn,
  });
  expect(got).toEqual({ kind: "ok", value: near });
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("http://api/courts?lat=46.067&lon=11.121&sport=tennis");
  expect(init.method).toBe("GET");
});

test("the point never goes with more than three decimals", () => {
  expect(roughly(46.0675)).toBe("46.068");
  expect(roughly(-0.00049)).toBe("0");
  expect(roughly(11)).toBe("11");
});

test("OpenStreetMap not answering is the API's error", async () => {
  const fetchFn = answers({
    status: 503,
    body: { error: { code: "map_data_unavailable", message: "No." } },
  });
  const got = await fetchCourts("http://api", "t", [46, 11], "basketball", { fetchFn });
  expect(got.kind).toBe("api_error");
});

test("an answer that is not courts is not taken for them", () => {
  expect(isCourts(near)).toBe(true);
  expect(isCourts({ courts: [] })).toBe(true);
  const [first] = near.courts;
  expect(isCourt({ ...first, sport: "soccer" })).toBe(false);
  expect(isCourt({ ...first, corners: first.corners.slice(0, 3) })).toBe(false);
  expect(isCourt({ ...first, corners: [...first.corners.slice(0, 3), [1, NaN]] })).toBe(
    false,
  );
  expect(isCourts({ courts: [{ ...first, distance_m: "4" }] })).toBe(false);
  expect(isCourts(null)).toBe(false);
});
