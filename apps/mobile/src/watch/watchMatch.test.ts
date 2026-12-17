import { basketWhistle, newBasket } from "../match/basketState";
import { endMatch, minuteOf, newMatch, whistle } from "../match/matchState";
import { newTennis, tennisGame, withTennisSetup } from "../match/tennisState";
import {
  applyWatchMessage,
  type LiveMatch,
  NO_LEDGER,
  type WatchLedger,
  WATCH_TAPS_SEEN,
  watchKeysOf,
  watchMatchCard,
} from "./watchMatch";
import {
  decodeWatchMessage,
  encodeWatchMessage,
  type WatchMessage,
} from "./watchMessages";

// The match from the wrist (TASK-552 part F): the card the watch is sent,
// and its taps on the phone's match. Pure: times are made up.

const T0 = Date.UTC(2026, 11, 16, 9, 0, 0);
const MIN = 60_000;

function tapOf(id: string, key: string, atMs: number): WatchMessage {
  return { type: "matchTap", id, key, atMs, at: atMs + 200 };
}

function undoOf(id: string): WatchMessage {
  return { type: "matchUndo", id, at: T0 };
}

/** A football match whose first half began at T0 + 1'. */
function football(): LiveMatch {
  return { kind: "football", match: whistle(newMatch("football", T0), T0 + MIN) };
}

function apply(
  live: LiveMatch,
  messages: WatchMessage[],
  nowMs = T0 + 90 * MIN,
  ledger: WatchLedger = NO_LEDGER,
): { live: LiveMatch; ledger: WatchLedger } {
  return messages.reduce(
    (state, message) => applyWatchMessage(state.live, state.ledger, message, nowMs),
    { live, ledger },
  );
}

describe("the card the wrist is sent", () => {
  it("has the phone's buttons for each sport, in their order", () => {
    expect(watchKeysOf(football())).toEqual(["goal", "assist", "yellow", "red"]);
    expect(watchKeysOf({ kind: "basketball", match: newBasket(T0) })).toEqual([
      "two",
      "three",
      "free_throw",
      "rebound",
      "assist",
      "foul",
    ]);
    expect(watchKeysOf({ kind: "tennis", match: newTennis("padel", T0) })).toEqual([
      "us",
      "them",
      "ace",
      "double_fault",
      "winner",
      "error",
    ]);
  });

  it("says a football half, its start and the minutes before it", () => {
    const { live } = apply(football(), [tapOf("a", "goal", T0 + 23 * MIN)]);
    expect(watchMatchCard(live)).toEqual({
      sport: "football",
      keys: ["goal", "assist", "yellow", "red"],
      counts: [1, 0, 0, 0],
      phase: "period",
      period: 1,
      periodFromMs: T0 + MIN,
      baseMinutes: 0,
      scoreUs: 1,
      scoreThem: 0,
      games: null,
    });
    if (live.kind !== "football") {
      throw new Error("football");
    }
    const breakTime = whistle(live.match, T0 + 46 * MIN);
    expect(watchMatchCard({ kind: "football", match: breakTime })).toMatchObject({
      phase: "break",
      period: 1,
      periodFromMs: null,
    });
    const second = whistle(breakTime, T0 + 60 * MIN);
    expect(watchMatchCard({ kind: "football", match: second })).toMatchObject({
      phase: "period",
      period: 2,
      periodFromMs: T0 + 60 * MIN,
      baseMinutes: 45,
    });
    const over = endMatch(second, T0 + 100 * MIN);
    expect(watchMatchCard({ kind: "football", match: over })).toMatchObject({
      phase: "over",
      periodFromMs: null,
    });
  });

  it("says a basketball quarter and its pause", () => {
    const quarter = basketWhistle(newBasket(T0), T0 + MIN);
    expect(watchMatchCard({ kind: "basketball", match: quarter })).toMatchObject({
      sport: "basketball",
      phase: "period",
      period: 1,
      periodFromMs: T0 + MIN,
      counts: [0, 0, 0, 0, 0, 0],
    });
    const pause = basketWhistle(quarter, T0 + 11 * MIN);
    expect(watchMatchCard({ kind: "basketball", match: pause })).toMatchObject({
      phase: "break",
      period: 1,
      periodFromMs: null,
    });
  });

  it("says the games of the set on and the sets won", () => {
    const started = withTennisSetup(
      newTennis("tennis", T0),
      { format: "singles", side: null, team: null, opponent: null },
      T0,
    );
    let match = started;
    for (let i = 0; i < 6; i += 1) {
      match = tennisGame(match, "us", T0 + (i + 1) * 4 * MIN);
    }
    match = tennisGame(match, "them", T0 + 30 * MIN);
    const card = watchMatchCard({ kind: "tennis", match });
    expect(card).toMatchObject({
      sport: "tennis",
      phase: "period",
      period: 2,
      scoreUs: 1,
      scoreThem: 0,
      games: { us: 0, them: 1 },
    });
    expect(card.counts.slice(0, 2)).toEqual([0, 1]);
  });

  it("is a message the watch reads back as it is", () => {
    const message: WatchMessage = {
      type: "match",
      ...watchMatchCard(football()),
      at: T0,
    };
    expect(decodeWatchMessage(encodeWatchMessage(message))).toEqual({
      ok: true,
      message,
    });
  });
});

