import type { LatLon } from "@shaperoute/shared-types";

import { metresBetween } from "../map/coordinates";
import type { Track, TrackFix } from "../navigation/trackRecorder";
import * as airGeometry from "./airGeometry";
import {
  bearingBetween,
  bearingOf,
  lengthOf,
  type Metres,
  planeAt,
  turnBetween,
} from "./airGeometry";
import * as airspaceLog from "./airspaceLog";
import { boxOf, inBox } from "./airspaceLog";
import { DANGER_CLASSES, heightOf as limitOf, withinOutline } from "./airspaceNear";
import { placeSeries, type ProfileBand, profileBands } from "./airspaceProfile";
import { flightNow, type FlightNow } from "./flight";
import { phaseNow } from "./flightParts";
import {
  altitudeSeries,
  CHART_BARS,
  CHART_SPAN_MS,
  climbOver,
  glideOver,
  GROUND_MS,
  type Instrument,
  instrumentNow,
  lastStretch,
  MIN_VARIO_AVG_SPAN_MS,
  MIN_VARIO_NOW_SPAN_MS,
  STALE_MS,
  takeoffOf,
  VARIO_AVG_MS,
  VARIO_NOW_MS,
} from "./instrument";
import type { Airspace } from "./openair";
import { flightOf, type Leg, pointAt, T0 } from "./syntheticFlight";
import {
  type Circling,
  circlingNow,
  circlings,
  MAX_STRAIGHT_IN_CIRCLE_MS,
  MIN_CIRCLE_TURN,
  MIN_STEP_M,
  MIN_TURN_RATE,
  MIN_TURN_SPAN_MS,
  TURN_WINDOW_MS,
} from "./thermal";
import { flightScreenData } from "./useFlightScreenData";

/**
 * The same numbers (TASK-534 part C, criteria 13–15): the flight screen's
 * sums, now kept as the track grows or looked for from its end, give
 * exactly what the sums of before gave. The sums of before are copied here,
 * as they were in `main` at 08458407, and are the reference.
 */

// ---- The sums of before (reference copies) -----------------------------

function heightOfFix(fix: TrackFix): number | null {
  const height = fix.altitudeM;
  return height === undefined || height === null || !Number.isFinite(height)
    ? null
    : height;
}

function lastWindowBefore(fixes: readonly TrackFix[], ms: number): readonly TrackFix[] {
  const last = fixes[fixes.length - 1];
  let first = fixes.length - 1;
  while (first > 0 && last.timeMs - fixes[first - 1].timeMs <= ms) {
    first -= 1;
  }
  return fixes.slice(first);
}

function groundBefore(fixes: readonly TrackFix[]): {
  speedMps: number | null;
  trackDeg: number | null;
} {
  if (fixes.length < 2) {
    return { speedMps: null, trackDeg: null };
  }
  const window = lastWindowBefore(fixes, GROUND_MS);
  const first = window[0];
  const last = window[window.length - 1];
  const ms = last.timeMs - first.timeMs;
  if (window.length < 2 || ms < GROUND_MS / 2) {
    return { speedMps: null, trackDeg: null };
  }
  let metres = 0;
  for (let i = 1; i < window.length; i += 1) {
    metres += metresBetween(window[i - 1].point, window[i].point);
  }
  const plane = planeAt(first.point);
  const a = plane(first.point);
  const b = plane(last.point);
  return {
    speedMps: metres / (ms / 1000),
    trackDeg: lengthOf(a, b) >= 3 ? bearingOf(a, b) : null,
  };
}

