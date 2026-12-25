import { readFileSync } from "fs";
import path from "path";

import {
  newTennis,
  setsLine,
  tennisCountOf,
  tennisPointOf,
  type TennisSide,
  type TennisSport,
  type TennisUnderWay,
  withTennisSetup,
} from "../match/tennisState";
import {
  applyWatchMessage,
  type LiveMatch,
  NO_LEDGER,
  type WatchLedger,
  watchMatchCard,
} from "./watchMatch";
import { matchOfWatchTrack } from "./watchMatchSeed";
import { decodeWatchMessage, encodeWatchMessage } from "./watchMessages";
import {
  decodeWatchTrack,
  MAX_WATCH_MATCH_TAPS,
  type WatchTrack,
  type WatchTrackTap,
} from "./watchTrack";

// Tennis and padel by points from the wrist (TASK-552 part F6, the user's
// «Sì, a punti» of 2026-12-25): the same touches give the same score on the
// phone and on the wrist, whoever counts. The touches and the scores are in
// targets/watch/Core/Fixtures/match-points.json, which the watch's XCTest
// reads too (TennisScoreTests.swift). A step is a button, how many times it
// is touched, and the score after: the sets won, the set on, its games, the
// points («1-0 2 4-3 40-30»; A is the advantage), or «over».

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

type Step = [key: string, times: number, score: string];
type Played = { name: string; sport: TennisSport; steps: Step[] };
type Message = { name: string; json: Record<string, unknown> };

const POINTS = JSON.parse(
  readFileSync(
    path.join(__dirname, "../../targets/watch/Core/Fixtures/match-points.json"),
    "utf8",
  ),
) as {
  messages: (Message & { score: string })[];
  gamesOnly: Message[];
  invalid: (Message & { error: string })[];
  matches: Played[];
};

const T0 = 1_800_000_000_000;
const END = T0 + 10 * 3_600_000;
const NOBODY = { format: null, side: null, team: null, opponent: null };

function started(sport: TennisSport): LiveMatch {
  return { kind: "tennis", match: withTennisSetup(newTennis(sport, T0), NOBODY, T0) };
}

function tennisOf(live: LiveMatch | null): TennisUnderWay {
  if (live?.kind !== "tennis") {
    throw new Error("not tennis");
  }
  return live.match;
}

/** The score as the fixture writes it, from the card the wrist is sent. */
function scoreOf(live: LiveMatch): string {
  const match = tennisOf(live);
  const { scoreUs, scoreThem, period, phase, games } = watchMatchCard(live);
  const sets = `${scoreUs}-${scoreThem} ${Math.max(1, period)}`;
  if (phase === "over" || games === null) {
    return `${sets} over`;
  }
  const said = (side: TennisSide) => {
    const point = tennisPointOf(match, side);
    return point === "advantage" ? "A" : String(point);
  };
  return `${sets} ${games.us}-${games.them} ${said("us")}-${said("them")}`;
}

/** The wrist as it plays a step: what it sends to the phone, and what it
 * keeps for the file when the phone is not there. */
type Wrist = { live: LiveMatch; ledger: WatchLedger; taps: WatchTrackTap[] };

function play(before: Wrist, key: string): Wrist {
  const atMs = T0 + 1000 * (before.ledger.seen.length + 1);
  if (key === "undo") {
    const { last } = before.ledger;
    if (last === null) {
      return before;
    }
    const next = applyWatchMessage(
      before.live,
      before.ledger,
      { type: "matchUndo", id: last.id, at: atMs },
      END,
    );
    return { ...next, taps: before.taps.filter((one) => one.id !== last.id) };
  }
  const id = `tap-${before.ledger.seen.length}`;
  const next = applyWatchMessage(
    before.live,
    before.ledger,
    { type: "matchTap", id, key, atMs, at: atMs },
    END,
  );
  return {
    ...next,
    taps: next.live === before.live ? before.taps : [...before.taps, { id, key, atMs }],
  };
}

function workout(activity: TennisSport, matchTaps: WatchTrackTap[]): WatchTrack {
  return {
    activity,
    startedAtMs: T0,
    endedAtMs: END,
    status: "stopped",
    route: null,
    fixes: [],
    pauses: [],
    distanceM: 0,
    movingMs: END - T0,
    kcal: null,
    heartAvgBpm: null,
    matchTaps,
  };
}

describe("the same touches, the same score", () => {
  it.each(POINTS.matches.map((one) => [one.name, one] as const))(
    "with the phone, and from the file of the watch alone: %s",
    (_name, { sport, steps }) => {
      let wrist: Wrist = { live: started(sport), ledger: NO_LEDGER, taps: [] };
      steps.forEach(([key, times, score], index) => {
        for (let i = 0; i < times; i += 1) {
          wrist = play(wrist, key);
        }
        const step = `${index + 1}. ${key} x${times}: `;
        expect(step + scoreOf(wrist.live)).toBe(step + score);
        if (wrist.taps.length > 0) {
          const alone = matchOfWatchTrack(workout(sport, wrist.taps), true);
          expect(step + scoreOf({ kind: "tennis", match: tennisOf(alone) })).toBe(
            step + score,
          );
        }
      });
    },
  );
});

