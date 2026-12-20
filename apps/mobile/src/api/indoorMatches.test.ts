import request from "@shaperoute/shared-types/fixtures/indoor-match.json";
import type { IndoorMatchRequest } from "@shaperoute/shared-types";

import { fetchIndoorMatch, isIndoorMatch, saveIndoorMatchOnApi } from "./indoorMatches";

// A match indoors on the API (TASK-552 parts B6a and B6b), with the
// contract's example.

const saved = {
  id: "a1b2c3d4",
  activity: "football",
  started_at: "2026-12-04T19:00:00Z",
  duration_s: 4200,
  distance_m: 5400,
  heart_avg_bpm: 148,
  heart_max_bpm: 186,
  heart_shown: true,
};

function answers(...replies: { status: number; body: unknown }[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const reply = replies.shift() ?? { status: 500, body: {} };
    return Response.json(reply.body, { status: reply.status });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

test("PUT and GET /me/indoor-matches/{key}", async () => {
  const api = answers({ status: 201, body: saved }, { status: 200, body: saved });
  const put = await saveIndoorMatchOnApi(
    "http://api",
    "t",
    "k/1",
    request as IndoorMatchRequest,
    { fetchFn: api.fetchFn },
  );
  expect(put).toEqual({ kind: "ok", value: saved });
  expect(api.calls[0].url).toBe("http://api/me/indoor-matches/k%2F1");
  expect(api.calls[0].init?.method).toBe("PUT");
  expect(JSON.parse(String(api.calls[0].init?.body))).toEqual(request);
  const got = await fetchIndoorMatch("http://api", "t", "k/1", {
    fetchFn: api.fetchFn,
  });
  expect(got).toEqual({ kind: "ok", value: saved });
  expect(api.calls[1].init?.method).toBe("GET");
});

test("a refusal is the API's error", async () => {
  const api = answers({
    status: 422,
    body: { error: { code: "invalid_request", message: "Too fast." } },
  });
  const put = await saveIndoorMatchOnApi(
    "http://api",
    "t",
    "k1",
    request as IndoorMatchRequest,
    { fetchFn: api.fetchFn },
  );
  expect(put).toMatchObject({ kind: "api_error", code: "invalid_request" });
});

test("a run is read with or without its heart rate", () => {
  expect(isIndoorMatch(saved)).toBe(true);
  const { heart_avg_bpm, heart_max_bpm, heart_shown, ...bare } = saved;
  void [heart_avg_bpm, heart_max_bpm, heart_shown];
  expect(isIndoorMatch({ ...bare, distance_m: 0 })).toBe(true);
  expect(isIndoorMatch({ ...saved, activity: "golf" })).toBe(false);
  expect(isIndoorMatch({ ...saved, duration_s: -1 })).toBe(false);
  expect(isIndoorMatch({ ...saved, heart_shown: "yes" })).toBe(false);
  expect(isIndoorMatch(null)).toBe(false);
});