describe("a tap from the wrist", () => {
  it("counts at the minute it was pressed, not when it arrives", () => {
    const { live } = apply(
      football(),
      [tapOf("a", "goal", T0 + 23 * MIN)],
      T0 + 40 * MIN,
    );
    if (live.kind !== "football") {
      throw new Error("football");
    }
    expect(live.match.events).toEqual([{ kind: "goal", atMs: T0 + 23 * MIN }]);
    expect(minuteOf(live.match, live.match.events[0])).toBe(23);
  });

  it("pressed in a half counts in it even when it arrives in the break", () => {
    const first = football();
    if (first.kind !== "football") {
      throw new Error("football");
    }
    const breakTime: LiveMatch = {
      kind: "football",
      match: whistle(first.match, T0 + 46 * MIN),
    };
    const { live } = apply(breakTime, [tapOf("a", "assist", T0 + 44 * MIN)]);
    expect(live.match.events).toEqual([{ kind: "assist", atMs: T0 + 44 * MIN }]);
  });

  it("pressed in the break counts without a minute, as on the phone", () => {
    const first = football();
    if (first.kind !== "football") {
      throw new Error("football");
    }
    const breakTime: LiveMatch = {
      kind: "football",
      match: whistle(first.match, T0 + 46 * MIN),
    };
    const { live } = apply(breakTime, [tapOf("a", "yellow", T0 + 50 * MIN)]);
    expect(live.match.events).toEqual([{ kind: "yellow", atMs: null }]);
  });

  it("counts once, however often it comes", () => {
    const tap = tapOf("a", "goal", T0 + 5 * MIN);
    const { live } = apply(football(), [tap, tap, tap]);
    expect(live.match.events).toHaveLength(1);
  });

  it("is left out past the phone's limits, and the wrist is put right", () => {
    const { live } = apply(football(), [
      tapOf("a", "red", T0 + 5 * MIN),
      tapOf("b", "red", T0 + 6 * MIN),
    ]);
    expect(watchMatchCard(live).counts).toEqual([0, 0, 0, 1]);
  });

  it("of a button the sport does not have changes nothing", () => {
    const start = football();
    const { live } = apply(start, [tapOf("a", "three", T0 + 5 * MIN)]);
    expect(live).toBe(start);
  });

  it("from a clock a little ahead counts no later than now", () => {
    const { live } = apply(
      football(),
      [tapOf("a", "goal", T0 + 99 * MIN)],
      T0 + 20 * MIN,
    );
    expect(live.match.events).toEqual([{ kind: "goal", atMs: T0 + 20 * MIN }]);
  });

  it("raises a basketball score and counts in its quarter", () => {
    const live: LiveMatch = {
      kind: "basketball",
      match: basketWhistle(newBasket(T0), T0 + MIN),
    };
    const next = apply(live, [
      tapOf("a", "three", T0 + 3 * MIN),
      tapOf("b", "two", T0 + 4 * MIN),
    ]).live;
    expect(watchMatchCard(next)).toMatchObject({
      scoreUs: 5,
      counts: [1, 1, 0, 0, 0, 0],
    });
    expect(next.match.events).toEqual([
      { kind: "three", atMs: T0 + 3 * MIN },
      { kind: "two", atMs: T0 + 4 * MIN },
    ]);
  });

  it("gives a game of tennis to the side pressed", () => {
    const live: LiveMatch = {
      kind: "tennis",
      match: withTennisSetup(
        newTennis("padel", T0),
        { format: null, side: "left_side", team: null, opponent: null },
        T0,
      ),
    };
    const next = apply(live, [
      tapOf("a", "them", T0 + 4 * MIN),
      tapOf("b", "ace", T0 + 5 * MIN),
    ]).live;
    expect(watchMatchCard(next)).toMatchObject({
      games: { us: 0, them: 1 },
      counts: [0, 1, 1, 0, 0, 0],
    });
  });

  it("keeps no more ids than it needs", () => {
    let state = { live: football(), ledger: NO_LEDGER };
    for (let i = 0; i < WATCH_TAPS_SEEN + 5; i += 1) {
      state = applyWatchMessage(
        state.live,
        state.ledger,
        tapOf(`t${i}`, "yellow", T0 + 2 * MIN),
        T0 + 3 * MIN,
      );
    }
    expect(state.ledger.seen).toHaveLength(WATCH_TAPS_SEEN);
  });
});

describe("«Undo» on the wrist", () => {
  it("takes back its last tap, and the point it raised", () => {
    const { live } = apply(football(), [tapOf("a", "goal", T0 + 5 * MIN), undoOf("a")]);
    expect(live.match.events).toEqual([]);
    expect(watchMatchCard(live).scoreUs).toBe(0);
  });

  it("takes back nothing once the phone tapped after it", () => {
    const after = apply(football(), [tapOf("a", "goal", T0 + 5 * MIN)]);
    if (after.live.kind !== "football") {
      throw new Error("football");
    }
    const phoneTapped: LiveMatch = {
      kind: "football",
      match: {
        ...after.live.match,
        events: [...after.live.match.events, { kind: "assist", atMs: T0 + 6 * MIN }],
      },
    };
    const { live } = apply(phoneTapped, [undoOf("a")], T0 + 90 * MIN, after.ledger);
    expect(live).toBe(phoneTapped);
  });

  it("of another tap, or twice, takes back nothing more", () => {
    const { live } = apply(football(), [
      tapOf("a", "goal", T0 + 5 * MIN),
      tapOf("b", "goal", T0 + 6 * MIN),
      undoOf("a"),
      undoOf("b"),
      undoOf("b"),
    ]);
    expect(live.match.events).toEqual([{ kind: "goal", atMs: T0 + 5 * MIN }]);
  });

  it("takes back a game of tennis", () => {
    const live: LiveMatch = {
      kind: "tennis",
      match: withTennisSetup(
        newTennis("tennis", T0),
        { format: "doubles", side: null, team: null, opponent: null },
        T0,
      ),
    };
    const next = apply(live, [tapOf("a", "us", T0 + 4 * MIN), undoOf("a")]).live;
    expect(watchMatchCard(next).games).toEqual({ us: 0, them: 0 });
  });
});
