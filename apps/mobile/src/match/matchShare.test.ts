/**
 * The match as its post's card shows it, made on the phone for the Story
 * (TASK-552 part G2): from the match just ended and from a saved one, the
 * same as the API gives the post (GET /drawings/{id}/match).
 */
import heatFixture from "@shaperoute/shared-types/fixtures/match-heat.json";
import matchPostFixture from "@shaperoute/shared-types/fixtures/match-post.json";
import request from "@shaperoute/shared-types/fixtures/match.json";
import type { Match, MatchPitch, MatchPost } from "@shaperoute/shared-types";

import { matchPostOfLive, matchPostOfSaved } from "./matchShare";
import { type MatchUnderWay, newMatch } from "./matchState";

const PITCH = heatFixture.pitch as MatchPitch;
const MINUTE = 60_000;

/** As the API keeps the match of request fixture: its goal at 23:00 of
 * the first half (24'), and one added at the end. */
const SAVED = {
  ...request,
  id: "run-1",
  activity: "football",
  pitch: PITCH,
  heat: (matchPostFixture as MatchPost).heat,
  updated_at: "2026-11-01T10:00:00Z",
} as Match;

/** A match of two 30-minute halves, 5 minutes apart. */
function live(): MatchUnderWay {
  return {
    ...newMatch("football", 0),
    set: true,
    setup: { format: "seven", team: "Bar Sport", opponent: null, position: "forward" },
    halves: [
      { fromMs: 0, toMs: 30 * MINUTE },
      { fromMs: 35 * MINUTE, toMs: 65 * MINUTE },
    ],
    events: [
      { kind: "goal", atMs: null },
      { kind: "goal", atMs: 25 * MINUTE + 10_000 },
      { kind: "assist", atMs: 40 * MINUTE },
      { kind: "goal", atMs: 36 * MINUTE + 30_000 },
    ],
    scoreUs: 2,
    scoreThem: 3,
    endedMs: 65 * MINUTE,
    pitch: PITCH,
    heat: [5, 6],
  };
}

test("a saved match is the card the API gives its post", () => {
  expect(matchPostOfSaved(SAVED, false)).toEqual(matchPostFixture);
});

test("a saved match indoors has no pitch nor heat map", () => {
  const post = matchPostOfSaved(SAVED, true);
  expect(post.indoor).toBe(true);
  expect(post.pitch).toBeNull();
  expect(post.heat).toBeNull();
  expect(post.goals).toEqual([24, null]);
});

test("a saved heat map that is not one is left out", () => {
  expect(matchPostOfSaved({ ...SAVED, heat: [1, 2] }, false).heat).toBeNull();
});

test("the match just ended: the goals with their minutes, timed first", () => {
  const post = matchPostOfLive(live(), false);
  expect(post).toEqual({
    activity: "football",
    indoor: false,
    format: "seven",
    team: "Bar Sport",
    opponent: null,
    // Never under the player's three goals and the assist.
    score_us: 4,
    score_them: 3,
    // 25:10 of the first half is 26'; 1:30 of the second, after 30
    // minutes, is 32'; the one added at the end has none.
    goals: [26, 32, null],
    pitch: PITCH,
    heat: [5, 6],
  });
});

test("the match just ended without its pitch has no heat map", () => {
  const post = matchPostOfLive({ ...live(), pitch: null }, false);
  expect(post.pitch).toBeNull();
  expect(post.heat).toBeNull();
});

test("never the position, the cards nor the assists", () => {
  const keys = Object.keys(matchPostOfLive(live(), false)).sort();
  expect(keys).toEqual(Object.keys(matchPostFixture).sort());
});
