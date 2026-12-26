/**
 * What is not a «no» (TASK-705): the one place that says whether what waits
 * on the phone stays there. Each answer goes through `ask`, as the API and
 * whatever stands before it send them.
 */
import codes from "@shaperoute/shared-types/fixtures/api-error-codes.json";

import { answers, apiError } from "../account/testing";
import { type AccountOutcome, ask } from "./accounts";
import { isOwnRefusal, notNow } from "./notNow";

const isNull = (body: unknown): body is null => body === null;

function asked(
  answer: Parameters<typeof answers>[0] | Response,
): Promise<AccountOutcome<null>> {
  const fetchFn: jest.Mock =
    answer instanceof Response ? jest.fn(async () => answer) : answers(answer);
  return ask("http://api", "/x", { method: "PUT" }, isNull, { fetchFn, key: null });
}

const said = (status: number, code: string, message?: string) => ({
  status,
  body: apiError(code, message),
});

test("nobody would fare better: no network, the API away or busy, 401, 429", async () => {
  for (const answer of [
    new TypeError("Network request failed"),
    new Response("<html>Bad gateway</html>", { status: 502 }),
    said(503, "accounts_unavailable"),
    said(429, "too_many_requests"),
    said(401, "session_expired"),
    said(401, "not_signed_in"),
    said(401, "unauthorized"),
  ]) {
    expect(notNow(await asked(answer))).toBe("all_wait");
  }
});

test("this one waits: no route yet, a failure on it, late, a public Wi-Fi", async () => {
  for (const answer of [
    said(404, "http_error", "Not Found"),
    said(405, "http_error", "Method Not Allowed"),
    said(408, "http_error", "The request's body did not arrive in time."),
    said(500, "engine_error"),
    said(503, "map_data_unavailable"),
    new Response("<html>Log in to the Wi-Fi</html>", { status: 200 }),
    new Response("<html>Forbidden</html>", { status: 403 }),
  ]) {
    expect(notNow(await asked(answer))).toBe("this_waits");
  }
});

test("a «no» of the API is one, with the code of a missing route too", async () => {
  for (const answer of [
    said(404, "http_error", "No activity with this key."),
    said(409, "http_error", "Another post of yours has this key."),
    said(413, "http_error", "The request's body is too large: at most 9 bytes here."),
    said(422, "invalid_request"),
    said(422, "comment_rejected"),
    // The words of a missing route with another code are not one.
    said(422, "invalid_request", "Not Found"),
    // What was sent is there.
    { status: 204 },
  ]) {
    expect(notNow(await asked(answer))).toBeNull();
  }
});

test("of the API's codes, only these say that it is not a «no»", async () => {
  const waiting: string[] = [];
  for (const code of codes) {
    if (notNow(await asked(said(400, code))) !== null) {
      waiting.push(code);
    }
  }
  expect(waiting.sort()).toEqual([
    "accounts_unavailable",
    "ai_unavailable",
    "engine_error",
    "map_data_unavailable",
    "not_signed_in",
    "provider_unavailable",
    "session_expired",
    "too_many_requests",
    "unauthorized",
  ]);
});

test("a «no» in the API's own words: not a missing route, nor another code", async () => {
  expect(isOwnRefusal(await asked(said(409, "http_error", "Only yours.")))).toBe(true);
  for (const answer of [
    said(404, "http_error", "Not Found"),
    said(422, "invalid_request"),
    said(503, "maintenance"),
    { status: 204 },
  ]) {
    expect(isOwnRefusal(await asked(answer))).toBe(false);
  }
});
