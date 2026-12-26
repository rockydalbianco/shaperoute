import type { Sport } from "../sports/report";

/** Where the headphone was during a recording. */
export const PLACES = ["ear", "pocket", "boot", "shoe"] as const;

export type Place = (typeof PLACES)[number];

const two = (value: number) => String(value).padStart(2, "0");

/**
 * `airpods-ski-boot-20261226-101500.csv`: the sport, the place and when
 * the recording started, by the phone's clock. The time is in the name
 * only: the file itself says nothing of when or where.
 */
export function recordingName(sport: Sport, place: Place, startedAt: Date): string {
  const day = `${startedAt.getFullYear()}${two(startedAt.getMonth() + 1)}${two(startedAt.getDate())}`;
  const time = `${two(startedAt.getHours())}${two(startedAt.getMinutes())}${two(startedAt.getSeconds())}`;
  return `airpods-${sport}-${place}-${day}-${time}.csv`;
}

/** What a recording's name says, to list it: null for a file that is not
 * one of them. */
export function readName(
  name: string,
): { sport: string; place: string; started: string } | null {
  const found = /^airpods-([a-z]+)-([a-z]+)-(\d{8})-(\d{6})\.csv$/.exec(name);
  if (found === null) {
    return null;
  }
  const [, sport, place, day, time] = found;
  return {
    sport,
    place,
    // 26 Dec 10:15 would need the language's months: digits do for a tool.
    started: `${day.slice(6)}/${day.slice(4, 6)} ${time.slice(0, 2)}:${time.slice(2, 4)}`,
  };
}

/** Newest first: by the day and the time in the name, whatever the sport. */
export function newestFirst(names: readonly string[]): string[] {
  const when = (name: string) => name.slice(-19);
  return [...names].sort((one, other) => (when(one) < when(other) ? 1 : -1));
}
