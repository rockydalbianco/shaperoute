import { ownerFile, setCurrentOwner } from "../account/currentOwner";
import { newBasket } from "./basketState";
import type { CourtIndoor } from "./courtIndoor";
import {
  COURT_INDOOR_FILE,
  isCourtIndoor,
  loadCourtIndoor,
  saveCourtIndoor,
} from "./courtIndoorStore";
import { INDOOR_MATCH_FILE } from "./indoorMatchStore";
import { newMatch } from "./matchState";
import { newTennis } from "./tennisState";

// The match of basketball, tennis or padel indoors under way, in a file of
// the account (TASK-552 part D1b-A, ADR-0446).

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const basket: CourtIndoor = { key: "k1", match: newBasket(T0) };
const padel: CourtIndoor = { key: "k2", match: newTennis("padel", T0) };

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
});

test("kept and read again, as an app opened again", () => {
  setCurrentOwner(7);
  expect(saveCourtIndoor(basket)).toBe(true);
  expect(loadCourtIndoor()).toEqual(basket);
  expect(saveCourtIndoor(padel)).toBe(true);
  expect(loadCourtIndoor()).toEqual(padel);
  expect(saveCourtIndoor(null)).toBe(true);
  expect(loadCourtIndoor()).toBeNull();
});

test("another account signing in does not find it", () => {
  setCurrentOwner(7);
  saveCourtIndoor(basket);
  setCurrentOwner(8);
  expect(loadCourtIndoor()).toBeNull();
  setCurrentOwner(7);
  expect(loadCourtIndoor()).toEqual(basket);
});

test("written through a copy: a file cut short gives way to it", () => {
  setCurrentOwner(7);
  saveCourtIndoor(basket);
  const mine = `file:///documents/${ownerFile(COURT_INDOOR_FILE, 7)}`;
  expect(files.has(mine)).toBe(true);
  files.set(mine, "{");
  expect(loadCourtIndoor()).toEqual(basket);
});

test("only a court match with its key reads as one; its file is not football's", () => {
  expect(isCourtIndoor(basket)).toBe(true);
  expect(isCourtIndoor(padel)).toBe(true);
  expect(isCourtIndoor({ ...basket, key: "" })).toBe(false);
  expect(isCourtIndoor({ key: "k", match: newMatch("football", T0) })).toBe(false);
  expect(isCourtIndoor({ key: "k", match: { sport: "basketball" } })).toBe(false);
  expect(isCourtIndoor(null)).toBe(false);
  expect(COURT_INDOOR_FILE).not.toBe(INDOOR_MATCH_FILE);
});
