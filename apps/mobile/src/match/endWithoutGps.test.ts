import type { LatLon } from "@shaperoute/shared-types";

import { emptyTrack, type Track, type TrackFix } from "../navigation/trackRecorder";
import { saveRun } from "../navigation/trackStore";
import { basketWhistle, newBasket } from "./basketState";
import { courtIndoorMatchRequest } from "./courtIndoor";
import { loadCourtIndoor } from "./courtIndoorStore";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { stopFreeRun, stopMatchWithoutLine } from "./endWithoutGps";
import { indoorMatchOf } from "./indoorMatch";
import { loadIndoorMatch } from "./indoorMatchStore";
import { countOf, newMatch, tap, whistle, withSetup } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { newTennis } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";
import {
  endCourtIndoorMatch,
  forgetHeldCourtIndoor,
  startCourtIndoor,
} from "./useCourtIndoor";
import {
  endIndoorMatch,
  forgetHeldIndoorMatch,
  startIndoorMatch,
} from "./useIndoorMatch";

// TASK-700: «Stop» on a match the GPS drew no line for went back to the
// first page, the match neither saved nor said. It goes to its end indoors.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;
const STOP = T0 + 70 * MIN;
const SETUP = { format: null, team: "Levico", opponent: "Caldonazzo", position: null };

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [46.0122 + northM / 111_195, 11.2986], timeMs: atMs, accuracyM: 5 };
}

/** Seventy minutes of football with two goals, on the screen's file. */
function football() {
  let match = withSetup(newMatch("football", T0), SETUP);
  match = whistle(match, T0 + MIN);
  match = tap(match, "goal", T0 + 10 * MIN);
  match = tap(match, "goal", T0 + 30 * MIN);
  saveMatch(match);
  return match;
}

beforeEach(() => {
  files.clear();
  forgetHeldIndoorMatch();
  forgetHeldCourtIndoor();
  endIndoorMatch();
  endCourtIndoorMatch();
});

test("football with no line goes to its end indoors, whole, and leaves its file", () => {
  football();
  expect(stopMatchWithoutLine(STOP, emptyTrack(), "football")).toBe("moved");
  const indoor = loadIndoorMatch();
  expect(indoor?.match.endedMs).toBe(STOP);
  expect(indoor?.match.startedMs).toBe(T0);
  expect(indoor?.match.setup.team).toBe("Levico");
  expect(indoor !== null && countOf(indoor.match, "goal")).toBe(2);
  expect(loadMatch()).toBeNull();
});

test("one fix is still no line", () => {
  football();
  const track: Track = { ...emptyTrack(), fixes: [fix(T0 + 5 * MIN)] };
  expect(stopMatchWithoutLine(STOP, track, "football")).toBe("moved");
});

test("a recording with a line has its own end: nothing moves", () => {
  football();
  const track: Track = {
    ...emptyTrack(),
    fixes: [fix(T0 + MIN), fix(T0 + 2 * MIN, 30)],
  };
  expect(stopMatchWithoutLine(STOP, track, "football")).toBe("none");
  expect(loadIndoorMatch()).toBeNull();
  expect(loadMatch()?.startedMs).toBe(T0);
});

test("a match begun over an older unsaved run, with no fix of its own, goes to its end indoors", () => {
  // The recorder went on with a run of 50 to 10 minutes before the sheet.
  football();
  const older: Track = {
    ...emptyTrack(),
    fixes: [fix(T0 - 50 * MIN), fix(T0 - 10 * MIN, 400)],
  };
  expect(stopMatchWithoutLine(STOP, older, "football")).toBe("moved");
  const indoor = loadIndoorMatch();
  expect(indoor !== null && countOf(indoor.match, "goal")).toBe(2);
  expect(loadMatch()).toBeNull();
});

test("a match never begun on the sheet has nothing to keep", () => {
  saveMatch(newMatch("football", T0));
  expect(stopMatchWithoutLine(STOP, emptyTrack(), "football")).toBe("none");
  expect(loadIndoorMatch()).toBeNull();
});

test("a match of another sport is not this recording's", () => {
  football();
  expect(stopMatchWithoutLine(STOP, emptyTrack(), "futsal")).toBe("none");
  expect(loadMatch()?.sport).toBe("football");
});

