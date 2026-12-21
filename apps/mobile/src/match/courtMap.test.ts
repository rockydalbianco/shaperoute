import type { Court, LatLon, PitchCorner } from "@shaperoute/shared-types";

import { fromPlane, toPlane, type Xy } from "../mapdraw/plane";
import type { TrackFix } from "../navigation/trackRecorder";
import {
  COURT_SIZE_M,
  courtHeatOf,
  courtHeatSeconds,
  courtOfMatch,
  courtOfTaps,
  courtRequestPart,
  goodEnoughGps,
  halvesOf,
  hasCourtHeat,
  sharesOf,
  withCourt,
  withCourtHeat,
} from "./courtMap";

// Where the player was on a court of basketball or tennis (TASK-552 part
// J2): half the court, both ends on one, a few large zones; the court of
// OpenStreetMap that holds the match, or of two taps.

const ORIGIN: LatLon = [46.0671, 11.1214];
const T0 = Date.UTC(2026, 11, 17, 18);
const RAD = Math.PI / 180;
const STEP_MS = 5000;

/** A court `length` by `width` lying at `deg` (from east, turning to
 * north): its frame and its corners around it. */
function courtAt(deg: number, length: number, width: number, shift: Xy = [0, 0]) {
  const u: Xy = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
  const v: Xy = [-u[1], u[0]];
  const point = (s: number, t: number): LatLon =>
    fromPlane(ORIGIN, [shift[0] + s * u[0] + t * v[0], shift[1] + s * u[1] + t * v[1]]);
  const corners = [
    point(0, 0),
    point(length, 0),
    point(length, width),
    point(0, width),
  ] as [PitchCorner, PitchCorner, PitchCorner, PitchCorner];
  return { point, corners };
}

const [TL, TW] = COURT_SIZE_M.tennis;
const TENNIS = courtAt(20, TL, TW);

function fixesAt(points: LatLon[], accuracyM: number | null = 4): TrackFix[] {
  return points.map((point, i) => ({ point, timeMs: T0 + i * STEP_MS, accuracyM }));
}

/** `count` fixes at one place, then one more to close the last step. */
function stay(point: LatLon, count: number): LatLon[] {
  return new Array<LatLon>(count).fill(point);
}

test("only basketball and tennis have a heat map", () => {
  expect(hasCourtHeat("tennis")).toBe(true);
  expect(hasCourtHeat("basketball")).toBe(true);
  expect(hasCourtHeat("padel")).toBe(false);
  expect(hasCourtHeat("football")).toBe(false);
});

test("tennis: 3 from the baseline to the net by 2 sides, the top row first", () => {
  // At the near baseline on the side drawn on top: zone 0.
  const fixes = fixesAt([
    ...stay(TENNIS.point(1, TW - 2), 10),
    TENNIS.point(1, TW - 2),
  ]);
  const heat = courtHeatOf("tennis", TENNIS.corners, fixes, []);
  expect(heat.cells).toHaveLength(6);
  expect(heat.cells[0]).toBe(10 * STEP_MS);
  // At the net on the side drawn below: the last zone.
  const net = fixesAt([...stay(TENNIS.point(TL / 2 - 1, 1), 4), TENNIS.point(0, 0)]);
  expect(courtHeatOf("tennis", TENNIS.corners, net, []).cells[5]).toBe(4 * STEP_MS);
});

test("the far end is turned onto the near one: the player's right stays the right", () => {
  const near = TENNIS.point(2, 3);
  const far = TENNIS.point(TL - 2, TW - 3);
  const a = courtHeatOf(
    "tennis",
    TENNIS.corners,
    fixesAt([...stay(near, 6), near]),
    [],
  );
  const b = courtHeatOf("tennis", TENNIS.corners, fixesAt([...stay(far, 6), far]), []);
  expect(b.cells).toEqual(a.cells);
  expect(a.cells.filter((ms) => ms > 0)).toHaveLength(1);
});

test("basketball: 3 bands from the basket to the half-way line", () => {
  const [BL, BW] = COURT_SIZE_M.basketball;
  const court = courtAt(-35, BL, BW, [40, 10]);
  const points = [
    ...stay(court.point(2, 7), 3), // under the basket
    ...stay(court.point(7, 2), 2), // the middle band
    ...stay(court.point(BL - 2, 9), 5), // under the other basket: the first band
    court.point(BL - 2, 9),
  ];
  const heat = courtHeatOf("basketball", court.corners, fixesAt(points), []);
  expect(heat.cells).toEqual([8 * STEP_MS, 2 * STEP_MS, 0]);
});

