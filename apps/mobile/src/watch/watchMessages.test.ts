import { readFileSync } from "fs";
import path from "path";

import {
  WATCH_COMMANDS,
  WATCH_MATCH_KEYS_MAX,
  WATCH_MATCH_SPORTS,
  WATCH_PHASES,
  WATCH_PROTOCOL_VERSION,
  decodeWatchMessage,
  encodeWatchMessage,
  type WatchMessage,
} from "./watchMessages";

/** The JSON in targets/watch/Core/Fixtures/, which the watch's XCTest reads
 * too. */
function fixture<T>(name: string): T {
  const file = path.join(
    __dirname,
    "..",
    "..",
    "targets",
    "watch",
    "Core",
    "Fixtures",
    name,
  );
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

type Valid = { name: string; json: unknown; encoded?: unknown };
type Invalid = { name: string; json: unknown; error: string };
const MESSAGES = fixture<{ valid: Valid[]; invalid: Invalid[] }>("messages.json");
const TRANSITIONS = fixture<{ phases: string[]; events: string[] }>("transitions.json");

describe("the watch's messages", () => {
  it.each(MESSAGES.valid.map((entry) => [entry.name, entry] as const))(
    "read and write back: %s",
    (_name, entry) => {
      const read = decodeWatchMessage(entry.json);
      if (!read.ok) {
        throw new Error(`refused: ${read.error}`);
      }
      expect(encodeWatchMessage(read.message)).toEqual(entry.encoded ?? entry.json);
    },
  );

  it.each(MESSAGES.invalid.map((entry) => [entry.name, entry] as const))(
    "are refused with the watch's code: %s",
    (_name, entry) => {
      expect(decodeWatchMessage(entry.json)).toEqual({ ok: false, error: entry.error });
    },
  );

  it("have the phases of the watch's state machine, and its commands", () => {
    expect([...WATCH_PHASES]).toEqual(TRANSITIONS.phases);
    for (const command of WATCH_COMMANDS) {
      expect(TRANSITIONS.events).toContain(command);
    }
  });

  it("say their version", () => {
    const message: WatchMessage = { type: "heartRate", bpm: 120, at: 5 };
    expect(encodeWatchMessage(message)).toEqual({
      v: WATCH_PROTOCOL_VERSION,
      type: "heartRate",
      bpm: 120,
      at: 5,
    });
  });

  it("read a start with its sport", () => {
    const read = decodeWatchMessage(
      encodeWatchMessage({
        type: "command",
        command: "start",
        activity: "cycling",
        from: "phone",
        at: 9,
      }),
    );
    expect(read).toEqual({
      ok: true,
      message: {
        type: "command",
        command: "start",
        activity: "cycling",
        from: "phone",
        at: 9,
      },
    });
  });
});

/** TASK-552 part F: the match's messages, in a file of their own so that
 * the watch's XCTest of messages.json stays as it is until WatchCore reads
 * them (part F2a). */
const MATCH_MESSAGES = fixture<{ valid: Valid[]; invalid: Invalid[] }>(
  "match-messages.json",
);

describe("the match's messages", () => {
  it.each(MATCH_MESSAGES.valid.map((entry) => [entry.name, entry] as const))(
    "read and write back: %s",
    (_name, entry) => {
      const read = decodeWatchMessage(entry.json);
      if (!read.ok) {
        throw new Error(`refused: ${read.error}`);
      }
      expect(encodeWatchMessage(read.message)).toEqual(entry.encoded ?? entry.json);
    },
  );

  it.each(MATCH_MESSAGES.invalid.map((entry) => [entry.name, entry] as const))(
    "are refused with the watch's code: %s",
    (_name, entry) => {
      expect(decodeWatchMessage(entry.json)).toEqual({ ok: false, error: entry.error });
    },
  );

  it("have every sport of the wrist and no more buttons than it takes", () => {
    expect([...WATCH_MATCH_SPORTS]).toEqual([
      "football",
      "futsal",
      "basketball",
      "tennis",
      "padel",
      "golf",
    ]);
    const keys = Array.from({ length: WATCH_MATCH_KEYS_MAX + 1 }, (_, i) => `k${i}`);
    const card = {
      v: 1,
      type: "match",
      sport: "football",
      keys,
      counts: keys.map(() => 0),
      phase: "before",
      period: 0,
      periodFromMs: null,
      baseMinutes: 0,
      scoreUs: 0,
      scoreThem: 0,
      games: null,
      at: 1,
    };
    expect(decodeWatchMessage(card)).toEqual({ ok: false, error: "invalidField" });
    expect(decodeWatchMessage({ ...card, keys: ["goal"], counts: [1000] })).toEqual({
      ok: false,
      error: "invalidField",
    });
  });
});