test("with a match indoors there already, nothing moves and nothing is deleted", () => {
  startIndoorMatch("futsal", SETUP, T0 - 120 * MIN, T0 - 120 * MIN);
  const before = loadIndoorMatch();
  const outdoors = football();
  expect(stopMatchWithoutLine(STOP, emptyTrack(), "football")).toBe("busy");
  expect(loadIndoorMatch()).toEqual(before);
  expect(loadMatch()).toEqual(outdoors);
});

test("basketball with no line goes to its end indoors", () => {
  saveCourtMatch({ ...newBasket(T0), set: true });
  expect(stopMatchWithoutLine(STOP, emptyTrack(), "basketball")).toBe("moved");
  expect(loadCourtIndoor()?.match.startedMs).toBe(T0);
  expect(loadCourtIndoor()?.match.endedMs).not.toBeNull();
  expect(loadCourtMatch()).toBeNull();
});

test.each(["tennis", "padel"] as const)(
  "%s with no line goes to its end indoors",
  (sport) => {
    saveTennisMatch({ ...newTennis(sport, T0), set: true });
    expect(stopMatchWithoutLine(STOP, emptyTrack(), sport)).toBe("moved");
    expect(loadCourtIndoor()?.match.sport).toBe(sport);
    expect(loadCourtIndoor()?.match.endedMs).not.toBeNull();
    expect(loadTennisMatch()).toBeNull();
  },
);

test("a court match with one indoors there already: nothing moves", () => {
  startCourtIndoor({ ...newBasket(T0 - 120 * MIN), set: true }, T0 - 120 * MIN);
  const outdoors = { ...newTennis("tennis", T0), set: true };
  saveTennisMatch(outdoors);
  expect(stopMatchWithoutLine(STOP, emptyTrack(), "tennis")).toBe("busy");
  expect(loadCourtIndoor()?.match.sport).toBe("basketball");
  expect(loadTennisMatch()).toEqual(outdoors);
});

test("golf has no end indoors: nothing moves", () => {
  expect(stopMatchWithoutLine(STOP, emptyTrack(), "golf")).toBe("none");
});

describe("«Stop» on screen", () => {
  test("slot busy: the recorder goes on, both matches stay; once that one is saved, this one reaches its end once", () => {
    startIndoorMatch("futsal", SETUP, T0 - 120 * MIN, T0 - 120 * MIN);
    const indoorBefore = loadIndoorMatch();
    const outdoors = football();
    const endRun = jest.fn(() => null);
    const clear = jest.fn();

    expect(stopFreeRun(endRun, clear, STOP, emptyTrack(), "football")).toEqual({
      kind: "stay",
    });
    // The recording was not ended, nothing left a file.
    expect(endRun).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    expect(loadIndoorMatch()).toEqual(indoorBefore);
    expect(loadMatch()).toEqual(outdoors);

    // The match indoors saved (its «Save» ends it), then «Stop» again.
    endIndoorMatch();
    const later = STOP + 5 * MIN;
    expect(stopFreeRun(endRun, clear, later, emptyTrack(), "football")).toEqual({
      kind: "choose",
    });
    expect(endRun).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalledTimes(1);
    const moved = loadIndoorMatch();
    expect(moved?.match.startedMs).toBe(T0);
    expect(moved?.match.endedMs).toBe(later);
    expect(loadMatch()).toBeNull();

    // Once only: another «Stop» moves nothing more.
    expect(stopFreeRun(endRun, clear, later + MIN, emptyTrack(), "football")).toEqual({
      kind: "choose",
    });
    expect(loadIndoorMatch()).toEqual(moved);
  });

  test("a run with a line has its own end", () => {
    football();
    const track: Track = {
      ...emptyTrack(),
      fixes: [fix(T0 + MIN), fix(T0 + 2 * MIN, 30)],
    };
    const run = { line: true };
    expect(stopFreeRun(() => run, jest.fn(), STOP, track, "football")).toEqual({
      kind: "end",
      run,
    });
  });

  test("moved, with an older run with a line in the file: that run stays for its own end", () => {
    football();
    const clear = jest.fn();
    expect(
      stopFreeRun(() => ({ older: true }), clear, STOP, emptyTrack(), "football"),
    ).toEqual({
      kind: "choose",
    });
    expect(clear).not.toHaveBeenCalled();
  });
});