describe("the card with the points", () => {
  it.each(POINTS.messages.map((one) => [one.name, one] as const))(
    "is read and written back: %s",
    (_name, { json }) => {
      const read = decodeWatchMessage(json);
      if (!read.ok) {
        throw new Error(`refused: ${read.error}`);
      }
      expect(encodeWatchMessage(read.message)).toEqual(json);
    },
  );

  it.each(POINTS.gamesOnly.map((one) => [one.name, one] as const))(
    "of a phone that counts games alone has none: %s",
    (_name, { json }) => {
      for (const from of [json, { ...json, points: null }]) {
        const read = decodeWatchMessage(from);
        expect(read.ok && read.message).toMatchObject({ games: json.games });
        expect(read.ok && "points" in read.message).toBe(false);
      }
    },
  );

  it.each(POINTS.invalid.map((one) => [one.name, one] as const))(
    "is refused with the watch's code: %s",
    (_name, { json, error }) => {
      expect(decodeWatchMessage(json)).toEqual({ ok: false, error });
    },
  );

  it("is for a watch of before what it was: the games, in their fields", () => {
    let wrist: Wrist = { live: started("tennis"), ledger: NO_LEDGER, taps: [] };
    for (const key of ["us", "us", "us", "us", "them", "ace"]) {
      wrist = play(wrist, key);
    }
    const { points, ...before } = watchMatchCard(wrist.live);
    expect(points).toEqual({ us: 0, them: 1 });
    expect(before).toEqual({
      sport: "tennis",
      keys: ["us", "them", "ace", "double_fault", "winner", "error"],
      counts: [1, 0, 1, 0, 0, 0],
      phase: "period",
      period: 1,
      periodFromMs: T0,
      baseMinutes: 0,
      scoreUs: 0,
      scoreThem: 0,
      games: { us: 1, them: 0 },
    });
  });

  it("says no points before «Done», nor of a game left at the end", () => {
    const before: LiveMatch = { kind: "tennis", match: newTennis("padel", T0) };
    expect(watchMatchCard(before)).toMatchObject({
      phase: "before",
      games: null,
      points: { us: 0, them: 0 },
    });
    const wrist = play(
      { live: started("padel"), ledger: NO_LEDGER, taps: [] },
      "them",
    );
    const over = { ...tennisOf(wrist.live), endedMs: END };
    expect(watchMatchCard({ kind: "tennis", match: over })).toMatchObject({
      phase: "over",
      games: null,
      points: { us: 0, them: 0 },
    });
  });
});

describe("the file of a long match", () => {
  /** Tennis as long as the file takes: five sets to the tie-break, each
   * game after thirty points, and aces up to the last tap. */
  function longest(): WatchTrackTap[] {
    const keys: string[] = [];
    for (let set = 0; set < 5; set += 1) {
      for (let game = 0; game < 13; game += 1) {
        const winner = (game < 12 ? game : set) % 2 === 0 ? "us" : "them";
        for (let i = 0; i < 14; i += 1) {
          keys.push("us", "them");
        }
        keys.push(winner, winner);
      }
    }
    while (keys.length < MAX_WATCH_MATCH_TAPS) {
      keys.push("ace");
    }
    return keys.map((key, i) => ({
      id: `6F1C2A4E-0B7D-4E57-9C1A-${String(i).padStart(12, "0")}`,
      key,
      atMs: T0 + 5000 * (i + 1),
    }));
  }

  it("has all its points, and the phone plays it again", () => {
    const read = decodeWatchTrack(
      JSON.parse(JSON.stringify({ v: 1, ...workout("tennis", longest()) })),
    );
    expect(read.ok && read.track.matchTaps).toHaveLength(MAX_WATCH_MATCH_TAPS);
    const match = tennisOf(read.ok ? matchOfWatchTrack(read.track, true) : null);
    expect(scoreOf({ kind: "tennis", match })).toBe("3-2 5 over");
    expect(setsLine(match.sets)).toBe("7-6 6-7 7-6 6-7 7-6");
    expect(tennisCountOf(match, "ace")).toBe(50);
  });

  it("of a watch of before, up to 400 taps, is read: each is a point", () => {
    const taps = longest().slice(0, 400);
    const read = decodeWatchTrack({ v: 1, ...workout("padel", taps) });
    expect(read.ok && read.track.matchTaps).toEqual(taps);
    const match = tennisOf(read.ok ? matchOfWatchTrack(read.track, true) : null);
    expect(scoreOf({ kind: "tennis", match })).toBe("1-0 2 0-0 40-40");
  });
});
