import { setCurrentOwner } from "../account/currentOwner";
import { newGolfRound } from "../golf/golfState";
import { loadGolfRound, saveGolfRound } from "../golf/golfStore";
import { basketPointsOf, newBasket } from "../match/basketState";
import { loadCourtMatch, saveCourtMatch } from "../match/courtStore";
import { countOf, newMatch, tap, whistle } from "../match/matchState";
import { keepMatchOfRun } from "../match/matchOut";
import { loadMatch, saveMatch } from "../match/matchStore";
import { newTennis, tennisCountOf, tennisTap } from "../match/tennisState";
import { loadTennisMatch, saveTennisMatch } from "../match/tennisStore";
import { FREE_ROUTE } from "../navigation/freeRun";
import { clearRun, startRun } from "../navigation/trackStore";
import { matchOfWatchTrack, seedWatchMatch } from "./watchMatchSeed";
import { watchRunOf } from "./watchRun";
import type { WatchTrack, WatchTrackTap } from "./watchTrack";

// A match recorded with the watch alone (TASK-552 part F1b): its taps on
// the wrist become the match the end finds, once.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);

const T0 = 1_800_000_000_000;
const ON = { on: true, courtOn: true, nowMs: T0 + 3_600_000 };

function workout(activity: string, matchTaps?: WatchTrackTap[]): WatchTrack {
  return {
    activity,
    startedAtMs: T0,
    endedAtMs: T0 + 3_000_000,
    status: "stopped",
    route: null,
    fixes: [
      { point: [46.01, 11.29], timeMs: T0 + 10_000, accuracyM: 5, altitudeM: null },
      {
        point: [46.0101, 11.29],
        timeMs: T0 + 2_990_000,
        accuracyM: 5,
        altitudeM: null,
      },
    ],
    pauses: [],
    distanceM: 4000,
    movingMs: 3_000_000,
    kcal: null,
    heartAvgBpm: null,
    ...(matchTaps === undefined ? {} : { matchTaps }),
  };
}

function taps(...keys: string[]): WatchTrackTap[] {
  return keys.map((key, i) => ({ id: `tap-${i}`, key, atMs: T0 + 60_000 * (i + 1) }));
}

/** A run of the phone from `atMs`, 40 minutes long, not saved yet. */
function phoneRun(atMs: number): void {
  const run = startRun(FREE_ROUTE, atMs);
  for (const minute of [0, 20, 40]) {
    run.onFix(
      {
        point: [46.01 + minute / 10_000, 11.29],
        timeMs: atMs + minute * 60_000,
        accuracyM: 5,
      },
      false,
    );
  }
  run.stop();
}

beforeEach(() => {
  written.clear();
  clearRun();
  setCurrentOwner(7);
});

