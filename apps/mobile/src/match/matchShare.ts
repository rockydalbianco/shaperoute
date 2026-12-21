import type { Match, MatchPost } from "@shaperoute/shared-types";

import { keptHeat, minuteOfSaved } from "./MatchPage";
import { leastScore, minuteOf, type MatchUnderWay } from "./matchState";

/** The minutes of the goals as the post keeps them: the timed ones in
 * their order, then one null for each added at the end, as the API gives
 * them (GET /drawings/{id}/match). */
function inPostOrder(minutes: readonly (number | null)[]): (number | null)[] {
  const timed = minutes.filter((minute): minute is number => minute !== null);
  return [...timed, ...minutes.filter((minute) => minute === null)];
}

/**
 * The match just ended as its post will show it (TASK-552 part G2, part 0
 * choice 11): the Story is the picture of the post's card, before the run
 * is saved or seen in the Feed. The score as it goes to the API, the
 * player's goals with the minute they are shown with at the end. Indoors
 * (no track) without the pitch, as the API answers.
 */
export function matchPostOfLive(match: MatchUnderWay, indoor: boolean): MatchPost {
  const pitch = indoor ? null : (match.pitch ?? null);
  return {
    activity: match.sport,
    indoor,
    format: match.setup.format,
    team: match.setup.team,
    opponent: match.setup.opponent,
    score_us: Math.max(match.scoreUs, leastScore(match)),
    score_them: match.scoreThem,
    goals: inPostOrder(
      match.events
        .filter((event) => event.kind === "goal")
        .map((event) => minuteOf(match, event)),
    ),
    pitch,
    heat: pitch === null ? null : (match.heat ?? null),
  };
}

/**
 * A saved match (GET /me/matches/{key}) as its post shows it: «Share» of a
 * run of «My activities» (part G2). `indoor`: the run has no track.
 */
export function matchPostOfSaved(match: Match, indoor: boolean): MatchPost {
  const pitch = indoor ? null : match.pitch;
  return {
    activity: match.activity,
    indoor,
    format: match.format,
    team: match.team,
    opponent: match.opponent,
    score_us: match.score_us,
    score_them: match.score_them,
    goals: inPostOrder(
      match.events
        .filter((event) => event.kind === "goal")
        .map((event) => minuteOfSaved(match, event)),
    ),
    pitch,
    heat: pitch === null ? null : keptHeat(match),
  };
}
