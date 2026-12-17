import {
  INDOOR_COURT_MATCH_SPORTS,
  INDOOR_MATCH_MAX_S,
  INDOOR_MATCH_MAX_SPEED_M_S,
} from "@shaperoute/shared-types";

import { basketTap, basketWhistle, newBasket, withBasketSetup } from "./basketState";
import {
  type CourtIndoor,
  courtIndoorMatchRequest,
  courtIndoorRunRequest,
  courtIndoorWindow,
  endCourtIndoor,
  isIndoorCourtSport,
  resumeCourtIndoor,
} from "./courtIndoor";
import { newTennis, tennisGame, withTennisSetup } from "./tennisState";

// A match of basketball, tennis or padel indoors (TASK-552 part D1b-A): its
// window on the clock, and the two bodies, run then match.

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;

function basket(): CourtIndoor {
  let match = withBasketSetup(newBasket(T0), {
    team: "Bar Sport",
    opponent: null,
    position: "center",
  });
  match = basketWhistle(match, T0 + 2 * MIN);
  match = basketTap(match, "two", T0 + 5 * MIN);
  match = basketWhistle(match, T0 + 12 * MIN);
  match = basketWhistle(match, T0 + 14 * MIN);
  return { key: "k1", match: endCourtIndoor(match, T0 + 30 * MIN) };
}

test("the three sports, and no other", () => {
  for (const sport of INDOOR_COURT_MATCH_SPORTS) {
    expect(isIndoorCourtSport(sport)).toBe(true);
  }
  expect(isIndoorCourtSport("football")).toBe(false);
  expect(isIndoorCourtSport("golf")).toBe(false);
});

test("a match under way has no window and no bodies", () => {
  const going: CourtIndoor = { key: "k", match: basketWhistle(newBasket(T0), T0) };
  expect(courtIndoorWindow(going)).toBeNull();
  expect(courtIndoorRunRequest(going, 1000)).toBeNull();
  expect(courtIndoorMatchRequest(going)).toBeNull();
});

test("basketball: from the first whistle to «Stop», the quarters inside", () => {
  const indoor = basket();
  expect(courtIndoorWindow(indoor)).toEqual({
    startMs: T0 + 2 * MIN,
    endMs: T0 + 30 * MIN,
  });
  expect(courtIndoorRunRequest(indoor, 2400.4)).toEqual({
    activity: "basketball",
    started_at: new Date(T0 + 2 * MIN).toISOString(),
    ended_at: new Date(T0 + 30 * MIN).toISOString(),
    distance_m: 2400,
  });
  const match = courtIndoorMatchRequest(indoor);
  expect(match?.periods).toEqual([
    { from_s: 0, to_s: 600 },
    { from_s: 720, to_s: 1680 },
  ]);
  expect(match?.events).toEqual([{ kind: "two", period: 1, second: 180 }]);
  expect(match?.team).toBe("Bar Sport");
  expect(match?.score_us).toBe(2);
});

test("tennis and padel: from the first set to «Stop»", () => {
  for (const sport of ["tennis", "padel"] as const) {
    let match = withTennisSetup(
      newTennis(sport, T0),
      { format: null, side: null, team: null, opponent: null },
      T0 + MIN,
    );
    match = tennisGame(match, "us", T0 + 5 * MIN);
    const indoor: CourtIndoor = {
      key: "t",
      match: endCourtIndoor(match, T0 + 41 * MIN),
    };
    expect(courtIndoorWindow(indoor)).toEqual({
      startMs: T0 + MIN,
      endMs: T0 + 41 * MIN,
    });
    expect(courtIndoorRunRequest(indoor, null)?.activity).toBe(sport);
    expect(courtIndoorRunRequest(indoor, null)?.distance_m).toBe(0);
    expect(courtIndoorMatchRequest(indoor)?.sets).toEqual([{ us: 1, them: 0 }]);
  }
});

test("with nothing played it counts from the sheet", () => {
  const indoor: CourtIndoor = {
    key: "k",
    match: endCourtIndoor(newBasket(T0), T0 + 10 * MIN),
  };
  expect(courtIndoorWindow(indoor)).toEqual({ startMs: T0, endMs: T0 + 10 * MIN });
  const nothing: CourtIndoor = { key: "k", match: endCourtIndoor(newBasket(T0), T0) };
  expect(courtIndoorWindow(nothing)).toBeNull();
});

test("at most six hours, and no metres faster than a player", () => {
  const long: CourtIndoor = {
    key: "k",
    match: endCourtIndoor(newBasket(T0), T0 + 8 * 60 * MIN),
  };
  const window = courtIndoorWindow(long);
  expect(window).not.toBeNull();
  expect(((window?.endMs ?? 0) - (window?.startMs ?? 0)) / 1000).toBe(
    INDOOR_MATCH_MAX_S,
  );
  const short: CourtIndoor = {
    key: "k",
    match: endCourtIndoor(newBasket(T0), T0 + 10 * MIN),
  };
  const fast = INDOOR_MATCH_MAX_SPEED_M_S * 600 + 1;
  expect(courtIndoorRunRequest(short, fast)?.distance_m).toBe(0);
});

test("the heart rate goes with the run", () => {
  expect(
    courtIndoorRunRequest(basket(), 1000, { avgBpm: 150, maxBpm: 180, shown: false }),
  ).toMatchObject({ heart_avg_bpm: 150, heart_max_bpm: 180, heart_shown: false });
});

test("«Keep going» opens again what «Stop» closed", () => {
  const going = basketWhistle(newBasket(T0), T0 + MIN);
  const ended = endCourtIndoor(going, T0 + 9 * MIN);
  expect(ended.endedMs).toBe(T0 + 9 * MIN);
  const back = resumeCourtIndoor(ended);
  expect(back.endedMs).toBeNull();
  expect(back.sport === "basketball" && back.quarters[0].toMs).toBeNull();
});
