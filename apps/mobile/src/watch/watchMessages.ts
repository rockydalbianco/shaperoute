/**
 * The messages between the phone and the Apple Watch (TASK-370 part A1,
 * ADR-0314), as WatchConnectivity carries them: an object of JSON values.
 * The watch reads and writes the same ones in Swift
 * (targets/watch/Core/Sources/WatchCore/WatchMessage.swift), and both are
 * tested on targets/watch/Core/Fixtures/messages.json. Pure: no native code.
 *
 * Every message says its version `v`. A side reads the versions up to its
 * own and refuses a newer one, since the watch app is not updated by an
 * OTA; a later version only adds fields, and the ones a side does not know
 * are left out. Times are milliseconds since 1970, distances metres.
 * A message of a type a side does not know is left out too (`unknownType`):
 * so «route» and «routes» (part B3a), and the match's «match», «matchTap»
 * and «matchUndo» (TASK-552 part F), came without a new version.
 */

import { decodeWatchRoute, isEmptyField, type WatchRoute } from "./watchRoute";

export const WATCH_PROTOCOL_VERSION = 1;

/** Where a workout is, in the order it goes through them: the phases of the
 * watch's state machine (targets/watch/Core/Fixtures/transitions.json). */
export const WATCH_PHASES = [
  "ready",
  "countdown",
  "running",
  "paused",
  "finished",
] as const;
export type WatchPhase = (typeof WATCH_PHASES)[number];

/** What either side asks of the workout. */
export const WATCH_COMMANDS = ["start", "pause", "resume", "end"] as const;
export type WatchCommand = (typeof WATCH_COMMANDS)[number];

export type WatchSide = "phone" | "watch";

/** The units the phone shows distances in (TASK-182): the watch writes its
 * numbers in them too (TASK-370 part A3). */
export const WATCH_UNITS = ["km", "mi"] as const;
export type WatchUnits = (typeof WATCH_UNITS)[number];

export type WatchMessage =
  /** A start says the sport: an activity of the app, which a watch older
   * than the phone may not know. */
  | { type: "command"; command: "start"; activity: string; from: WatchSide; at: number }
  | {
      type: "command";
      command: Exclude<WatchCommand, "start">;
      from: WatchSide;
      at: number;
    }
  /** Where the workout of `from` is, sent at each change and now and then. */
  | {
      type: "state";
      phase: WatchPhase;
      activity: string;
      from: WatchSide;
      at: number;
      movingMs: number;
      distanceM: number;
    }
  /** The heart rate the watch measures, beats per minute. */
  | { type: "heartRate"; bpm: number; at: number }
  /** What the runner chose on the phone, for the watch to keep (part A3):
   * sent with transferUserInfo, so it arrives also later. From part B5 the
   * heart rate zones too, when the phone has them: the six limits, from the
   * bottom of zone 1 to the max heart rate. */
  | { type: "settings"; units: WatchUnits; heartZones?: number[]; at: number }
  /** A route for the watch to follow on its own (part B3a): one sent with
   * «Send to watch», or a favorite. Sent with transferUserInfo. */
  | { type: "route"; route: WatchRoute; favorite: boolean; at: number }
  /** The keys of all the favorites: the watch keeps those, and lets go of
   * a favorite no longer among them. */
  | { type: "routes"; favorites: string[]; at: number }
  /** The match on the phone (TASK-552 part F, ADR-0436), for the wrist's
   * buttons: sent at each change while a match is recorded. */
  | ({ type: "match"; at: number } & WatchMatchCard)
  /** A button pressed on the wrist: `id` names it once, `atMs` is when, on
   * the watch's clock. */
  | { type: "matchTap"; id: string; key: string; atMs: number; at: number }
  /** «Undo» on the wrist: takes back the tap `id`, if it is still the last. */
  | { type: "matchUndo"; id: string; at: number };

/** The sports whose match the wrist shows (TASK-552 part F). */
export const WATCH_MATCH_SPORTS = [
  "football",
  "futsal",
  "basketball",
  "tennis",
  "padel",
  "golf",
] as const;
export type WatchMatchSport = (typeof WATCH_MATCH_SPORTS)[number];

/** Where the match is: before its first period, in one, between two, over. */
export const WATCH_MATCH_PHASES = ["before", "period", "break", "over"] as const;
export type WatchMatchPhase = (typeof WATCH_MATCH_PHASES)[number];

