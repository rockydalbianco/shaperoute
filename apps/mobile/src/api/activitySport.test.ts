import activities from "@shaperoute/shared-types/fixtures/activities.json";
import request from "@shaperoute/shared-types/fixtures/activity-request.json";
import activity from "@shaperoute/shared-types/fixtures/activity.json";
import {
  RUN_ACTIVITIES,
  type RunActivity,
  TRACKLESS_ACTIVITIES,
} from "@shaperoute/shared-types";

import { answers, apiError } from "../account/testing";
import { type ActivityRequest, saveActivity, withSport } from "./activities";

/**
 * A saved activity says what it was (TASK-707): before, only its drawing did,
 * a moment later, and what the API keeps by sport was lost in between: a
 * flight's highest point, the names of a day of skiing, the top speed on the
 * water. For a sport the API does not know yet it goes once more without, as
 * before: never lost, never twice.
 */

const URL = "http://api";
const TOKEN = "the-token";
const ID = activity.id;
const plain = request as ActivityRequest;
const [saved] = activities.activities;
const OK = { status: 201, body: saved };
const refusal = (message: string) => ({
  status: 422,
  body: apiError("invalid_request", message),
});
// As `validation_message` words a value it does not know (app.py).
const UNKNOWN = refusal("activity: Input should be 'running', 'cycling' or 'swimming'");
const TOO_SHORT = refusal("This run cannot be saved: 1 usable position.");

/** Sends `body` as `sport`: the outcome, and every request it took. */
async function send(
  sport: RunActivity | undefined,
  given: Parameters<typeof answers>,
  { body = plain, unknownSports }: Partial<Sent> = {},
) {
  const fetchFn: jest.Mock = answers(...given);
  const outcome = await saveActivity(URL, TOKEN, ID, body, {
    fetchFn,
    key: null,
    offsetAt: () => 60,
    sport,
    unknownSports,
  });
  const calls = fetchFn.mock.calls as [string, RequestInit][];
  return {
    outcome,
    paths: calls.map(([url]) => url.replace(URL, "")),
    bodies: calls.map(([, init]) => JSON.parse(String(init.body)) as unknown),
  };
}

type Sent = { body: ActivityRequest; unknownSports: Set<RunActivity> };

const told = { ...plain, utc_offset_min: 60 };

test("every sport with a track is said, one saved without a track is not", () => {
  const trackless: readonly string[] = TRACKLESS_ACTIVITIES;
  for (const sport of RUN_ACTIVITIES) {
    const sent = withSport(plain, sport);
    expect([sport, sent.activity]).toEqual([
      sport,
      trackless.includes(sport) ? undefined : sport,
    ]);
  }
});

test("an API that knows the sport is asked once, with it", async () => {
  const { outcome, bodies } = await send("skiing", [OK]);
  expect(outcome).toEqual({ kind: "ok", value: saved });
  expect(bodies).toEqual([{ ...told, activity: "skiing" }]);
});

test("a sport it does not know: once more without, whole, under the same key", async () => {
  const body: ActivityRequest = {
    ...plain,
    rotation_deg: -30,
    track: plain.track.map((fix) => ({ ...fix, altitude_m: 450 })),
  };
  const { outcome, paths, bodies } = await send("surfing", [UNKNOWN, OK], { body });
  expect(outcome).toEqual({ kind: "ok", value: saved });
  // Its heights, its turn and the phone's clock are still there.
  const whole = { ...body, utc_offset_min: 60 };
  expect(bodies).toEqual([{ ...whole, activity: "surfing" }, whole]);
  expect(paths).toEqual([`/me/activities/${ID}`, `/me/activities/${ID}`]);
});

test("the next of a sport it does not know go without at once, the others with", async () => {
  const unknownSports = new Set<RunActivity>();
  await send("surfing", [UNKNOWN, OK], { unknownSports });
  const next = await send("surfing", [OK], { unknownSports });
  const other = await send("cycling", [OK], { unknownSports });
  expect(next.bodies).toEqual([told]);
  expect(other.bodies).toEqual([{ ...told, activity: "cycling" }]);
});

test("no network between the two: it waits, and the sport is known not to be known", async () => {
  const unknownSports = new Set<RunActivity>();
  const { outcome, bodies } = await send(
    "surfing",
    [UNKNOWN, new Error("no network")],
    { unknownSports },
  );
  expect(outcome).toEqual({ kind: "unreachable", url: URL });
  expect(bodies).toHaveLength(2);
  expect([...unknownSports]).toEqual(["surfing"]);
});

test("refused for something else, it is told why, and keeps its sport", async () => {
  const unknownSports = new Set<RunActivity>();
  // Counted as a run it has less to believe in: not the reason to tell.
  const { outcome, bodies } = await send(
    "cycling",
    [refusal("This run cannot be saved: a clock in 2041."), TOO_SHORT],
    { unknownSports, body: { ...plain, source: "file" } },
  );
  expect(outcome).toMatchObject({
    kind: "api_error",
    message: "This run cannot be saved: a clock in 2041.",
  });
  expect(bodies).toHaveLength(2);
  expect(unknownSports.size).toBe(0);
  // Then without the offset, as before: with the sport.
  const recorded = await send("cycling", [TOO_SHORT, TOO_SHORT, TOO_SHORT]);
  expect(recorded.outcome).toMatchObject({ message: TOO_SHORT.body.error.message });
  expect(recorded.bodies).toEqual([
    { ...told, activity: "cycling" },
    told,
    { ...plain, activity: "cycling" },
  ]);
});

test("a run refused costs no request more than before", async () => {
  const { outcome, bodies } = await send("running", [TOO_SHORT, TOO_SHORT]);
  expect(outcome).toMatchObject({ message: TOO_SHORT.body.error.message });
  // Without the offset, as before: every API knows what a run is.
  expect(bodies).toEqual([
    { ...told, activity: "running" },
    { ...plain, activity: "running" },
  ]);
});

test("a sport unknown and something else wrong too: the rest is what is told", async () => {
  const { outcome, bodies } = await send("surfing", [UNKNOWN, TOO_SHORT, TOO_SHORT]);
  expect(outcome).toMatchObject({ message: TOO_SHORT.body.error.message });
  // Never with that sport again.
  expect(bodies).toEqual([{ ...told, activity: "surfing" }, told, plain]);
});

test("refused in other words, then taken without its sport: saved, and remembered", async () => {
  // As for a sport the API saves only without a track, and the app with one.
  const unknownSports = new Set<RunActivity>();
  const other = refusal("body: Value error, a workout at the gym has no track");
  const { outcome, bodies } = await send("surfing", [other, OK], { unknownSports });
  expect(outcome).toEqual({ kind: "ok", value: saved });
  expect(bodies).toEqual([{ ...told, activity: "surfing" }, told]);
  expect([...unknownSports]).toEqual(["surfing"]);
});

test("an API that knows no sport at all still keeps a run", async () => {
  const none = refusal("activity: Extra inputs are not permitted");
  const { outcome, bodies } = await send("running", [none, OK]);
  expect(outcome).toEqual({ kind: "ok", value: saved });
  expect(bodies).toEqual([{ ...told, activity: "running" }, told]);
});

test("a flight that says its own sport is never sent as a run", async () => {
  // Added with many others, it has no drawing to say it later.
  const body: ActivityRequest = { ...plain, source: "file", activity: "paragliding" };
  const { outcome, bodies } = await send("cycling", [UNKNOWN], { body });
  expect(outcome.kind).toBe("api_error");
  expect(bodies).toEqual([body]);
});