function instrumentBefore(
  track: Track,
  nowMs: number,
  takeoffMs: number | null,
  circling: boolean,
): Instrument {
  const fixes = track.fixes;
  let altM: number | null = null;
  let maxAltM: number | null = null;
  for (const fix of fixes) {
    const height = heightOfFix(fix);
    if (height !== null) {
      altM = height;
      maxAltM = maxAltM === null ? height : Math.max(maxAltM, height);
    }
  }
  const last = fixes[fixes.length - 1];
  const fresh = last !== undefined && nowMs - last.timeMs <= STALE_MS;
  const stretch = lastStretch(fixes);
  const ground = fresh ? groundBefore(stretch) : { speedMps: null, trackDeg: null };
  const takeoff = takeoffOf(track, takeoffMs);
  const here = last?.point ?? null;
  const takeoffAltM = takeoff?.altM ?? null;
  return {
    altM,
    maxAltM,
    varioMps: fresh ? climbOver(stretch, VARIO_NOW_MS, MIN_VARIO_NOW_SPAN_MS) : null,
    varioAvgMps: fresh ? climbOver(stretch, VARIO_AVG_MS, MIN_VARIO_AVG_SPAN_MS) : null,
    speedMps: ground.speedMps,
    trackDeg: ground.trackDeg,
    glideRatio: fresh && !circling ? glideOver(stretch) : null,
    takeoff,
    aboveTakeoffM: takeoffAltM !== null && altM !== null ? altM - takeoffAltM : null,
    takeoffDistanceM:
      takeoff !== null && here !== null ? metresBetween(here, takeoff.point) : null,
    takeoffBearingDeg:
      takeoff !== null && here !== null && metresBetween(here, takeoff.point) >= 3
        ? bearingBetween(here, takeoff.point)
        : null,
    flightMs: takeoff === null ? null : Math.max(0, nowMs - takeoff.atMs),
    accuracyM: last?.accuracyM ?? null,
  };
}

function altitudeSeriesBefore(track: Track, nowMs: number): (number | null)[] {
  const out: (number | null)[] = [];
  const from = nowMs - CHART_SPAN_MS;
  const slice = CHART_SPAN_MS / CHART_BARS;
  const fixes = track.fixes;
  let i = 0;
  let known: number | null = null;
  for (let bar = 0; bar < CHART_BARS; bar += 1) {
    const end = from + slice * (bar + 1);
    while (i < fixes.length && fixes[i].timeMs <= end) {
      const height = heightOfFix(fixes[i]);
      if (height !== null) {
        known = height;
      }
      i += 1;
    }
    out.push(known);
  }
  return out;
}

function placeSeriesBefore(track: Track, nowMs: number): (LatLon | null)[] {
  const out: (LatLon | null)[] = [];
  const from = nowMs - CHART_SPAN_MS;
  const slice = CHART_SPAN_MS / CHART_BARS;
  const fixes = track.fixes;
  let i = 0;
  let known: LatLon | null = null;
  for (let bar = 0; bar < CHART_BARS; bar += 1) {
    const end = from + slice * (bar + 1);
    while (i < fixes.length && fixes[i].timeMs <= end) {
      known = fixes[i].point;
      i += 1;
    }
    out.push(known);
  }
  return out;
}

function profileBandsBefore(
  places: readonly (LatLon | null)[],
  airspaces: readonly Airspace[],
  groundM: number | null,
): ProfileBand[][] {
  const known = places.filter((place): place is LatLon => place !== null);
  if (known.length === 0) {
    return places.map(() => []);
  }
  const span = boxOf(known);
  const near = airspaces
    .map((airspace) => ({ airspace, box: boxOf(airspace.points) }))
    .filter(
      ({ box }) =>
        box.south <= span.north &&
        box.north >= span.south &&
        box.west <= span.east &&
        box.east >= span.west,
    );
  return places.map((place) => {
    if (place === null) {
      return [];
    }
    const bands: ProfileBand[] = [];
    for (const { airspace, box } of near) {
      if (!inBox(box, place) || !withinOutline(place, airspace.points)) {
        continue;
      }
      bands.push({
        floorM: limitOf(airspace.floor, groundM).metres ?? Number.NEGATIVE_INFINITY,
        ceilingM: limitOf(airspace.ceiling, groundM).metres ?? Number.POSITIVE_INFINITY,
        danger: DANGER_CLASSES.includes(airspace.class),
      });
    }
    return bands;
  });
}

