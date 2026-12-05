import { MATCH_SPORTS, type MatchSport } from "@shaperoute/shared-types";

/**
 * The sports of a match with its own numbers (TASK-552 part B3, ADR-0436):
 * football and five-a-side. Basketball, tennis and padel get theirs in
 * parts D and H.
 */
export function isMatchSport(activity: string): activity is MatchSport {
  return (MATCH_SPORTS as readonly string[]).includes(activity);
}
