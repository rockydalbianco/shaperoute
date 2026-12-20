import request from "@shaperoute/shared-types/fixtures/activity-request.json";

import {
  MAX_WAVES,
  runStatsRequest,
  sendRunStats,
  waterFiguresOf,
} from "../activities/runStatsOut";
import type { AccountOutcome } from "../api/accounts";
import type { ActivityFix, ActivityRequest } from "../api/activities";
import type { RunStats, RunStatsRequest } from "../api/runStats";
import { NO_BODY } from "../body/bodyProfile";
import { type Stretch, trackOf } from "./fakeTrack";

// What the phone sends at the end of an outing on the water (TASK-533 part
// C1): its top speed held ten seconds (three on a surfboard), and a surf
// session's waves and its longest wave, what its «Today» shows; sent again
// without the waves when an API before part C1 refuses them.

const BASE: ActivityRequest = request as ActivityRequest;

/** The made-up track of `stretches` (fakeTrack) as the phone sends it. */
function sent(stretches: readonly Stretch[]): ActivityRequest {
  const track = trackOf(stretches);
  const fixes: ActivityFix[] = track.fixes.map((fix) => ({
    point: fix.point,
    time_ms: fix.timeMs,
    accuracy_m: fix.accuracyM ?? undefined,
  }));
  return { ...BASE, track: fixes, pauses: [] };
}

/** Paddling out, two rides (50 m at 5 m/s, 32 m at 4 m/s), paddling back. */
const SESSION: Stretch[] = [
  { mps: 1, seconds: 30 },
  { mps: 5, seconds: 10 },
  { mps: 1, seconds: 30 },
  { mps: 4, seconds: 8 },
  { mps: 1, seconds: 30 },
];
/** A reach at 4 m/s, twenty seconds at 8 m/s, back to 4. */
const REACH: Stretch[] = [
  { mps: 4, seconds: 60 },
  { mps: 8, seconds: 20 },
  { mps: 4, seconds: 60 },
];

const counted = (activity: "surfing" | "sailing" | "hiking", metres = 1000) => ({
  activity,
  metres,
  seconds: 600,
});

test("a surf session sends its top speed, its waves and the longest one", () => {
  const figures = runStatsRequest(sent(SESSION), counted("surfing"), NO_BODY, 2026);
  expect(figures?.waves).toBe(2);
  expect(figures?.longest_wave_m).toBeCloseTo(50, 0);
  expect(figures?.top_speed_mps).toBeCloseTo(5, 1);
  // To the hundredth and to the tenth, as the API keeps them.
  expect(Number.isInteger((figures?.top_speed_mps ?? 0) * 100)).toBe(true);
  expect(Number.isInteger((figures?.longest_wave_m ?? 0) * 10)).toBe(true);
});

test("under sail the top speed held ten seconds, and no waves", () => {
  const figures = runStatsRequest(sent(REACH), counted("sailing"), NO_BODY, 2026);
  expect(figures?.top_speed_mps).toBeCloseTo(8, 1);
  expect(figures).not.toHaveProperty("waves");
  expect(figures).not.toHaveProperty("longest_wave_m");
});

test("another sport sends none of them, and a still track no speed", () => {
  const figures = runStatsRequest(sent(REACH), counted("hiking"), NO_BODY, 2026);
  expect(figures).not.toHaveProperty("top_speed_mps");
  expect(figures).not.toHaveProperty("waves");
  // A session without a ride: no wave, no longest one, the count is 0.
  expect(waterFiguresOf(sent([{ mps: 1, seconds: 60 }]), 60, true)).toEqual({
    top_speed_mps: 1,
    waves: 0,
  });
  expect(waterFiguresOf({ ...BASE, track: [], pauses: [] }, 0, true)).toEqual({
    waves: 0,
  });
  expect(MAX_WAVES).toBe(1000);
});

test("refused with the waves, the figures go again without them", async () => {
  const refused: AccountOutcome<RunStats> = {
    kind: "api_error",
    code: "invalid_request",
    message: "Extra inputs are not permitted",
    suggested_distance_m: null,
    retryAfterS: null,
  };
  const save = jest
    .fn()
    .mockResolvedValueOnce(refused)
    .mockResolvedValueOnce({ kind: "ok", value: {} as RunStats });
  const figures = runStatsRequest(
    sent(SESSION),
    counted("surfing"),
    NO_BODY,
    2026,
  ) as RunStatsRequest;
  expect(figures).toHaveProperty("waves");
  const outcome = await sendRunStats("http://api", "tok", "k1", figures, {}, save);
  expect(outcome.kind).toBe("ok");
  expect(save).toHaveBeenCalledTimes(2);
  const again = save.mock.calls[1][3] as RunStatsRequest;
  expect(again).not.toHaveProperty("waves");
  expect(again).not.toHaveProperty("longest_wave_m");
  expect(again.kcal).toBe(figures.kcal);
});