function flightNowBefore(track: Track, nowMs: number): FlightNow {
  const fixes = track.fixes;
  let maxAltM: number | null = null;
  let altM: number | null = null;
  for (const fix of fixes) {
    const height = heightOfFix(fix);
    if (height !== null) {
      altM = height;
      maxAltM = maxAltM === null ? height : Math.max(maxAltM, height);
    }
  }
  const last = fixes[fixes.length - 1];
  const fresh = last !== undefined && nowMs - last.timeMs <= 20_000;
  const stretch = lastStretch(fixes);
  let vario: number | null = null;
  if (fresh) {
    const top = heightOfFix(last);
    const first =
      stretch.find(
        (fix) => fix.timeMs >= last.timeMs - 10_000 && heightOfFix(fix) !== null,
      ) ?? null;
    vario =
      top === null || first === null || last.timeMs - first.timeMs < 5_000
        ? null
        : (top - (heightOfFix(first) as number)) /
          ((last.timeMs - first.timeMs) / 1000);
  }
  let speed: number | null = null;
  if (fresh) {
    const end = stretch.length - 1;
    let metres = 0;
    let first = end;
    while (first > 0 && last.timeMs - stretch[first - 1].timeMs <= 5_000) {
      metres += metresBetween(stretch[first - 1].point, stretch[first].point);
      first -= 1;
    }
    const span = last.timeMs - stretch[first].timeMs;
    speed = span >= 2_000 ? metres / (span / 1000) : null;
  }
  return {
    altM: altM === null ? null : Math.round(altM),
    maxAltM: maxAltM === null ? null : Math.round(maxAltM),
    varioMps: vario === null ? null : Math.round(vario * 10) / 10,
    speedMps: speed,
  };
}

type Step = { atMs: number; heading: number | null; gap: boolean };

function circlingsBefore(track: Track): Circling[] {
  const fixes = track.fixes;
  if (fixes.length < 3) {
    return [];
  }
  const plane = planeAt(fixes[0].point);
  const at = (fix: TrackFix): Metres => plane(fix.point);
  const steps: Step[] = [];
  for (let i = 0; i < fixes.length; i += 1) {
    const fix = fixes[i];
    if (i === 0 || fix.gap === true) {
      steps.push({ atMs: fix.timeMs, heading: null, gap: true });
      continue;
    }
    const a = at(fixes[i - 1]);
    const b = at(fix);
    steps.push({
      atMs: fix.timeMs,
      heading: lengthOf(a, b) >= MIN_STEP_M ? bearingOf(a, b) : null,
      gap: false,
    });
  }
  const turnInto: number[] = steps.map(() => 0);
  let lastHeading: number | null = null;
  for (let i = 0; i < steps.length; i += 1) {
    if (steps[i].gap) {
      lastHeading = null;
    }
    const heading = steps[i].heading;
    if (heading === null) {
      continue;
    }
    if (lastHeading !== null) {
      turnInto[i] = turnBetween(lastHeading, heading);
    }
    lastHeading = heading;
  }
  const turning: boolean[] = steps.map(() => false);
  let start = 0;
  let sum = 0;
  for (let i = 0; i < steps.length; i += 1) {
    sum += turnInto[i];
    while (steps[i].atMs - steps[start].atMs > TURN_WINDOW_MS) {
      start += 1;
      sum -= turnInto[start];
    }
    const span = steps[i].atMs - steps[start].atMs;
    turning[i] =
      span >= MIN_TURN_SPAN_MS && Math.abs(sum) / (span / 1000) >= MIN_TURN_RATE;
  }
  const runs: { from: number; to: number }[] = [];
  for (let i = 0; i < fixes.length; i += 1) {
    if (!turning[i]) {
      continue;
    }
    const last = runs[runs.length - 1];
    if (
      last !== undefined &&
      fixes[i].timeMs - fixes[last.to].timeMs <= MAX_STRAIGHT_IN_CIRCLE_MS &&
      !fixes.slice(last.to + 1, i + 1).some((fix) => fix.gap === true)
    ) {
      last.to = i;
    } else {
      runs.push({ from: i, to: i });
    }
  }
  const out: Circling[] = [];
  for (const run of runs) {
    let from = run.from;
    while (
      from > 0 &&
      fixes[from].gap !== true &&
      fixes[run.from].timeMs - fixes[from - 1].timeMs <= TURN_WINDOW_MS / 2
    ) {
      from -= 1;
    }
    let turn = 0;
    for (let i = from + 1; i <= run.to; i += 1) {
      turn += turnInto[i];
    }
    if (Math.abs(turn) < MIN_CIRCLE_TURN) {
      continue;
    }
    const startAltM = heightOfFix(fixes[from]);
    const endAltM = heightOfFix(fixes[run.to]);
    const ms = fixes[run.to].timeMs - fixes[from].timeMs;
    const gainM = startAltM === null || endAltM === null ? null : endAltM - startAltM;
    out.push({
      from,
      to: run.to,
      startMs: fixes[from].timeMs,
      endMs: fixes[run.to].timeMs,
      turnDeg: turn,
      startAltM,
      endAltM,
      gainM,
      avgMps: gainM === null || ms <= 0 ? null : gainM / (ms / 1000),
    });
  }
  return out;
}

