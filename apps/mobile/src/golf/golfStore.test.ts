import { setCurrentOwner } from "../account/currentOwner";
import { saveCourtMatch, loadCourtMatch } from "../match/courtStore";
import { newBasket } from "../match/basketState";
import { golfPutt, golfStroke, newGolfRound } from "./golfState";
import {
  forgetGolfRoundOf,
  GOLF_ROUND_FILE,
  isGolfUnderWay,
  loadGolfRound,
  saveGolfRound,
} from "./golfStore";

// The round under way survives an app closed in the middle (TASK-552 part
// C3), each account its own (TASK-507), beside the court matches.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const T0 = 1_800_000_000_000;

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

const under = () => golfPutt(golfStroke(newGolfRound(T0, 9, {}, { 1: 4 })));

test("kept, read again as it was, forgotten with null", () => {
  expect(GOLF_ROUND_FILE).toBe("golf-round.json");
  const round = under();
  expect(saveGolfRound(round)).toBe(true);
  expect(loadGolfRound()).toEqual(round);
  saveGolfRound(null);
  expect(loadGolfRound()).toBeNull();
});

test("another account's round waits hidden, and goes with its account", () => {
  saveGolfRound(under());
  setCurrentOwner(8);
  expect(loadGolfRound()).toBeNull();
  saveGolfRound(newGolfRound(T0 + 1, 18));
  setCurrentOwner(7);
  expect(loadGolfRound()?.holes[0].strokes).toBe(2);
  forgetGolfRoundOf(7);
  expect(loadGolfRound()).toBeNull();
  setCurrentOwner(8);
  expect(loadGolfRound()?.startedMs).toBe(T0 + 1);
});

test("a court match and a round do not see each other", () => {
  saveCourtMatch(newBasket(T0));
  saveGolfRound(under());
  saveGolfRound(null);
  expect(loadCourtMatch()?.sport).toBe("basketball");
});

test("what is not a round under way is none", () => {
  const round = under();
  expect(isGolfUnderWay(round)).toBe(true);
  for (const wrong of [
    { sport: "tennis" },
    { holesCount: 12 },
    { current: 0 },
    { current: 10 },
    { course: null },
    { course: { osm: 1, name: null } },
    { holes: round.holes.slice(1) },
    { holes: [{ ...round.holes[0], strokes: -1 }, ...round.holes.slice(1)] },
    { holes: [{ ...round.holes[0], number: 2 }, ...round.holes.slice(1)] },
    { taps: [{ hole: 1, kind: "chip" }] },
    { taps: [{ hole: 1, kind: "fairway", was: "yes" }] },
    { endedMs: "later" },
  ]) {
    expect(isGolfUnderWay({ ...round, ...wrong })).toBe(false);
  }
  expect(isGolfUnderWay(null)).toBe(false);
});
