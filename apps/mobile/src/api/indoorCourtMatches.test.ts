import request from "@shaperoute/shared-types/fixtures/indoor-court-match-request.json";
import type { IndoorCourtMatchRequest } from "@shaperoute/shared-types";

import {
  fetchIndoorCourtMatch,
  isIndoorCourtMatch,
  saveIndoorCourtMatchOnApi,
} from "./indoorCourtMatches";

// A match of basketball, tennis or padel indoors on the API (TASK-552 parts
// D1b and D1b-A), with the contract's example.

const saved = {
  id: "a1b2c3d4",
  activity: "basketball",
  started_at: "2026-12-04T19:00:00Z",
  duration_s: 4200,
  distance_m: 4200,
  heart_avg_bpm: 152,
  heart_max_bpm: 189,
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

test("PUT and GET /me/indoor-court-matches/{key}", async () => {
  const api = answers({ status: 201, body: saved }, { status: 200, body: saved });
  const put = await saveIndoorCourtMatchOnApi(
    "http://api",
    "t",
    "k/1",
    request as IndoorCourtMatchRequest,
    { fetchFn: api.fetchFn },
  );
  expect(put).toEqual({ kind: "ok", value: saved });
  expect(api.calls[0].url).toBe("http://api/me/indoor-court-matches/k%2F1");
  expect(api.calls[0].init?.method).toBe("PUT");
  expect(JSON.parse(String(api.calls[0].init?.body))).toEqual(request);
  const got = await fetchIndoorCourtMatch("http://api", "t", "k/1", {
    fetchFn: api.fetchFn,
  });
  expect(got).toEqual({ kind: "ok", value: saved });
  expect(api.calls[1].init?.method).toBe("GET");
});

test("only a run of the three sports reads as one", () => {
  expect(isIndoorCourtMatch(saved)).toBe(true);
  const { heart_avg_bpm, heart_max_bpm, heart_shown, ...bare } = saved;
  expect([heart_avg_bpm, heart_max_bpm, heart_shown]).toHaveLength(3);
  expect(isIndoorCourtMatch(bare)).toBe(true);
  for (const activity of ["tennis", "padel"]) {
    expect(isIndoorCourtMatch({ ...saved, activity })).toBe(true);
  }
  expect(isIndoorCourtMatch({ ...saved, activity: "football" })).toBe(false);
  expect(isIndoorCourtMatch({ ...saved, distance_m: -1 })).toBe(false);
  expect(isIndoorCourtMatch(null)).toBe(false);
});

test("a refusal is the API's error", async () => {
  const api = answers({
    status: 422,
    body: { error: { code: "invalid_request", message: "Too fast." } },
  });
  const put = await saveIndoorCourtMatchOnApi(
    "http://api",
    "t",
    "k1",
    request as IndoorCourtMatchRequest,
    { fetchFn: api.fetchFn },
  );
  expect(put).toMatchObject({ kind: "api_error", code: "invalid_request" });
});
