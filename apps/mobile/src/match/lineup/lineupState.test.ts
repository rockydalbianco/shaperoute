import type { MatchSport } from "@shaperoute/shared-types";

import { setCurrentOwner } from "../../account/currentOwner";
import { FORMATIONS, ON_PITCH, spotsOf } from "./formations";
import {
  exchanged,
  firstLineup,
  isLineup,
  keptSpot,
  MAX_NICKNAME,
  moved,
  placeNear,
  SQUAD_SIZE,
  withFormation,
  withName,
} from "./lineupState";
import { LINEUP_FILE, loadLineup, saveLineup } from "./lineupStore";

// The lineup's own rules (TASK-579 part A1): the formations the user chose,
// who stands where, and the file on the phone.

jest.mock("expo-file-system", () => jest.requireActual("../memoryFiles.testing"));
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const SPORTS: MatchSport[] = ["football", "futsal"];
const ALL = SPORTS.flatMap((sport) =>
  FORMATIONS[sport].map((formation) => [sport, formation] as const),
);
/** The pitch on the narrowest phone, 320 points wide. */
const NARROW = { width: 288, height: 288 / 0.7 };

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
});

test("the formations are the ones the user chose", () => {
  expect(FORMATIONS.football).toEqual([
    "4-4-2",
    "3-5-2",
    "4-3-3",
    "4-2-3-1",
    "3-4-3",
    "5-3-2",
  ]);
  expect(FORMATIONS.futsal).toEqual(["1-2-1", "2-2", "3-1", "2-1-1"]);
});

test.each(ALL)("%s %s: everyone on the pitch, nobody over another", (sport, name) => {
  const spots = spotsOf(sport, name);
  expect(spots).toHaveLength(ON_PITCH[sport]);
  spots.forEach((spot, i) => {
    expect(keptSpot(spot)).toEqual(spot);
    spots.slice(i + 1).forEach((other) => {
      const far = Math.hypot(
        (spot.x - other.x) * NARROW.width,
        (spot.y - other.y) * NARROW.height,
      );
      expect(far).toBeGreaterThanOrEqual(44);
    });
  });
});

test("a player moves alone, and never off the pitch", () => {
  const first = firstLineup("football");
  const next = moved(first, 9, { x: 2, y: -1 });
  expect(next.spots[9]).toEqual(keptSpot({ x: 2, y: -1 }));
  expect(next.spots[9].x).toBeLessThan(1);
  expect(next.spots.filter((spot, i) => spot !== first.spots[i])).toHaveLength(1);
});

test("two places change players: a swap on the pitch, a substitution with the bench", () => {
  const first = firstLineup("futsal");
  expect(exchanged(first, 1, 2).order.slice(0, 4)).toEqual([0, 2, 1, 3]);
  const sub = exchanged(first, 4, 9);
  expect(sub.order[4]).toBe(9);
  expect(sub.order[9]).toBe(4);
  expect(sub.spots).toBe(first.spots);
});

test("another formation keeps the players and their nicknames", () => {
  const named = withName(exchanged(firstLineup("football"), 0, 11), 3, "Rocky");
  const next = withFormation(named, "football", "3-5-2");
  expect(next.order).toEqual(named.order);
  expect(next.names[3]).toBe("Rocky");
  expect(next.spots).toEqual(spotsOf("football", "3-5-2"));
});

test("a nickname has a longest", () => {
  const long = withName(firstLineup("futsal"), 0, "x".repeat(40));
  expect(long.names[0]).toHaveLength(MAX_NICKNAME);
});

test.each([
  ["an emoji", "Portierone 1🧤", "Portierone 1"],
  ["an emoji that fits", "Portierone🧤x", "Portierone🧤"],
  ["a family", "Rocky 123👨‍👩‍👧", "Rocky 123"],
  ["a flag", "Rocky 12345🇮🇹", "Rocky 12345"],
  ["a skin tone", "Rocky 1234👍🏽", "Rocky 1234"],
])("the longest nickname never cuts %s in two", (_, written, kept) => {
  expect(withName(firstLineup("futsal"), 0, written).names[0]).toBe(kept);
});

test("the nearest place within reach, never the player's own", () => {
  const lineup = firstLineup("football");
  const two = lineup.spots[2];
  expect(placeNear(lineup, 1, { x: two.x + 0.02, y: two.y }, NARROW, 24)).toBe(2);
  expect(placeNear(lineup, 2, two, NARROW, 24)).toBeNull();
  expect(placeNear(lineup, 1, { x: 0.5, y: 0.35 }, NARROW, 24)).toBeNull();
});

describe("on the phone", () => {
  test("nothing kept is the first formation; what is saved comes back, by sport", () => {
    expect(loadLineup("futsal")).toEqual(firstLineup("futsal"));
    const mine = withName(
      moved(firstLineup("football"), 5, { x: 0.3, y: 0.4 }),
      5,
      "Ice",
    );
    expect(saveLineup("football", mine)).toBe(true);
    expect(
      saveLineup("futsal", withFormation(firstLineup("futsal"), "futsal", "2-2")),
    ).toBe(true);
    expect(loadLineup("football")).toEqual(mine);
    expect(loadLineup("futsal").formation).toBe("2-2");
  });

  test("each account has its own", () => {
    setCurrentOwner(1);
    saveLineup("football", withName(firstLineup("football"), 0, "One"));
    setCurrentOwner(2);
    expect(loadLineup("football").names[0]).toBe("");
    setCurrentOwner(1);
    expect(loadLineup("football").names[0]).toBe("One");
  });

  test.each([
    ["not JSON", "{"],
    ["a list", "[]"],
    ["not a lineup", JSON.stringify({ football: { formation: "4-4-2" } })],
  ])("a file that is %s gives the first formation", (_, text) => {
    files.set(`file:///documents/${LINEUP_FILE}`, text);
    expect(loadLineup("football")).toEqual(firstLineup("football"));
  });

  test("a lineup with a shirt twice, or of the other sport, is none", () => {
    const good = firstLineup("football");
    expect(isLineup(good, "football")).toBe(true);
    expect(isLineup(good, "futsal")).toBe(false);
    const twice = [...good.order];
    twice[1] = 0;
    expect(isLineup({ ...good, order: twice }, "football")).toBe(false);
    expect(good.order).toHaveLength(SQUAD_SIZE);
  });
});
