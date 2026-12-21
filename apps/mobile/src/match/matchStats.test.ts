import list from "@shaperoute/shared-types/fixtures/match-list.json";
import type { MatchRow } from "@shaperoute/shared-types";

import { matchLine, matchSeasonOf, matchWeekOf, rowResultOf } from "./matchStats";

// The numbers of the football and five-a-side mode (TASK-552 part B4b).

const [bare, played] = list.matches as MatchRow[];

test("the season runs from August to July, as the leagues", () => {
  expect(matchSeasonOf(new Date(2026, 7, 1))).toEqual({
    from: "2026-08-01",
    to: "2027-07-31",
    years: "2026/27",
  });
  expect(matchSeasonOf(new Date(2027, 6, 31))).toEqual({
    from: "2026-08-01",
    to: "2027-07-31",
    years: "2026/27",
  });
  expect(matchSeasonOf(new Date(2099, 11, 5)).years).toBe("2099/00");
});

test("this week from Monday: the matches and the metres of each day", () => {
  const on = (day: number, metres: number): MatchRow => ({
    ...played,
    started_at: new Date(2026, 10, day, 19).toISOString(),
    distance_m: metres,
  });
  // Thursday 5 November 2026: the week began on Monday 2.
  const days = matchWeekOf(
    [on(5, 4000), on(5, 3000), on(2, 5000), on(1, 9000)],
    new Date(2026, 10, 5, 12),
  );
  expect(days[0]).toEqual({ metres: 5000, count: 1 });
  expect(days[3]).toEqual({ metres: 7000, count: 2 });
  expect(days.reduce((sum, day) => sum + day.count, 0)).toBe(3);
});

test("a match's result, none without its score", () => {
  expect(rowResultOf(played)).toBe("won");
  expect(rowResultOf({ ...played, score_us: 1, score_them: 1 })).toBe("tied");
  expect(rowResultOf({ ...played, score_us: 0, score_them: 3 })).toBe("lost");
  expect(rowResultOf(bare)).toBeNull();
});

test("the line of the teams and the score, each left out when not written", () => {
  expect(matchLine(played)).toBe("Bar Sport 4–2 Real Stazione");
  expect(matchLine({ ...played, team: null, opponent: " " })).toBe("4–2");
  expect(matchLine(bare)).toBeNull();
});