test("a fix more than 3 m off the lines is not on the court", () => {
  const off = TENNIS.point(TL / 2, TW + 4);
  const on = TENNIS.point(TL / 2, TW + 2);
  const heat = courtHeatOf(
    "tennis",
    TENNIS.corners,
    fixesAt([...stay(off, 3), ...stay(on, 2), on]),
    [],
  );
  expect(heat.insideMs).toBe(2 * STEP_MS);
  expect(heat.totalMs).toBe(5 * STEP_MS);
});

test("only the periods count, and the seconds kept are whole", () => {
  const points = [...stay(TENNIS.point(3, 3), 20), TENNIS.point(3, 3)];
  const halves = [{ fromMs: T0 + 5 * STEP_MS, toMs: T0 + 9 * STEP_MS }];
  const heat = courtHeatSeconds(
    "tennis",
    { corners: TENNIS.corners, source: "osm" },
    fixesAt(points),
    halves,
  );
  expect(heat.reduce((a, b) => a + b, 0)).toBe(25);
  expect(heat.every(Number.isInteger)).toBe(true);
});

test("the sets added by hand at the end count for nothing", () => {
  expect(
    halvesOf([
      { fromMs: 1, toMs: 2 },
      { fromMs: null, toMs: null },
      { fromMs: 3, toMs: null },
    ]),
  ).toEqual([
    { fromMs: 1, toMs: 2 },
    { fromMs: 3, toMs: null },
  ]);
});

test("a poor GPS (median accuracy past 10 m) has no map", () => {
  const point = TENNIS.point(3, 3);
  expect(goodEnoughGps(fixesAt(stay(point, 5), 6))).toBe(true);
  expect(goodEnoughGps(fixesAt(stay(point, 5), 10))).toBe(true);
  expect(goodEnoughGps(fixesAt(stay(point, 5), 12))).toBe(false);
  const mixed = [...fixesAt(stay(point, 3), 15), ...fixesAt(stay(point, 2), 4)];
  expect(goodEnoughGps(mixed)).toBe(false);
  expect(goodEnoughGps(fixesAt(stay(point, 5), null))).toBe(true);
});

test("the shares in whole per cent; all 0 without time", () => {
  expect(sharesOf([300, 100, 0])).toEqual([75, 25, 0]);
  expect(sharesOf([0, 0, 0])).toEqual([0, 0, 0]);
});

function osm(id: string, sport: Court["sport"], corners: Court["corners"]): Court {
  return { id, sport, corners, length_m: 36, width_m: 18, distance_m: 10 };
}

test("of the courts near, the one of the sport that holds the match", () => {
  const next = courtAt(20, TL, TW, [0, 14]);
  const padel = courtAt(20, 20, 10, [0, 0]);
  const points = [
    ...stay(TENNIS.point(3, 3), 30),
    ...stay(next.point(3, 3), 10),
    TENNIS.point(3, 3),
  ];
  const courts = [
    osm("way/2", "tennis", next.corners),
    osm("way/3", "padel", padel.corners),
    osm("way/1", "tennis", TENNIS.corners),
  ];
  expect(courtOfMatch("tennis", courts, fixesAt(points), [])).toEqual({
    corners: TENNIS.corners,
    source: "osm",
  });
  // Played elsewhere: none, and two taps.
  const away = courtAt(0, TL, TW, [300, 0]);
  const there = fixesAt([...stay(away.point(3, 3), 10), away.point(3, 3)]);
  expect(courtOfMatch("tennis", courts, there, [])).toBeNull();
});

/** Up and down a court lying at `deg`, along its baseline and its length. */
function rally(court: ReturnType<typeof courtAt>, length: number, width: number) {
  return fixesAt(
    Array.from({ length: 300 }, (_, i) =>
      court.point(1 + ((i * 7) % (length - 2)), 1 + ((i * 3) % (width - 2))),
    ),
  );
}