describe("the match of a workout of the watch alone", () => {
  it("counts the taps of football, without a minute", () => {
    const live = matchOfWatchTrack(workout("football", taps("goal", "goal", "yellow")));
    expect(live?.kind).toBe("football");
    if (live?.kind !== "football") {
      return;
    }
    expect(live.match.set).toBe(true);
    expect(live.match.setup.team).toBeNull();
    expect(countOf(live.match, "goal")).toBe(2);
    expect(countOf(live.match, "yellow")).toBe(1);
    expect(live.match.events.every((event) => event.atMs === null)).toBe(true);
  });

  it("counts a tap once, in the order pressed", () => {
    const twice = [...taps("goal"), ...taps("goal")];
    const live = matchOfWatchTrack(workout("futsal", twice));
    expect(live?.kind === "football" && countOf(live.match, "goal")).toBe(1);
  });

  it("counts basketball's points", () => {
    const live = matchOfWatchTrack(
      workout("basketball", taps("two", "three", "free_throw")),
      true,
    );
    expect(live?.kind === "basketball" && basketPointsOf(live.match)).toBe(6);
  });

  it("plays tennis's points in the first set, begun with the workout", () => {
    const live = matchOfWatchTrack(
      workout("padel", taps("us", "them", "us", "ace")),
      true,
    );
    expect(live?.kind).toBe("tennis");
    if (live?.kind !== "tennis") {
      return;
    }
    expect(live.match.sets).toEqual([{ fromMs: T0, toMs: null, us: 0, them: 0 }]);
    expect(live.match.points).toEqual({ us: 2, them: 1 });
    expect(tennisCountOf(live.match, "ace")).toBe(1);
  });

  it("is none without taps, for a sport switched off, or not a match", () => {
    expect(matchOfWatchTrack(workout("football"))).toBeNull();
    expect(matchOfWatchTrack(workout("basketball", taps("two")), false)).toBeNull();
    expect(matchOfWatchTrack(workout("tennis", taps("us")), false)).toBeNull();
    expect(matchOfWatchTrack(workout("running", taps("goal")), true)).toBeNull();
  });

  it("leaves out a key the sport does not have", () => {
    const live = matchOfWatchTrack(workout("football", taps("ace", "goal")));
    expect(live?.kind === "football" && live.match.events).toHaveLength(1);
  });
});

