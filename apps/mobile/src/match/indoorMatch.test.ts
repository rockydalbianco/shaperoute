import { INDOOR_MATCH_MAX_S } from "@shaperoute/shared-types";

import {
  type IndoorMatch,
  indoorMatchOf,
  indoorMatchRequest,
  indoorWindow,
  plausibleMetres,
} from "./indoorMatch";
import { newMatch, withSetup } from "./matchState";

// A match indoors (TASK-552 part B6b): no track, its run and its match for
// the API, its metres from Health or none.

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;

function played(endedMs: number | null = T0 + 58 * MIN): IndoorMatch {
  const set = withSetup(newMatch("futsal", T0), {
    format: null,
    team: "Bar Sport",
    opponent: "Real Stazione",
    position: "pivot",
  });
  return {
    key: "k1",
    match: {
      ...set,
      sport: "futsal",
      halves: [
        { fromMs: T0 + 2 * MIN, toMs: T0 + 27 * MIN },
        { fromMs: T0 + 32 * MIN, toMs: T0 + 57 * MIN },
      ],
      events: [{ kind: "goal", atMs: T0 + 12 * MIN }],
      scoreUs: 3,
      scoreThem: 1,
      endedMs,
    },
  };
}

test("its window runs from the first whistle to its end", () => {
  expect(indoorWindow(played())).toEqual({
    startMs: T0 + 2 * MIN,
    endMs: T0 + 58 * MIN,
  });
});

test("no window before its end, nor with no time in it", () => {
  expect(indoorWindow(played(null))).toBeNull();
  const none = played(T0 + 2 * MIN);
  expect(indoorWindow(none)).toBeNull();
});

test("with no half played it counts from the sheet", () => {
  const indoor = played(T0 + 20 * MIN);
  const window = indoorWindow({ ...indoor, match: { ...indoor.match, halves: [] } });
  expect(window).toEqual({ startMs: T0, endMs: T0 + 20 * MIN });
});

test("a match left on for a day is cut at the longest the API takes", () => {
  const window = indoorWindow(played(T0 + 24 * 60 * MIN));
  expect(window?.endMs).toBe(T0 + 2 * MIN + INDOOR_MATCH_MAX_S * 1000);
});

test("the run says its sport, its clock and its metres", () => {
  expect(indoorMatchRequest(played(), 4321.4)).toEqual({
    activity: "futsal",
    started_at: "2026-12-04T19:02:00.000Z",
    ended_at: "2026-12-04T19:58:00.000Z",
    distance_m: 4321,
  });
});

test("its heart rate goes with it, with «Show heart rate»", () => {
  expect(
    indoorMatchRequest(played(), null, { avgBpm: 150, maxBpm: 184, shown: false }),
  ).toMatchObject({
    distance_m: 0,
    heart_avg_bpm: 150,
    heart_max_bpm: 184,
    heart_shown: false,
  });
});

test("metres no player runs are dropped, the match kept", () => {
  // 56 minutes at 4 m/s at most: 13 440 m.
  expect(plausibleMetres(13_440, 56 * 60)).toBe(13_440);
  expect(plausibleMetres(13_441, 56 * 60)).toBe(0);
  expect(plausibleMetres(60_000, 6 * 3600)).toBe(0);
  expect(plausibleMetres(null, 3600)).toBe(0);
  expect(plausibleMetres(-5, 3600)).toBe(0);
  expect(plausibleMetres(Number.NaN, 3600)).toBe(0);
  expect(indoorMatchRequest(played(), 99_000)?.distance_m).toBe(0);
});

test("the match counts its halves and taps from the run's start", () => {
  const match = indoorMatchOf(played());
  expect(match).toMatchObject({
    format: null,
    team: "Bar Sport",
    opponent: "Real Stazione",
    position: "pivot",
    score_us: 3,
    score_them: 1,
    halves: [
      { from_s: 0, to_s: 1500 },
      { from_s: 1800, to_s: 3300 },
    ],
    events: [{ kind: "goal", half: 1, second: 600 }],
  });
});

test("nothing to send before its end", () => {
  expect(indoorMatchRequest(played(null), 100)).toBeNull();
  expect(indoorMatchOf(played(null))).toBeNull();
});
