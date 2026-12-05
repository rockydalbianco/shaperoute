import pitch from "@shaperoute/shared-types/fixtures/match-pitch.json";
import type { MatchPitch } from "@shaperoute/shared-types";

import { setCurrentOwner } from "../account/currentOwner";
import { forgetMatchOf, loadMatch, MATCH_FILE, saveMatch } from "./matchStore";
import { endMatch, newMatch, tap, undoLast, whistle, withPitch } from "./matchState";

// The match under way survives an app closed in the middle (TASK-552 part
// B3), each account its own (TASK-507).

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const T0 = 1_800_000_000_000;

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

test("kept, read again as it was, forgotten with null", () => {
  const m = tap(whistle(newMatch("futsal", T0), T0 + 1000), "goal", T0 + 5000);
  expect(saveMatch(m)).toBe(true);
  expect([...written.keys()].some((uri) => uri.endsWith(MATCH_FILE))).toBe(true);
  expect(loadMatch()).toEqual(m);
  saveMatch(null);
  expect(loadMatch()).toBeNull();
});

test("another account's match waits hidden, and goes with its account", () => {
  saveMatch(newMatch("football", T0));
  setCurrentOwner(8);
  expect(loadMatch()).toBeNull();
  saveMatch(newMatch("futsal", T0 + 1));
  setCurrentOwner(7);
  expect(loadMatch()?.sport).toBe("football");
  forgetMatchOf(7);
  expect(loadMatch()).toBeNull();
  setCurrentOwner(8);
  expect(loadMatch()?.sport).toBe("futsal");
});

test("a file that is not a match is no match", () => {
  saveMatch(newMatch("football", T0));
  const uri = [...written.keys()].find((key) => key.endsWith(MATCH_FILE)) ?? "";
  written.set(uri, JSON.stringify([{ sport: "golf", startedMs: T0 }]));
  written.delete(`${uri}.copy`);
  expect(loadMatch()).toBeNull();
});

test("its pitch is kept with it; a pitch that is not one is no match (part B5b)", () => {
  const m = withPitch(newMatch("football", T0), pitch as MatchPitch);
  saveMatch(m);
  expect(loadMatch()?.pitch).toEqual(pitch);
  saveMatch(withPitch(m, null));
  expect(loadMatch()?.pitch).toBeNull();
  const uri = [...written.keys()].find((key) => key.endsWith(MATCH_FILE)) ?? "";
  const broken = { ...m, pitch: { corners: pitch.corners.slice(0, 2), source: "osm" } };
  written.set(uri, JSON.stringify([{ ...broken, owner: 7 }]));
  written.delete(`${uri}.copy`);
  expect(loadMatch()).toBeNull();
});

test("its heat map is kept with it; one that is not one is no match (part B5e)", () => {
  const heat = Array.from({ length: 96 }, (_, i) => i % 7);
  const m = { ...withPitch(newMatch("football", T0), pitch as MatchPitch), heat };
  saveMatch(m);
  expect(loadMatch()?.heat).toEqual(heat);
  saveMatch({ ...m, heat: null });
  expect(loadMatch()?.heat).toBeNull();
  const uri = [...written.keys()].find((key) => key.endsWith(MATCH_FILE)) ?? "";
  written.set(uri, JSON.stringify([{ ...m, heat: heat.slice(1), owner: 7 }]));
  written.delete(`${uri}.copy`);
  expect(loadMatch()).toBeNull();
});

test("a match kept before part B7 loads as it was; one after keeps what it raised", () => {
  const uri = () => [...written.keys()].find((key) => key.endsWith(MATCH_FILE)) ?? "";
  // As the app before B7 wrote it: no raisedUs, no closedAtEnd.
  const {
    raisedUs: _r,
    closedAtEnd: _c,
    ...before
  } = endMatch(
    tap(whistle(newMatch("futsal", T0), T0 + 1000), "goal", T0 + 5000),
    T0 + 9000,
  );
  saveMatch(before);
  expect(loadMatch()).toEqual(before);
  expect(undoLast(loadMatch() ?? before).scoreUs).toBe(1);
  // After: what the goal raised and the half the end closed are kept.
  const after = endMatch(
    tap(whistle(newMatch("futsal", T0), T0 + 1000), "goal", T0 + 5000),
    T0 + 9000,
  );
  saveMatch(after);
  expect(loadMatch()).toEqual(after);
  expect([loadMatch()?.raisedUs, loadMatch()?.closedAtEnd]).toEqual([1, true]);
  for (const wrong of [{ raisedUs: -1 }, { raisedUs: "1" }, { closedAtEnd: "yes" }]) {
    written.set(uri(), JSON.stringify([{ ...after, ...wrong, owner: 7 }]));
    written.delete(`${uri()}.copy`);
    expect(loadMatch()).toBeNull();
  }
});