/** The most buttons a match has, and the most a count says. */
export const WATCH_MATCH_KEYS_MAX = 12;
export const WATCH_MATCH_COUNT_MAX = 999;
/** The longest id of a tap (a UUID has 36 characters). */
export const WATCH_MATCH_ID_MAX = 64;

/** What the wrist shows of the match: no text, the watch writes its own.
 * A round of golf (part F4) says its hole as `period`, its strokes as
 * `scoreUs` and the par of the holes played with a par as `scoreThem`. */
export type WatchMatchCard = {
  sport: WatchMatchSport;
  /** The buttons in their order, as the API names the taps (and «us» and
   * «them» for a point of tennis or padel, whose counts are the games of
   * the set on); `counts` has one for each. */
  keys: string[];
  counts: number[];
  phase: WatchMatchPhase;
  /** The period on, or the last one ended; 0 before the first. */
  period: number;
  /** When the period on began, on the phone's clock; null outside one. */
  periodFromMs: number | null;
  /** The minutes counted before the period on (football's second half
   * counts on from the first), added to its own. */
  baseMinutes: number;
  scoreUs: number;
  scoreThem: number;
  /** Tennis and padel: the games of the set on; null otherwise. */
  games: { us: number; them: number } | null;
  /** Tennis and padel (part F6): the points of the game on, counted one by
   * one (0, 1, 2, 3 are 0, 15, 30 and 40), 0-0 outside a set. Absent in the
   * other sports, and from a phone that counted games alone: the wrist
   * shows the games then. */
  points?: { us: number; them: number };
};

/** Why a message was not read: the same codes as the watch's. */
export type WatchMessageError =
  "notAnObject" | "unsupportedVersion" | "unknownType" | "invalidField";

export type WatchRead =
  { ok: true; message: WatchMessage } | { ok: false; error: WatchMessageError };

type Fields = Record<string, unknown>;

/** Thrown inside decodeWatchMessage only, for a field that is not right. */
class InvalidField extends Error {}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function time(value: unknown): number {
  if (!isInteger(value) || value < 0) {
    throw new InvalidField();
  }
  return value;
}

function side(value: unknown): WatchSide {
  if (value !== "phone" && value !== "watch") {
    throw new InvalidField();
  }
  return value;
}

function activity(value: unknown): string {
  if (typeof value !== "string" || value === "") {
    throw new InvalidField();
  }
  return value;
}

function oneOf<T extends string>(names: readonly T[], value: unknown): T {
  const found = names.find((name) => name === value);
  if (found === undefined) {
    throw new InvalidField();
  }
  return found;
}

/** The zones of a settings message (part B5): as many limits as the
 * phone's, whole beats in HEART_ZONE_BPM, each over the one before. */
export const HEART_ZONE_LIMITS = 6;
export const HEART_ZONE_BPM = { min: 30, max: 300 } as const;

function heartZones(value: unknown): number[] {
  if (
    !Array.isArray(value) ||
    value.length !== HEART_ZONE_LIMITS ||
    value.some(
      (bpm, i) =>
        !isInteger(bpm) ||
        bpm < HEART_ZONE_BPM.min ||
        bpm > HEART_ZONE_BPM.max ||
        (i > 0 && bpm <= value[i - 1]),
    )
  ) {
    throw new InvalidField();
  }
  return value as number[];
}

function count(value: unknown, most: number = WATCH_MATCH_COUNT_MAX): number {
  if (!isInteger(value) || value < 0 || value > most) {
    throw new InvalidField();
  }
  return value;
}

function tapId(value: unknown): string {
  if (typeof value !== "string" || value === "" || value.length > WATCH_MATCH_ID_MAX) {
    throw new InvalidField();
  }
  return value;
}

/** A count for each side: the games of a set, the points of a game. */
function pair(value: unknown): { us: number; them: number } {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new InvalidField();
  }
  const { us, them } = value as Fields;
  return { us: count(us), them: count(them) };
}