describe("seedWatchMatch", () => {
  it("writes the match for the end, and a second call changes nothing", () => {
    const track = workout("football", taps("goal"));
    expect(seedWatchMatch(track, ON)).toBe(true);
    const first = loadMatch();
    expect(first !== null && countOf(first, "goal")).toBe(1);
    expect(seedWatchMatch(track, ON)).toBe(false);
    expect(loadMatch()).toEqual(first);
  });

  it("keeps the match the phone recorded of the same workout", () => {
    const phone = tap(
      whistle(newMatch("football", T0 + 5000), T0 + 6000),
      "goal",
      T0 + 9000,
    );
    saveMatch(phone);
    expect(seedWatchMatch(workout("football", taps("goal", "goal")), ON)).toBe(false);
    expect(loadMatch()).toEqual(phone);
  });

  it.each([
    ["newer", 4_000_000],
    ["of another day", -86_400_000],
    ["of this very workout", 10_000],
  ])("one never touched, %s, hides no taps (part F6h)", (_, laterMs) => {
    saveMatch(newMatch("football", T0 + laterMs));
    expect(seedWatchMatch(workout("football", taps("goal")), ON)).toBe(true);
    const now = loadMatch();
    expect(now?.startedMs).toBe(T0);
    expect(now !== null && countOf(now, "goal")).toBe(1);
  });

  it.each([
    ["newer", 4_000_000],
    ["older", -86_400_000],
  ])("one played on the phone, %s, waits until its run is saved", (_, laterMs) => {
    const phone = tap(newMatch("football", T0 + laterMs), "goal", T0 + laterMs + 9000);
    phoneRun(T0 + laterMs);
    saveMatch(phone);
    expect(seedWatchMatch(workout("football", taps("goal", "goal")), ON)).toBe(true);
    expect(loadMatch()?.startedMs).toBe(T0);
    expect(loadMatch((one) => one.startedMs === T0 + laterMs)).toEqual(phone);
    saveMatch(null);
    // Its run gone, nobody asks for it any more: written over.
    expect(loadMatch()).toEqual(phone);
    clearRun();
    expect(seedWatchMatch(workout("football", taps("goal")), ON)).toBe(true);
    saveMatch(null);
    expect(loadMatch()).toBeNull();
  });

  it("the match of a workout stopped just before is not this one's", () => {
    const before = {
      ...workout("football", taps("goal", "goal", "goal")),
      startedAtMs: T0 - 180_000,
      endedAtMs: T0 - 60_000,
    };
    const fixes = before.fixes.map((fix, i) => ({
      ...fix,
      timeMs: T0 - 170_000 + i * 60_000,
    }));
    expect(seedWatchMatch({ ...before, fixes }, ON)).toBe(true);
    expect(seedWatchMatch(workout("football", taps("goal")), ON)).toBe(true);
    const now = loadMatch();
    expect(now !== null && countOf(now, "goal")).toBe(1);
  });

  it("keeps the phone's of the same match, its sheet open a little before", () => {
    const phone = tap(newMatch("football", T0 - 120_000), "goal", T0 + 9000);
    phoneRun(T0 - 120_000);
    saveMatch(phone);
    expect(seedWatchMatch(workout("football", taps("goal", "goal")), ON)).toBe(false);
    expect(loadMatch()).toEqual(phone);
  });

  it("another sport of the same file is not this one's", () => {
    phoneRun(T0);
    const futsal = tap(newMatch("futsal", T0 + 1000), "goal", T0 + 9000);
    saveMatch(futsal);
    expect(seedWatchMatch(workout("football", taps("goal")), ON)).toBe(true);
    expect(loadMatch()?.sport).toBe("football");
    expect(loadMatch((one) => one.sport === "futsal")).toEqual(futsal);

    const padel = tennisTap(newTennis("padel", T0 + 1000), "ace", T0 + 9000);
    saveTennisMatch(padel);
    expect(seedWatchMatch(workout("tennis", taps("us")), ON)).toBe(true);
    expect(loadTennisMatch()?.sport).toBe("tennis");
    expect(loadTennisMatch((one) => one.sport === "padel")).toEqual(padel);
  });

  it("writes basketball and tennis to their own files", () => {
    expect(seedWatchMatch(workout("basketball", taps("two")), ON)).toBe(true);
    expect(loadCourtMatch()?.sport).toBe("basketball");
    expect(seedWatchMatch(workout("tennis", taps("us")), ON)).toBe(true);
    expect(loadTennisMatch()?.sport).toBe("tennis");
    expect(loadMatch()).toBeNull();
    saveCourtMatch(null);
  });

  it("does nothing while switched off, or without a position", () => {
    const track = workout("football", taps("goal"));
    expect(seedWatchMatch(track, { ...ON, on: false })).toBe(false);
    expect(seedWatchMatch({ ...track, fixes: [] }, ON)).toBe(false);
    expect(loadMatch()).toBeNull();
  });

  it("without a position, begins with its own empty match over another (part F6h)", () => {
    saveMatch(tap(newMatch("football", T0), "goal", T0 + 9000));
    const none = { ...workout("football", taps("goal")), fixes: [] };
    // Also with the matches of the wrist off, as on Android.
    expect(seedWatchMatch(none, { ...ON, on: false })).toBe(false);
    expect(loadMatch()).toEqual(newMatch("football", ON.nowMs));

    expect(seedWatchMatch(workout("basketball", taps("two")), ON)).toBe(true);
    seedWatchMatch({ ...workout("basketball"), fixes: [] }, ON);
    expect(loadCourtMatch()).toEqual(newBasket(ON.nowMs));

    expect(seedWatchMatch(workout("tennis", taps("us")), ON)).toBe(true);
    seedWatchMatch({ ...workout("padel"), fixes: [] }, ON);
    expect(loadTennisMatch()).toEqual(newTennis("padel", ON.nowMs));
  });
});

