import {
  durationMs,
  emptyTrack,
  pauseTrack,
  type Track,
  type TrackFix,
} from "../navigation/trackRecorder";
import { loadRun, saveRun, type SavedRun } from "../navigation/trackStore";
import { newBasket } from "./basketState";
import { closeAtMatchEnd, closedAt, playedUntil } from "./closeAtStop";
import { keepCourtMatchOfRun, loadCourtOutbox } from "./courtOut";
import { saveCourtMatch } from "./courtStore";
import { stopFreeRun } from "./endWithoutGps";
import { keepMatchOfRun, loadMatchOutbox } from "./matchOut";
import { newMatch, tap, whistle, withSetup, type MatchUnderWay } from "./matchState";
import { saveMatch } from "./matchStore";
import { weightedFixes } from "./pitchMap";
import { newTennis } from "./tennisState";
import { keepTennisMatchOfRun } from "./tennisOut";
import { saveTennisMatch } from "./tennisStore";

// TASK-700, item 17 of the code review: the phone still in the bag, the run
// ended at the last fix kept, and «Save» cut the halves there. At «Stop»
// the run is closed at the real end of the match.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;
const SETUP = { format: null, team: null, opponent: null, position: null };

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [46.0122 + northM / 111_195, 11.2986], timeMs: atMs, accuracyM: 5 };
}

/** The walk to the bench, then the phone in the bag: two fixes. */
function stillRun(): SavedRun {
  return {
    version: 1,
    route: [],
    track: {
      ...emptyTrack(),
      fixes: [fix(T0 + MIN), fix(T0 + 3 * MIN, 60)],
      distanceM: 60,
    },
    status: "stopped",
  };
}

/** Two halves of 45', goals at 20' and 80'. */
function football(secondOpen = false): MatchUnderWay {
  let match = withSetup(newMatch("football", T0), SETUP);
  match = whistle(match, T0 + 5 * MIN);
  match = tap(match, "goal", T0 + 20 * MIN);
  match = whistle(match, T0 + 50 * MIN);
  match = whistle(match, T0 + 60 * MIN);
  match = tap(match, "goal", T0 + 80 * MIN);
  return secondOpen ? match : whistle(match, T0 + 105 * MIN);
}

const sent = (run: SavedRun) => run.track.fixes.map((f) => ({ time_ms: f.timeMs }));

beforeEach(() => {
  files.clear();
});

describe("playedUntil", () => {
  test("the end of the last period, or a later tap, never after «Stop»", () => {
    const halves = football().halves;
    expect(playedUntil(halves, [], T0 + 4 * 60 * MIN)).toBe(T0 + 105 * MIN);
    expect(playedUntil(halves, [{ atMs: T0 + 107 * MIN }], T0 + 300 * MIN)).toBe(
      T0 + 107 * MIN,
    );
    // A period still on at «Stop»: «Stop».
    expect(playedUntil(football(true).halves, [], T0 + 110 * MIN)).toBe(T0 + 110 * MIN);
    expect(
      playedUntil([{ fromMs: T0, toMs: T0 + 200 * MIN }], [], T0 + 110 * MIN),
    ).toBe(T0 + 110 * MIN);
    expect(
      playedUntil([{ fromMs: null, toMs: null }], [{ atMs: null }], T0),
    ).toBeNull();
  });
});

describe("closedAt", () => {
  const track = stillRun().track;

  test("one fix where the run was last, a gap: no metres, no weight in the heat map", () => {
    const closed = closedAt(track, T0 + 105 * MIN);
    expect(closed.fixes).toHaveLength(3);
    const last = closed.fixes[2];
    expect(last).toEqual({ ...track.fixes[1], timeMs: T0 + 105 * MIN, gap: true });
    expect(closed.distanceM).toBe(track.distanceM);
    // The time of the match, from the first fix to its end: what the post
    // and «My activities» show (the API counts last minus first, less pauses).
    expect(durationMs(closed)).toBe(104 * MIN);
    const halves = football().halves;
    expect(weightedFixes(closed.fixes, halves)).toEqual(
      weightedFixes(track.fixes, halves),
    );
  });

  test("nothing before the last fix, and nothing twice", () => {
    expect(closedAt(track, T0 + 2 * MIN)).toBe(track);
    expect(closedAt(track, T0 + 3 * MIN)).toBe(track);
    expect(closedAt(track, null)).toBe(track);
    const closed = closedAt(track, T0 + 105 * MIN);
    expect(closedAt(closed, T0 + 105 * MIN)).toBe(closed);
  });

  test("never inside the pause «Stop» comes from", () => {
    const paused: Track = pauseTrack(track, T0 + 100 * MIN);
    expect(closedAt(paused, T0 + 110 * MIN).fixes.at(-1)?.timeMs).toBe(T0 + 100 * MIN);
  });
});

