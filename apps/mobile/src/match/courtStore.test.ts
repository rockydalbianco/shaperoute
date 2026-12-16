import { setCurrentOwner } from "../account/currentOwner";
import { basketTap, basketWhistle, endBasket, newBasket } from "./basketState";
import {
  COURT_MATCH_FILE,
  forgetCourtMatchOf,
  isBasketUnderWay,
  loadCourtMatch,
  saveCourtMatch,
} from "./courtStore";
import { loadMatch, saveMatch } from "./matchStore";
import { newMatch } from "./matchState";

// The court match under way survives an app closed in the middle (TASK-552
// part D2a), each account its own (TASK-507), beside football's.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const T0 = 1_800_000_000_000;
const uri = () =>
  [...written.keys()].find((key) => key.endsWith(COURT_MATCH_FILE)) ?? "";

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

function under(): ReturnType<typeof newBasket> {
  return basketTap(basketWhistle(newBasket(T0), T0 + 1000), "three", T0 + 5000);
}

test("kept, read again as it was, forgotten with null", () => {
  const m = under();
  expect(saveCourtMatch(m)).toBe(true);
  expect(uri()).not.toBe("");
  expect(loadCourtMatch()).toEqual(m);
  const ended = endBasket(m, T0 + 9000);
  saveCourtMatch(ended);
  expect(loadCourtMatch()).toEqual(ended);
  saveCourtMatch(null);
  expect(loadCourtMatch()).toBeNull();
});

test("another account's match waits hidden, and goes with its account", () => {
  saveCourtMatch(under());
  setCurrentOwner(8);
  expect(loadCourtMatch()).toBeNull();
  saveCourtMatch(newBasket(T0 + 1));
  setCurrentOwner(7);
  expect(loadCourtMatch()?.events).toHaveLength(1);
  forgetCourtMatchOf(7);
  expect(loadCourtMatch()).toBeNull();
  setCurrentOwner(8);
  expect(loadCourtMatch()?.startedMs).toBe(T0 + 1);
});

test("football's match and basketball's do not see each other", () => {
  saveMatch(newMatch("football", T0));
  saveCourtMatch(under());
  expect(loadMatch()?.sport).toBe("football");
  expect(loadCourtMatch()?.sport).toBe("basketball");
  saveCourtMatch(null);
  expect(loadMatch()?.sport).toBe("football");
});

test("what is not a basketball match under way is none", () => {
  const m = under();
  expect(isBasketUnderWay(m)).toBe(true);
  for (const wrong of [
    { sport: "football" },
    { sport: "tennis" },
    { startedMs: "now" },
    { set: 1 },
    { setup: { team: null, opponent: null, position: "goalkeeper" } },
    { setup: { team: 3, opponent: null, position: null } },
    { quarters: [{ fromMs: T0 }] },
    { events: [{ kind: "goal", atMs: null }] },
    { events: [{ kind: "two", atMs: "x" }] },
    { scoreUs: -1 },
    { scoreThem: null },
    { endedMs: undefined },
    { raisedUs: -1 },
    { closedAtEnd: "yes" },
  ]) {
    expect(isBasketUnderWay({ ...m, ...wrong })).toBe(false);
  }
  expect(isBasketUnderWay(null)).toBe(false);
  saveCourtMatch(m);
  written.set(uri(), JSON.stringify([{ ...m, sport: "golf", owner: 7 }]));
  written.delete(`${uri()}.copy`);
  expect(loadCourtMatch()).toBeNull();
});