describe("a round of golf of the watch alone (part F4)", () => {
  it("has its strokes on the holes the wrist went to", () => {
    const live = matchOfWatchTrack(
      workout("golf", taps("stroke", "stroke", "putt", "next_hole", "stroke")),
      true,
      true,
    );
    expect(live?.kind).toBe("golf");
    if (live?.kind !== "golf") {
      return;
    }
    expect(live.match.holesCount).toBe(9);
    expect(live.match.holes[0]).toMatchObject({ strokes: 3, putts: 1, par: null });
    expect(live.match.holes[1]).toMatchObject({ strokes: 1 });
    expect(live.match.current).toBe(2);
  });

  it("has 18 holes when the wrist went past the ninth", () => {
    const moves = Array.from({ length: 9 }, () => "next_hole");
    const live = matchOfWatchTrack(
      workout("golf", taps(...moves, "stroke")),
      true,
      true,
    );
    expect(live?.kind === "golf" && live.match.holesCount).toBe(18);
  });

  it("is none while golf is switched off", () => {
    expect(matchOfWatchTrack(workout("golf", taps("stroke")), true, false)).toBeNull();
  });

  it("is written once, to golf's own file", () => {
    const track = workout("golf", taps("stroke"));
    expect(seedWatchMatch(track, { ...ON, golfOn: true })).toBe(true);
    expect(loadGolfRound()?.holes[0].strokes).toBe(1);
    expect(seedWatchMatch(track, { ...ON, golfOn: true })).toBe(false);
    saveGolfRound(null);
  });

  it("is never written over the phone's, not saved yet and with a stroke", () => {
    const GOLF = { ...ON, golfOn: true };
    const track = workout("golf", taps("stroke", "stroke"));
    const empty = newGolfRound(T0 - 86_400_000, 9);
    const [tee, ...rest] = empty.holes;
    const played = { ...empty, holes: [{ ...tee, strokes: 1 }, ...rest] };
    phoneRun(T0 - 86_400_000);
    saveGolfRound(played);
    expect(seedWatchMatch(track, GOLF)).toBe(false);
    expect(loadGolfRound()).toEqual(played);
    // Nothing marked on it, or its run gone: the wrist's is there.
    saveGolfRound(empty);
    expect(seedWatchMatch(track, GOLF)).toBe(true);
    expect(loadGolfRound()?.holes[0].strokes).toBe(2);
    clearRun();
    saveGolfRound(played);
    expect(seedWatchMatch(track, GOLF)).toBe(true);
    expect(loadGolfRound()?.startedMs).toBe(T0);
    saveGolfRound(null);
  });
});

describe("the first fix of the watch late (TASK-700)", () => {
  const LATE = T0 + 12 * 60_000;

  /** A workout whose first fix came 12 minutes after its start. */
  function lateWorkout(activity: string, matchTaps: WatchTrackTap[]): WatchTrack {
    const track = workout(activity, matchTaps);
    return {
      ...track,
      fixes: [{ ...track.fixes[0], timeMs: LATE }, track.fixes[1]],
    };
  }

  it("stamps the match with the first fix the end reads, and «Save» finds it", () => {
    const track = lateWorkout("football", taps("goal", "goal"));
    expect(seedWatchMatch(track, ON)).toBe(true);
    expect(loadMatch()?.firstFixMs).toBe(LATE);
    const fixes = watchRunOf(track).run.track.fixes.map((fix) => ({
      time_ms: fix.timeMs,
    }));
    expect(fixes[0].time_ms).toBe(LATE);
    expect(keepMatchOfRun(7, "k", "football", fixes, ON.nowMs)).toBe(true);
  });

  it("keeps the match already stamped for this workout: no second one", () => {
    const track = lateWorkout("football", taps("goal"));
    const phone = {
      ...tap(newMatch("football", T0), "goal", T0 + 60_000),
      firstFixMs: LATE,
    };
    saveMatch(phone);
    expect(seedWatchMatch(track, ON)).toBe(false);
    expect(loadMatch()).toEqual(phone);
  });

  it("an old match never touched does not take the new workout's first fix", () => {
    const old = {
      ...newMatch("football", T0 - 3 * 3_600_000),
      firstFixMs: T0 - 3 * 3_600_000,
    };
    saveMatch(old);
    expect(seedWatchMatch(lateWorkout("football", taps("goal")), ON)).toBe(true);
    const now = loadMatch();
    expect(now?.startedMs).toBe(T0);
    expect(now?.firstFixMs).toBe(LATE);
    expect(now !== null && countOf(now, "goal")).toBe(1);
  });
});