describe("«Stop» then «Save», the phone still", () => {
  test("football keeps both halves and the minutes of the goals", () => {
    saveMatch(football());
    const stop = T0 + 4 * 60 * MIN; // left on for hours after the match
    const run = closeAtMatchEnd(stillRun(), stop, "football");
    expect(run.track.fixes.at(-1)?.timeMs).toBe(T0 + 105 * MIN);
    // Written back for «Keep running» and «Save».
    expect(loadRun()?.track.fixes).toHaveLength(3);
    expect(keepMatchOfRun(1, "k", "football", sent(run), stop)).toBe(true);
    const request = loadMatchOutbox()[0].request;
    expect(request.halves).toHaveLength(2);
    expect(request.halves?.at(-1)?.to_s).toBe((105 - 1) * 60);
    expect((request.events ?? []).map((e) => [e.half, e.second])).toEqual([
      [1, 15 * 60],
      [2, 20 * 60],
    ]);
  });

  test("without the closing fix the second half was lost (as before)", () => {
    saveMatch(football());
    expect(keepMatchOfRun(1, "k", "football", sent(stillRun()), T0 + 110 * MIN)).toBe(
      true,
    );
    expect(loadMatchOutbox()[0].request.halves).toHaveLength(0);
  });

  test("basketball keeps its quarters", () => {
    saveCourtMatch({
      ...newBasket(T0),
      set: true,
      quarters: [
        { fromMs: T0 + 5 * MIN, toMs: T0 + 15 * MIN },
        { fromMs: T0 + 17 * MIN, toMs: T0 + 27 * MIN },
      ],
    });
    const run = closeAtMatchEnd(stillRun(), T0 + 40 * MIN, "basketball");
    expect(run.track.fixes.at(-1)?.timeMs).toBe(T0 + 27 * MIN);
    expect(
      keepCourtMatchOfRun(1, "k", "basketball", sent(run), T0 + 40 * MIN, true),
    ).toBe(true);
    expect(loadCourtOutbox()[0].request.periods).toHaveLength(2);
  });

  test.each(["tennis", "padel"] as const)(
    "%s keeps its sets with their times",
    (sport) => {
      saveTennisMatch({
        ...newTennis(sport, T0),
        set: true,
        sets: [
          { fromMs: T0 + 5 * MIN, toMs: T0 + 45 * MIN, us: 6, them: 4 },
          { fromMs: T0 + 46 * MIN, toMs: T0 + 90 * MIN, us: 6, them: 3 },
        ],
      });
      const run = closeAtMatchEnd(stillRun(), T0 + 95 * MIN, sport);
      expect(run.track.fixes.at(-1)?.timeMs).toBe(T0 + 90 * MIN);
      expect(keepTennisMatchOfRun(1, "k", sport, sent(run), T0 + 95 * MIN, true)).toBe(
        true,
      );
      expect(loadCourtOutbox()[0].request.periods).toHaveLength(2);
    },
  );

  test("a run of another sport, or with no match, is left as it is", () => {
    saveMatch(football());
    const run = stillRun();
    expect(closeAtMatchEnd(run, T0 + 110 * MIN, "running")).toBe(run);
    files.clear();
    expect(closeAtMatchEnd(run, T0 + 110 * MIN, "football")).toBe(run);
  });

  test("a match that ended before the last fix adds nothing", () => {
    saveMatch({
      ...football(),
      halves: [{ fromMs: T0, toMs: T0 + 2 * MIN }],
      events: [],
    });
    const run = stillRun();
    expect(closeAtMatchEnd(run, T0 + 110 * MIN, "football")).toBe(run);
  });

  test("through «Stop»: the run on the end card is the closed one, once", () => {
    saveMatch(football());
    saveRun(stillRun());
    const stop = stopFreeRun(
      () => loadRun(),
      jest.fn(),
      T0 + 110 * MIN,
      emptyTrack(),
      "football",
    );
    expect(stop.kind).toBe("end");
    const run = stop.kind === "end" ? stop.run : null;
    expect(run?.track.fixes).toHaveLength(3);
    // «Stop» again (after «Keep running» with no new fix): one closing fix.
    const again = stopFreeRun(
      () => loadRun(),
      jest.fn(),
      T0 + 120 * MIN,
      emptyTrack(),
      "football",
    );
    expect(again.kind === "end" && again.run?.track.fixes).toHaveLength(3);
  });
});
