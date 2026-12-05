import near from "@shaperoute/shared-types/fixtures/pitches.json";

import { answers as answered } from "../account/testing";
import { fetchPitches, isPitch, isPitches } from "./pitches";

// The football pitches near a point (TASK-552 parts B5a and B5b), with the
// contract's example.

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);

test("GET /pitches near a point, with the session", async () => {
  const fetchFn = answers({ status: 200, body: near });
  const got = await fetchPitches("http://api", "t", [46.0671, 11.1214], { fetchFn });
  expect(got).toEqual({ kind: "ok", value: near });
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("http://api/pitches?lat=46.067100&lon=11.121400");
  expect(init.method).toBe("GET");
});

test("OpenStreetMap not answering is the API's error", async () => {
  const fetchFn = answers({
    status: 503,
    body: { error: { code: "map_data_unavailable", message: "No." } },
  });
  const got = await fetchPitches("http://api", "t", [46, 11], { fetchFn });
  expect(got.kind).toBe("api_error");
});

test("an answer that is not pitches is not taken for them", () => {
  expect(isPitches(near)).toBe(true);
  expect(isPitches({ pitches: [] })).toBe(true);
  const [first] = near.pitches;
  expect(isPitch({ ...first, sport: "tennis" })).toBe(false);
  expect(isPitch({ ...first, corners: first.corners.slice(0, 3) })).toBe(false);
  expect(isPitch({ ...first, corners: [...first.corners.slice(0, 3), ["a", 1]] })).toBe(
    false,
  );
  expect(isPitches({ pitches: [{ ...first, length_m: "100" }] })).toBe(false);
  expect(isPitches(null)).toBe(false);
});
