import { newGolfRound } from "../golf/golfState";
import { keepGolfRoundOfRun } from "../golf/golfOut";
import { loadGolfRound, saveGolfRound } from "../golf/golfStore";
import { basketWhistle, newBasket } from "./basketState";
import { keepCourtMatchOfRun, loadCourtOutbox } from "./courtOut";
import { keepMatchOfRun, loadMatchOutbox } from "./matchOut";
import { newMatch, whistle, withSetup } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { newTennis } from "./tennisState";
import { keepTennisMatchOfRun } from "./tennisOut";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";

// TASK-700, Luca's choice of 2026-12-25 («no no»): a match never touched is
// not saved as a 0–0 with the run. A real 0–0 is.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;
const TRACK = [{ time_ms: T0 + MIN }, { time_ms: T0 + 60 * MIN }];
const NOW = T0 + 61 * MIN;
const SETUP = { format: null, team: null, opponent: null, position: null };

beforeEach(() => {
  files.clear();
});

describe.each(["football", "futsal"] as const)("%s", (sport) => {
  test("never touched: not sent, and out of its file", () => {
    saveMatch(newMatch(sport, T0));
    expect(keepMatchOfRun(1, "k", sport, TRACK, NOW)).toBe(false);
    expect(loadMatchOutbox()).toHaveLength(0);
    expect(loadMatch()).toBeNull();
  });

  test("a real 0–0, the clock used: sent", () => {
    saveMatch(whistle(newMatch(sport, T0), T0 + 2 * MIN));
    expect(keepMatchOfRun(1, "k", sport, TRACK, NOW)).toBe(true);
    expect(loadMatchOutbox()[0].request.score_us).toBe(0);
  });

  test("a 0–0 with the sheet closed by «Done»: sent", () => {
    saveMatch(withSetup(newMatch(sport, T0), SETUP));
    expect(keepMatchOfRun(1, "k", sport, TRACK, NOW)).toBe(true);
  });
});

test("basketball never touched: not sent; with the clock used: sent", () => {
  saveCourtMatch(newBasket(T0));
  expect(keepCourtMatchOfRun(1, "k", "basketball", TRACK, NOW, true)).toBe(false);
  expect(loadCourtOutbox()).toHaveLength(0);
  expect(loadCourtMatch()).toBeNull();
  saveCourtMatch(basketWhistle(newBasket(T0), T0 + 2 * MIN));
  expect(keepCourtMatchOfRun(1, "k", "basketball", TRACK, NOW, true)).toBe(true);
});

test.each(["tennis", "padel"] as const)(
  "%s never touched: not sent; with the sheet closed: sent",
  (sport) => {
    saveTennisMatch(newTennis(sport, T0));
    expect(keepTennisMatchOfRun(1, "k", sport, TRACK, NOW, true)).toBe(false);
    expect(loadCourtOutbox()).toHaveLength(0);
    expect(loadTennisMatch()).toBeNull();
    saveTennisMatch({ ...newTennis(sport, T0), set: true });
    expect(keepTennisMatchOfRun(1, "k", sport, TRACK, NOW, true)).toBe(true);
  },
);

test("golf with no hole played: not sent, as before", () => {
  saveGolfRound(newGolfRound(T0, 9));
  expect(keepGolfRoundOfRun(1, "k", "golf", TRACK, NOW, true)).toBe(false);
  expect(loadGolfRound()).toBeNull();
});
