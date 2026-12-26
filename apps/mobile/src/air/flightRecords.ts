import { activityKey } from "../activities/activityKey";
import type { FlightBest, FlightBests } from "../api/flightBests";
import { metresBetween } from "../map/coordinates";
import { pausedMs, type Track, type TrackFix } from "../navigation/trackRecorder";
import type { Units } from "../units/units";
import { bestRows } from "./FlightBests";

/**
 * The records of the air a flight just beat (TASK-665, ADR-0375). Its
 * numbers are those the API will keep for «Your best flights» (run_stats.py
 * flight_bests), not those the end of the flight rounds for itself, so a
 * line never says what the records will not.
 */

/** A flight alone: its key among the activities and its own numbers, in the
 * shape of the records. */
export type FlownFlight = { id: string; bests: FlightBests };

/** A record as it is read: which one, and its value written. */
export type FlightRecord = ReturnType<typeof bestRows>[number];

/** What the API leaves out of a track (route_engine track_score.py
 * clean_track): a fix less sure than this, a step shorter than this, and one
 * faster than this, which a wing with the wind behind it does pass. */
const MAX_ACCURACY_M = 40;
const MIN_STEP_M = 1;
const MAX_STEP_MPS = 12;

/** The metres and the seconds the API will keep of `track` (activities.py
 * `recorded`): of the fixes it believes, without the pauses. */
export function countedByApi(track: Track): { metres: number; seconds: number } {
  const kept: TrackFix[] = [];
  let metres = 0;
  for (const fix of track.fixes) {
    if ((fix.accuracyM ?? 0) > MAX_ACCURACY_M) {
      continue;
    }
    const last = kept[kept.length - 1];
    if (last !== undefined) {
      const step = metresBetween(last.point, fix.point);
      const seconds = (fix.timeMs - last.timeMs) / 1000;
      if (step < MIN_STEP_M || seconds <= 0 || step / seconds > MAX_STEP_MPS) {
        continue;
      }
      const stopped = (track.pauses ?? []).some(
        (pause) =>
          pause.auto !== true &&
          last.timeMs <= pause.fromMs &&
          pause.fromMs < fix.timeMs,
      );
      metres += stopped ? 0 : step;
    }
    kept.push(fix);
  }
  if (kept.length < 2) {
    return { metres: 0, seconds: 0 };
  }
  const from = kept[0].timeMs;
  const to = kept[kept.length - 1].timeMs;
  return {
    metres: Math.round(metres),
    seconds: Math.round(Math.max(0, to - from - pausedMs(track, from, to)) / 1000),
  };
}

/**
 * The flight of `track`: its highest point in metres and its top speed in
 * metres a second as the end of the flight counts them (`highestM`,
 * `topMps`), its time without the pauses and its metres, as the API counts them. A number not known,
 * or zero, is none, as on the API. Null without a fix.
 */
export function flownFlight(
  track: Track,
  highestM: number | null,
  topMps: number | null,
): FlownFlight | null {
  const first = track.fixes[0];
  if (first === undefined) {
    return null;
  }
  const id = activityKey(first);
  const started_at = new Date(first.timeMs).toISOString();
  const counted = countedByApi(track);
  const best = (value: number | null): FlightBest | null =>
    value === null || value <= 0 ? null : { id, started_at, value };
  return {
    id,
    bests: {
      highest: best(highestM),
      longest: best(counted.seconds),
      farthest: best(counted.metres),
      // To the hundredth, as it is sent (activities/runStatsOut.ts).
      fastest: best(topMps === null ? null : Math.round(topMps * 100) / 100),
    },
  };
}

/** The best of each kind among `all`. One made in the flight `own` is left
 * out: a flight is never compared with itself. */
export function bestsAmong(all: readonly FlightBests[], own: string): FlightBests {
  const best = (kind: keyof FlightBests): FlightBest | null =>
    all.reduce<FlightBest | null>((top, bests) => {
      const one = bests[kind];
      return one !== null && one.id !== own && (top === null || one.value > top.value)
        ? one
        : top;
    }, null);
  return {
    highest: best("highest"),
    longest: best("longest"),
    farthest: best("farthest"),
    fastest: best("fastest"),
  };
}

/**
 * The records of `before` that the flight `now` beats, in their order. Only
 * what one can see: a value that reads the same as the old record in `units`
 * is no record. Nor is one with nothing before it: the first flight of all
 * has none.
 */
export function recordsBeaten(
  now: FlightBests,
  before: FlightBests,
  units: Units,
): FlightRecord[] {
  const read = new Map(bestRows(before, units).map((row) => [row.key, row.value]));
  return bestRows(now, units).filter((row) => {
    const mine = now[row.key];
    const old = before[row.key];
    return (
      mine !== null &&
      old !== null &&
      mine.value > old.value &&
      read.get(row.key) !== row.value
    );
  });
}