// ---- Three flights ------------------------------------------------------

const glide = (seconds: number, headingDeg = 90, varioMps = -1.2): Leg => ({
  kind: "glide",
  seconds,
  airspeedMps: 10,
  headingDeg,
  varioMps,
});
const circle = (seconds: number, direction: 1 | -1 = 1, varioMps = 2.4): Leg => ({
  kind: "circle",
  seconds,
  airspeedMps: 10,
  turnSeconds: 20,
  direction,
  varioMps,
});

/** A pause's gap at fix `at`, and fixes without a height from `blank`. */
function withHoles(track: Track, at: number, blank: number): Track {
  const fixes = track.fixes.map((fix, index) => {
    if (index === at) {
      return { ...fix, gap: true as const, timeMs: fix.timeMs + 30_000 };
    }
    const late = index > at ? { ...fix, timeMs: fix.timeMs + 30_000 } : fix;
    return index >= blank && index < blank + 4 ? { ...late, altitudeM: null } : late;
  });
  return { ...track, fixes };
}

const SHORT = flightOf([glide(40)]);
const THERMALS = withHoles(
  flightOf(
    [glide(60), circle(90), glide(30, 200), circle(120, -1), glide(45, 10), circle(80)],
    { fromAltM: 1800, wind: { fromDeg: 270, mps: 4 } },
  ),
  200,
  300,
);
/** Three hours at one fix a second: 10 800 fixes. */
const LONG = flightOf(
  Array.from({ length: 12 }, (_, i) => [
    glide(600, (i * 37) % 360, -1.1),
    circle(300, i % 2 === 0 ? 1 : -1, 2.1),
  ]).flat(),
  { fromAltM: 2200, wind: { fromDeg: 230, mps: 5 } },
);

const AIRSPACES: Airspace[] = [
  {
    class: "R",
    name: "NEAR",
    floor: { kind: "ground" },
    ceiling: { kind: "aboveSea", metres: 2500 },
    points: [pointAt(-2000, -2000), pointAt(4000, -2000), pointAt(4000, 3000)],
  },
  {
    class: "C",
    name: "OVER",
    floor: { kind: "aboveGround", metres: 300 },
    ceiling: { kind: "unlimited" },
    points: [
      pointAt(1000, -500),
      pointAt(9000, -500),
      pointAt(9000, 6000),
      pointAt(1000, 6000),
    ],
  },
  {
    class: "D",
    name: "FAR",
    floor: { kind: "flightLevel", level: 95 },
    ceiling: { kind: "flightLevel", level: 195 },
    points: [pointAt(90_000, 90_000), pointAt(91_000, 90_000), pointAt(91_000, 91_000)],
  },
];

/** The track up to its fix `count`, as the recording had it then. */
function upTo(track: Track, count: number): Track {
  return { ...track, fixes: track.fixes.slice(0, count) };
}

