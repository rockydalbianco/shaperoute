import type { MatchRow } from "@shaperoute/shared-types";

/**
 * The numbers of the football and five-a-side mode (TASK-552 part B4b,
 * ADR-0436) from the season the API gives (GET /me/matches): its days, the
 * week from Monday, a match's result and its line.
 */

/** The month the season starts in: August, as the leagues (the user's
 * choice of 2026-12-04). */
const SEASON_FIRST_MONTH = 7;

/**
 * The days of the season `today` is in, both counted, and how it is
 * written: 1 August to 31 July, «2026/27».
 */
export function matchSeasonOf(today: Date): {
  from: string;
  to: string;
  years: string;
} {
  const year =
    today.getMonth() >= SEASON_FIRST_MONTH
      ? today.getFullYear()
      : today.getFullYear() - 1;
  const next = String((year + 1) % 100).padStart(2, "0");
  return { from: `${year}-08-01`, to: `${year + 1}-07-31`, years: `${year}/${next}` };
}

function mondayOf(day: Date): Date {
  const monday = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

/** This week from Monday, a day each: how many matches and how many
 * metres, on the phone's clock. */
export function matchWeekOf(
  matches: readonly Pick<MatchRow, "started_at" | "distance_m">[],
  today: Date,
): { metres: number; count: number }[] {
  const monday = mondayOf(today).getTime();
  const days = Array.from({ length: 7 }, () => ({ metres: 0, count: 0 }));
  for (const match of matches) {
    const at = new Date(match.started_at);
    // A day of a summer-time change is 23 or 25 hours long: rounded down,
    // the index still names the day.
    const index = Math.floor(
      (new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime() - monday) /
        86_400_000,
    );
    if (index >= 0 && index < 7) {
      days[index].metres += match.distance_m;
      days[index].count += 1;
    }
  }
  return days;
}

export type RowResult = "won" | "lost" | "tied";

/** The result of a match with its score; null for a run whose match was
 * never sent. */
export function rowResultOf(
  match: Pick<MatchRow, "score_us" | "score_them">,
): RowResult | null {
  const { score_us: us, score_them: them } = match;
  if (us === null || them === null) {
    return null;
  }
  return us > them ? "won" : us < them ? "lost" : "tied";
}

/** «Bar Sport 4–2 Real Stazione»: the teams and the score, each left out
 * when it was not written; null with none of them. */
export function matchLine(
  match: Pick<MatchRow, "team" | "opponent" | "score_us" | "score_them">,
): string | null {
  const score =
    match.score_us === null || match.score_them === null
      ? null
      : `${match.score_us}–${match.score_them}`;
  const parts = [match.team, score, match.opponent].filter(
    (part): part is string => part !== null && part.trim() !== "",
  );
  return parts.length === 0 ? null : parts.join(" ");
}