describe("the position refused after the match had a track (review of PR 3)", () => {
  /** The recording's own 40 fixes in the file, from the match's start. */
  function runInFile() {
    const fixes = Array.from({ length: 40 }, (_, i) => fix(T0 + i * MIN, (i % 2) * 30));
    saveRun({
      version: 1,
      route: [],
      track: { fixes, distanceM: 1200 },
      status: "running",
    });
  }

  test("«denied», the live track empty: the run in the file is the match's, nothing moves", () => {
    football();
    runInFile();
    expect(stopMatchWithoutLine(STOP, emptyTrack(), "football")).toBe("none");
    expect(loadIndoorMatch()).toBeNull();
    expect(loadMatch()).not.toBeNull();
    const clear = jest.fn();
    const stop = stopFreeRun(() => "the run", clear, STOP, emptyTrack(), "football");
    expect(stop).toEqual({ kind: "end", run: "the run" });
    expect(clear).not.toHaveBeenCalled();
  });

  test("an older run in the file still counts nothing for this match", () => {
    football();
    saveRun({
      version: 1,
      route: [],
      track: { fixes: [fix(T0 - 60 * MIN), fix(T0 - 20 * MIN, 300)], distanceM: 300 },
      status: "stopped",
    });
    expect(stopMatchWithoutLine(STOP, emptyTrack(), "football")).toBe("moved");
  });
});

describe("moved indoors, its «Save» sends no pitch, court nor heat map", () => {
  const CORNERS: [LatLon, LatLon, LatLon, LatLon] = [
    [46.0122, 11.2986],
    [46.0127, 11.2986],
    [46.0127, 11.2993],
    [46.0122, 11.2993],
  ];
  const PLACE = { corners: CORNERS, source: "osm" as const };
  const HEAT = Array.from({ length: 96 }, (_, i) => (i === 40 ? 600 : 0));

  test("football", () => {
    saveMatch({ ...football(), pitch: PLACE, heat: HEAT });
    expect(loadMatch()?.pitch).toEqual(PLACE);
    expect(stopMatchWithoutLine(STOP, emptyTrack(), "football")).toBe("moved");
    const indoor = loadIndoorMatch();
    expect(indoor?.match.pitch ?? null).toBeNull();
    expect(indoor?.match.heat ?? null).toBeNull();
    const request = indoor === null ? null : indoorMatchOf(indoor);
    expect(request?.score_us).toBe(2);
    expect(JSON.stringify(request)).not.toMatch(/pitch|corners|heat/);
  });

  test.each(["basketball", "tennis"] as const)("%s", (sport) => {
    if (sport === "basketball") {
      saveCourtMatch({
        ...basketWhistle({ ...newBasket(T0), set: true }, T0 + MIN),
        court: PLACE,
        heat: HEAT,
      });
    } else {
      saveTennisMatch({
        ...newTennis("tennis", T0),
        set: true,
        court: PLACE,
        heat: HEAT,
      });
    }
    const kept = sport === "basketball" ? loadCourtMatch() : loadTennisMatch();
    expect(kept?.court).toEqual(PLACE);
    expect(stopMatchWithoutLine(STOP, emptyTrack(), sport)).toBe("moved");
    const indoor = loadCourtIndoor();
    expect(indoor?.match.court ?? null).toBeNull();
    expect(indoor?.match.heat ?? null).toBeNull();
    const request = indoor === null ? null : courtIndoorMatchRequest(indoor);
    expect(request).not.toBeNull();
    expect(JSON.stringify(request)).not.toMatch(/court"|corners|heat/);
  });
});

describe("taps on the wrist before «Done» (TASK-700, review of PR 3)", () => {
  test("a match touched but never set goes to its end indoors", () => {
    let match = newMatch("football", T0);
    match = tap(match, "goal", T0 + 10 * MIN);
    match = tap(match, "goal", T0 + 30 * MIN);
    saveMatch(match);
    expect(match.set).toBe(false);
    expect(stopMatchWithoutLine(STOP, emptyTrack(), "football")).toBe("moved");
    const indoor = loadIndoorMatch();
    expect(indoor !== null && countOf(indoor.match, "goal")).toBe(2);
  });

  test("never set and never touched: nothing moves", () => {
    saveMatch(newMatch("football", T0));
    expect(stopMatchWithoutLine(STOP, emptyTrack(), "football")).toBe("none");
    expect(loadIndoorMatch()).toBeNull();
  });

  test("touched on the wrist in another sport than the recording: nothing moves", () => {
    saveMatch(tap(newMatch("futsal", T0), "goal", T0 + 10 * MIN));
    expect(stopMatchWithoutLine(STOP, emptyTrack(), "football")).toBe("none");
    expect(loadIndoorMatch()).toBeNull();
    expect(loadMatch()?.sport).toBe("futsal");
  });
});