function same(track: Track, nowMs: number): void {
  const takeoffMs = track.fixes[0]?.timeMs ?? null;
  const all = circlings(track);
  expect(all).toEqual(circlingsBefore(track));
  const circling = circlingNow(track, all);
  expect(instrumentNow(track, nowMs, takeoffMs, circling)).toEqual(
    instrumentBefore(track, nowMs, takeoffMs, circling),
  );
  expect(flightNow(track, nowMs)).toEqual(flightNowBefore(track, nowMs));
  expect(altitudeSeries(track, nowMs)).toEqual(altitudeSeriesBefore(track, nowMs));
  const places = placeSeries(track, nowMs);
  expect(places).toEqual(placeSeriesBefore(track, nowMs));
  expect(profileBands(places, AIRSPACES, 900)).toEqual(
    profileBandsBefore(places, AIRSPACES, 900),
  );
  const data = flightScreenData(track, nowMs, takeoffMs, false);
  expect(data.instrument).toEqual(instrumentBefore(track, nowMs, takeoffMs, circling));
  expect(data.altitudes).toEqual(altitudeSeriesBefore(track, nowMs));
}

describe("the same numbers as before (criterion 13)", () => {
  it.each([
    ["a short flight", SHORT],
    ["a flight of thermals, with a pause and heights missing", THERMALS],
  ])("%s, at every fix as it grows", (_name, track) => {
    for (let count = 0; count <= track.fixes.length; count += 1) {
      const now = upTo(track, count);
      const lastMs = now.fixes[count - 1]?.timeMs ?? T0;
      same(now, lastMs);
      // A tick later, and once the fixes are old.
      same(now, lastMs + 1000);
      same(now, lastMs + 25_000);
    }
  });

  it("three hours of flight, 10 800 fixes, every ten minutes as it grows", () => {
    expect(LONG.fixes.length).toBeGreaterThanOrEqual(10_800);
    for (let count = 1; count <= LONG.fixes.length; count += 600) {
      same(upTo(LONG, count), LONG.fixes[count - 1].timeMs);
    }
    same(LONG, LONG.fixes[LONG.fixes.length - 1].timeMs);
  });

  it("the flights have circlings and bands to compare", () => {
    expect(circlingsBefore(THERMALS).length).toBeGreaterThanOrEqual(3);
    expect(circlingsBefore(LONG).length).toBeGreaterThanOrEqual(12);
    const places = placeSeriesBefore(THERMALS, THERMALS.fixes[400].timeMs);
    expect(profileBandsBefore(places, AIRSPACES, 900).flat().length).toBeGreaterThan(0);
  });

  it("the phase of now, from the same track twice", () => {
    for (const track of [SHORT, THERMALS, LONG]) {
      expect(phaseNow(track)).toBe(phaseNow({ ...track }));
    }
  });
});

describe("as the track grows (criteria 14 and 15)", () => {
  afterEach(() => jest.restoreAllMocks());

  it("a fix more puts at most two fixes on the plane, not the whole flight", () => {
    let placed = 0;
    const real = airGeometry.planeAt;
    jest.spyOn(airGeometry, "planeAt").mockImplementation((origin) => {
      const plane = real(origin);
      return (point) => {
        placed += 1;
        return plane(point);
      };
    });
    const grown = upTo(LONG, 5_000);
    circlings(grown);
    for (let count = 5_001; count <= 5_010; count += 1) {
      placed = 0;
      const now = upTo(LONG, count);
      expect(circlings(now)).toEqual(circlingsBefore(now));
      // The reference put every fix on the plane, twice.
      expect(placed).toBeGreaterThan(count);
      // The walk, only the new one.
      placed = 0;
      circlings(upTo(LONG, count + 1));
      expect(placed).toBeLessThanOrEqual(2);
    }
  });

  it("the bounds of a file's volumes are worked out once", () => {
    const boxes = jest.spyOn(airspaceLog, "boxOf");
    const places = placeSeries(THERMALS, THERMALS.fixes[400].timeMs);
    const file = AIRSPACES.map((one) => ({ ...one }));
    profileBands(places, file, 900);
    profileBands(places, file, 900);
    const ofVolumes = boxes.mock.calls.filter(([points]) =>
      file.some((one) => one.points === points),
    );
    expect(ofVolumes).toHaveLength(file.length);
  });
});
