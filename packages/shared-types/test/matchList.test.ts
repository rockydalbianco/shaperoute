import assert from "node:assert/strict";
import { test } from "node:test";

import list from "../fixtures/match-list.json" with { type: "json" };
import {
  MATCH_LIST_MAX_DAYS,
  MATCH_POSITIONS,
  MATCH_SPORTS,
  type MatchList,
} from "../src/index.ts";

// The season of the «Matches» page (TASK-552 part B4a, ADR-0436). The same
// fixture is checked by the API's test_matches_list.py.

const season = list as MatchList;
const DAY_MS = 86_400_000;

test("the example is a season of one sport, within the days the API takes", () => {
  assert.ok(MATCH_SPORTS.includes(season.activity));
  const days = (Date.parse(season.to) - Date.parse(season.from)) / DAY_MS + 1;
  assert.ok(days >= 1 && days <= MATCH_LIST_MAX_DAYS);
});

test("its matches are the latest first, a run without its match all null", () => {
  const times = season.matches.map((match) => Date.parse(match.started_at));
  assert.deepEqual(
    times,
    [...times].sort((a, b) => b - a),
  );
  const bare = season.matches.find((match) => match.score_us === null);
  assert.ok(bare);
  assert.equal(bare.team, null);
  assert.equal(bare.goals, 0);
  for (const match of season.matches) {
    if (match.position !== null) {
      assert.ok(
        (MATCH_POSITIONS[season.activity] as readonly string[]).includes(
          match.position,
        ),
      );
    }
  }
});

test("the totals and records are the sums of its matches", () => {
  const { matches, totals, records } = season;
  assert.equal(totals.played, matches.length);
  assert.equal(
    totals.goals,
    matches.reduce((sum, match) => sum + match.goals, 0),
  );
  assert.equal(
    totals.distance_m,
    matches.reduce((sum, match) => sum + match.distance_m, 0),
  );
  const scored = matches.filter((match) => match.score_us !== null);
  assert.equal(totals.wins + totals.draws + totals.losses, scored.length);
  assert.equal(records.goals?.value, Math.max(...matches.map((match) => match.goals)));
  assert.equal(
    records.distance?.value,
    Math.max(...matches.map((match) => match.distance_m)),
  );
});