function matchCard(fields: Fields): WatchMatchCard {
  const { keys, counts, games, points, periodFromMs } = fields;
  if (
    !Array.isArray(keys) ||
    keys.length === 0 ||
    keys.length > WATCH_MATCH_KEYS_MAX ||
    keys.some((key) => typeof key !== "string" || key === "") ||
    new Set(keys).size !== keys.length ||
    !Array.isArray(counts) ||
    counts.length !== keys.length
  ) {
    throw new InvalidField();
  }
  return {
    sport: oneOf(WATCH_MATCH_SPORTS, fields.sport),
    keys: keys as string[],
    counts: counts.map((value) => count(value)),
    phase: oneOf(WATCH_MATCH_PHASES, fields.phase),
    period: count(fields.period, 99),
    periodFromMs: isEmptyField(periodFromMs) ? null : time(periodFromMs),
    baseMinutes: count(fields.baseMinutes),
    scoreUs: count(fields.scoreUs),
    scoreThem: count(fields.scoreThem),
    games: isEmptyField(games) ? null : pair(games),
    ...(isEmptyField(points) ? {} : { points: pair(points) }),
  };
}

function read(fields: Fields): WatchMessage | "unknownType" {
  switch (fields.type) {
    case "command": {
      const from = side(fields.from);
      const at = time(fields.at);
      const command = oneOf(WATCH_COMMANDS, fields.command);
      if (command === "start") {
        return {
          type: "command",
          command,
          activity: activity(fields.activity),
          from,
          at,
        };
      }
      return { type: "command", command, from, at };
    }
    case "state": {
      const phase = oneOf(WATCH_PHASES, fields.phase);
      const { movingMs, distanceM } = fields;
      if (!isInteger(movingMs) || movingMs < 0) {
        throw new InvalidField();
      }
      if (
        typeof distanceM !== "number" ||
        !Number.isFinite(distanceM) ||
        distanceM < 0
      ) {
        throw new InvalidField();
      }
      return {
        type: "state",
        phase,
        activity: activity(fields.activity),
        from: side(fields.from),
        at: time(fields.at),
        movingMs,
        distanceM,
      };
    }
    case "heartRate": {
      const { bpm } = fields;
      if (!isInteger(bpm) || bpm <= 0 || bpm > 300) {
        throw new InvalidField();
      }
      return { type: "heartRate", bpm, at: time(fields.at) };
    }
    case "settings": {
      const units = oneOf(WATCH_UNITS, fields.units);
      const at = time(fields.at);
      if (fields.heartZones === undefined) {
        return { type: "settings", units, at };
      }
      return { type: "settings", units, heartZones: heartZones(fields.heartZones), at };
    }
    case "route": {
      const route = decodeWatchRoute(fields.route);
      if (route === null || typeof fields.favorite !== "boolean") {
        throw new InvalidField();
      }
      return { type: "route", route, favorite: fields.favorite, at: time(fields.at) };
    }
    case "routes": {
      const { favorites } = fields;
      if (
        !Array.isArray(favorites) ||
        favorites.some((key) => typeof key !== "string" || key === "")
      ) {
        throw new InvalidField();
      }
      return { type: "routes", favorites: favorites as string[], at: time(fields.at) };
    }
    case "match":
      return { type: "match", ...matchCard(fields), at: time(fields.at) };
    case "matchTap": {
      const { key } = fields;
      if (typeof key !== "string" || key === "") {
        throw new InvalidField();
      }
      return {
        type: "matchTap",
        id: tapId(fields.id),
        key,
        atMs: time(fields.atMs),
        at: time(fields.at),
      };
    }
    case "matchUndo":
      return { type: "matchUndo", id: tapId(fields.id), at: time(fields.at) };
    default:
      if (typeof fields.type !== "string") {
        throw new InvalidField();
      }
      return "unknownType";
  }
}

/** The message in `value`, as WatchConnectivity or JSON.parse gives it. */
export function decodeWatchMessage(value: unknown): WatchRead {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "notAnObject" };
  }
  const fields = value as Fields;
  const version = fields.v;
  if (!isInteger(version) || version < 1) {
    return { ok: false, error: "invalidField" };
  }
  if (version > WATCH_PROTOCOL_VERSION) {
    return { ok: false, error: "unsupportedVersion" };
  }
  try {
    const message = read(fields);
    return message === "unknownType"
      ? { ok: false, error: message }
      : { ok: true, message };
  } catch (error) {
    if (error instanceof InvalidField) {
      return { ok: false, error: "invalidField" };
    }
    throw error;
  }
}

/** `message` as an object of JSON values, for WatchConnectivity. */
export function encodeWatchMessage(message: WatchMessage): Record<string, unknown> {
  return { v: WATCH_PROTOCOL_VERSION, ...message };
}