function sidesOf(corners: readonly LatLon[]): number[] {
  const xy = corners.map((corner) => toPlane(corners[0], corner));
  return xy.map((here, i) => {
    const next = xy[(i + 1) % 4];
    return Math.round(Math.hypot(next[0] - here[0], next[1] - here[1]) * 10) / 10;
  });
}

function longSideDeg(corners: readonly LatLon[]): number {
  const xy = corners.map((corner) => toPlane(corners[0], corner));
  const a = sidesOf(corners);
  const [from, to] = a[0] >= a[1] ? [xy[0], xy[1]] : [xy[1], xy[2]];
  const deg = Math.atan2(to[1] - from[1], to[0] - from[0]) / RAD;
  return Math.round(((deg % 180) + 180) % 180);
}

test.each([20, 75, 140])(
  "two taps on opposite corners: the court of the rules along the track at %i°",
  (deg) => {
    const court = courtAt(deg, TL, TW);
    const fixes = rally(court, TL, TW);
    const got = courtOfTaps(
      "tennis",
      court.point(0, 0),
      court.point(TL, TW),
      fixes,
      [],
    );
    expect(got?.source).toBe("taps");
    const corners = got?.corners ?? [];
    expect(sidesOf(corners)).toEqual([23.8, 11, 23.8, 11]);
    expect(longSideDeg(corners)).toBe(deg);
    // The two taps are two of its corners.
    expect(corners[0]).toEqual(court.point(0, 0).map((x) => Math.round(x * 1e7) / 1e7));
  },
);

test("the other diagonal and basketball's court too", () => {
  const [BL, BW] = COURT_SIZE_M.basketball;
  const court = courtAt(50, BL, BW);
  const fixes = rally(court, BL, BW);
  const got = courtOfTaps(
    "basketball",
    court.point(BL, 0),
    court.point(0, BW),
    fixes,
    [],
  );
  expect(sidesOf(got?.corners ?? [])).toEqual([28, 15, 28, 15]);
  expect(longSideDeg(got?.corners ?? [])).toBe(50);
});

test("two taps too close, or a whole park, make no court", () => {
  const fixes = rally(TENNIS, TL, TW);
  expect(
    courtOfTaps("tennis", TENNIS.point(0, 0), TENNIS.point(5, 3), fixes, []),
  ).toBeNull();
  expect(
    courtOfTaps("tennis", TENNIS.point(0, 0), TENNIS.point(120, 60), fixes, []),
  ).toBeNull();
  expect(
    courtOfTaps("tennis", TENNIS.point(0, 0), TENNIS.point(0, 0), fixes, []),
  ).toBeNull();
});

test("a new court takes its heat map away; the same heat map keeps the match", () => {
  const court = { corners: TENNIS.corners, source: "osm" as const };
  const before = { sport: "tennis", court, heat: [1, 2, 3, 4, 5, 6] };
  expect(withCourt(before, null)).toEqual({ sport: "tennis", court: null, heat: null });
  expect(withCourtHeat(before, [1, 2, 3, 4, 5, 6])).toBe(before);
  expect(withCourtHeat(before, [6, 5, 4, 3, 2, 1]).heat).toEqual([6, 5, 4, 3, 2, 1]);
});

test("the request: both together, the heat map only with its court and its zones", () => {
  const court = { corners: TENNIS.corners, source: "taps" as const };
  const heat = [10, 0, 0, 5, 0, 1];
  expect(courtRequestPart("tennis", { court, heat })).toEqual({ court, heat });
  expect(courtRequestPart("tennis", { court, heat: [1, 2, 3] })).toEqual({ court });
  expect(courtRequestPart("tennis", { court, heat: [1, 2, 3, 4, 5, 0.5] })).toEqual({
    court,
  });
  expect(courtRequestPart("basketball", { court, heat: [1, 2, 3] })).toEqual({
    court,
    heat: [1, 2, 3],
  });
  expect(courtRequestPart("padel", { court, heat })).toEqual({});
  expect(courtRequestPart("tennis", { court: null, heat })).toEqual({});
  expect(courtRequestPart("tennis", {})).toEqual({});
  const broken = { corners: TENNIS.corners.slice(0, 3), source: "osm" } as never;
  expect(courtRequestPart("tennis", { court: broken, heat })).toEqual({});
});
