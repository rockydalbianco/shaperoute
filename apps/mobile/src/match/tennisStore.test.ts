import { setCurrentOwner } from "../account/currentOwner";
import { basketWhistle, newBasket } from "./basketState";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import {
  endTennis,
  newTennis,
  tennisGame,
  tennisTap,
  withTennisSetup,
} from "./tennisState";
import {
  forgetTennisMatchOf,
  isTennisUnderWay,
  loadTennisMatch,
  saveTennisMatch,
  TENNIS_MATCH_FILE,
} from "./tennisStore";

// The match of tennis or padel under way survives an app closed in the
// middle (TASK-552 part H2a), each account its own (TASK-507), beside
// basketball's.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const T0 = 1_800_000_000_000;
const SETUP = { format: "singles" as const, side: null, team: "A", opponent: null };
const uri = () =>
  [...written.keys()].find((key) => key.endsWith(TENNIS_MATCH_FILE)) ?? "";

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

function under() {
  const m = withTennisSetup(newTennis("tennis", T0), SETUP, T0 + 1000);
  return tennisTap(tennisGame(m, "us", T0 + 5000), "ace", T0 + 6000);
}

test("kept, read again as it was, forgotten with null", () => {
  const m = under();
  expect(saveTennisMatch(m)).toBe(true);
  expect(uri()).not.toBe("");
  expect(loadTennisMatch()).toEqual(m);
  const ended = endTennis(m, T0 + 9000);
  saveTennisMatch(ended);
  expect(loadTennisMatch()).toEqual(ended);
  saveTennisMatch(null);
  expect(loadTennisMatch()).toBeNull();
});

test("another account's match waits hidden, and goes with its account", () => {
  saveTennisMatch(under());
  setCurrentOwner(8);
  expect(loadTennisMatch()).toBeNull();
  saveTennisMatch(newTennis("padel", T0 + 1));
  setCurrentOwner(7);
  expect(loadTennisMatch()?.events).toHaveLength(1);
  forgetTennisMatchOf(7);
  expect(loadTennisMatch()).toBeNull();
  setCurrentOwner(8);
  expect(loadTennisMatch()?.sport).toBe("padel");
});

test("basketball's match and tennis's do not see each other", () => {
  const basket = basketWhistle(newBasket(T0), T0 + 1);
  saveCourtMatch(basket);
  saveTennisMatch(under());
  expect(loadCourtMatch()).toEqual(basket);
  saveTennisMatch(null);
  expect(loadCourtMatch()).toEqual(basket);
  expect(isTennisUnderWay(basket)).toBe(false);
});

test("a broken or foreign file reads as no match", () => {
  const good = under();
  expect(isTennisUnderWay(good)).toBe(true);
  expect(isTennisUnderWay({ ...good, sport: "golf" })).toBe(false);
  expect(isTennisUnderWay({ ...good, setup: { ...good.setup, side: "middle" } })).toBe(
    false,
  );
  expect(
    isTennisUnderWay({ ...good, sets: [{ fromMs: 1, toMs: null, us: -1, them: 0 }] }),
  ).toBe(false);
  expect(isTennisUnderWay({ ...good, events: [{ kind: "three", atMs: null }] })).toBe(
    false,
  );
  expect(
    isTennisUnderWay({ ...good, steps: [{ kind: "game", side: "x", closed: false }] }),
  ).toBe(false);
  expect(isTennisUnderWay(null)).toBe(false);
});
