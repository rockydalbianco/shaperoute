import type { LatLon } from "@shaperoute/shared-types";

import { activityKey } from "../activities/activityKey";
import type { KeptList } from "../storage/keptList";
import { type FlightFix, flightFixesOf, type KeptFlightEntry } from "./flightArchive";
import {
  dotsNear,
  type FlightThermals,
  isFlightThermals,
  type KeptThermal,
  MAX_DOTS,
  MERGE_M,
  MIN_CLIMB_MPS,
  myThermalsStep,
  type MyThermalsShelf,
  NEAR_M,
  thermalsOfFlight,
} from "./myThermals";
import { MY_THERMALS_ON } from "./myThermalsSwitch";
import { ORIGIN, flightOf } from "./syntheticFlight";
import { destination, distanceM } from "./taskRoute";

jest.mock("expo-file-system", () => ({
  File: class {},
  Directory: class {},
  Paths: { document: { uri: "file:///documents/" } },
}));

const DAY = 86_400_000;

/** A made-up flight `day` days after T0 with one thermal climbing at
 * `climb`. */
function flight(day: number, climb: number): FlightFix[] {
  return flightFixesOf(
    flightOf(
      [
        { kind: "glide", seconds: 90, airspeedMps: 10, headingDeg: 60, varioMps: -1 },
        {
          kind: "circle",
          seconds: 200,
          airspeedMps: 10,
          turnSeconds: 22,
          direction: 1,
          varioMps: climb,
        },
        { kind: "glide", seconds: 90, airspeedMps: 10, headingDeg: 90, varioMps: -1 },
      ],
      { fromAltM: 1800 },
    ),
  ).map((fix) => ({ ...fix, timeMs: fix.timeMs + day * DAY }));
}

function entryOf(fixes: FlightFix[]): KeptFlightEntry {
  return {
    key: activityKey(fixes[0]),
    source: "muw",
    startMs: fixes[0].timeMs,
    takeoff: fixes[0].point,
  };
}

/** A list in memory that counts its writes. */
function memoryList(): KeptList<FlightThermals> & { saves: number } {
  let kept: FlightThermals[] = [];
  return {
    saves: 0,
    load() {
      return kept.map((one) => ({ ...one }));
    },
    save(list) {
      this.saves += 1;
      kept = JSON.parse(JSON.stringify(list)) as FlightThermals[];
      return true;
    },
  };
}

function shelfOf(flights: FlightFix[][]) {
  const byKey = new Map(flights.map((fixes) => [activityKey(fixes[0]), fixes]));
  const reads: string[] = [];
  const list = memoryList();
  const shelf: MyThermalsShelf & { entries: KeptFlightEntry[] } = {
    entries: flights.map(entryOf).sort((a, b) => a.startMs - b.startMs),
    flights() {
      return this.entries;
    },
    read(key) {
      reads.push(key);
      return byKey.get(key) ?? null;
    },
    list,
  };
  return { shelf, reads, list };
}

/** A kept thermal `east`, `north` metres from ORIGIN. */
function thermal(
  east: number,
  north: number,
  climb: number,
  seconds: number,
  day: number,
  exitAltM = 2000,
): KeptThermal {
  const towards = destination(ORIGIN, 90, east);
  return {
    centre: destination(towards, 0, north),
    climbMps: climb,
    seconds,
    exitAltM,
    atMs: day * DAY,
  };
}

describe("myThermals", () => {
  it("is on since the user's yes (part C)", () => {
    expect(MY_THERMALS_ON).toBe(true);
  });

  it("keeps a flight's thermals of MIN_CLIMB_MPS or more", () => {
    const good = thermalsOfFlight(flight(1, 2));
    expect(good).toHaveLength(1);
    expect(good[0].climbMps).toBeGreaterThan(1.5);
    expect(good[0].climbMps).toBeLessThan(2.5);
    expect(good[0].seconds).toBeGreaterThan(100);
    expect(good[0].exitAltM).toBeGreaterThan(1800);
    expect(isFlightThermals({ key: "k", thermals: good })).toBe(true);
    expect(thermalsOfFlight(flight(1, MIN_CLIMB_MPS / 2))).toEqual([]);
    expect(thermalsOfFlight([])).toEqual([]);
  });

  it("works out each flight once, a step at a time, the latest first", () => {
    const flights = [flight(1, 2), flight(2, 3), flight(3, 1)];
    const { shelf, reads, list } = shelfOf(flights);

    const first = myThermalsStep(shelf);
    expect(first.pending).toBe(2);
    expect(reads).toEqual([activityKey(flights[2][0])]);
    expect(list.saves).toBe(1);

    myThermalsStep(shelf);
    const last = myThermalsStep(shelf);
    expect(last.pending).toBe(0);
    expect(last.flights).toHaveLength(3);
    expect(reads).toHaveLength(3);

    // Nothing new: nothing read, nothing written.
    const again = myThermalsStep(shelf);
    expect(again.pending).toBe(0);
    expect(reads).toHaveLength(3);
    expect(list.saves).toBe(3);
  });

  it("adds a new flight and drops one no longer kept", () => {
    const flights = [flight(1, 2), flight(2, 3)];
    const { shelf, reads, list } = shelfOf(flights);
    myThermalsStep(shelf, 10);
    expect(reads).toHaveLength(2);

    const newer = flight(5, 2.5);
    shelf.entries = [entryOf(flights[1]), entryOf(newer)];
    const byKeyRead = shelf.read.bind(shelf);
    shelf.read = (key) =>
      key === activityKey(newer[0]) ? (reads.push(key), newer) : byKeyRead(key);
    const step = myThermalsStep(shelf, 10);
    expect(step.pending).toBe(0);
    expect(step.flights.map((one) => one.key).sort()).toEqual(
      [activityKey(flights[1][0]), activityKey(newer[0])].sort(),
    );
    expect(reads).toHaveLength(3);
    expect(list.load()).toHaveLength(2);
  });

  it("keeps a flight that cannot be read as empty, and does not read it again", () => {
    const flights = [flight(1, 2)];
    const { shelf, reads } = shelfOf(flights);
    shelf.read = (key) => (reads.push(key), null);
    expect(myThermalsStep(shelf).flights).toEqual([
      { key: activityKey(flights[0][0]), thermals: [] },
    ]);
    myThermalsStep(shelf);
    expect(reads).toHaveLength(1);
  });

  it("makes thermals within MERGE_M one dot: time-weighted climb, mean height, times, latest date", () => {
    const flights: FlightThermals[] = [
      { key: "a", thermals: [thermal(0, 0, 1, 100, 1, 1900)] },
      { key: "b", thermals: [thermal(120, 0, 3, 300, 7, 2100)] },
    ];
    const dots = dotsNear(flights, ORIGIN);
    expect(dots).toHaveLength(1);
    expect(dots[0].times).toBe(2);
    expect(dots[0].climbMps).toBeCloseTo((1 * 100 + 3 * 300) / 400, 6);
    expect(dots[0].exitAltM).toBeCloseTo(2000, 6);
    expect(dots[0].lastMs).toBe(7 * DAY);
    expect(
      distanceM(dots[0].centre, thermal(60, 0, 0, 0, 0).centre, "faiSphere"),
    ).toBeLessThan(1);
  });

  it("keeps thermals farther than MERGE_M apart as two dots", () => {
    const flights: FlightThermals[] = [
      {
        key: "a",
        thermals: [thermal(0, 0, 1, 100, 1), thermal(MERGE_M + 50, 0, 2, 100, 1)],
      },
    ];
    const dots = dotsNear(flights, ORIGIN);
    expect(dots).toHaveLength(2);
    expect(dots.map((dot) => dot.times)).toEqual([1, 1]);
  });

  it("gives the same dots whatever the order of the flights", () => {
    const flights: FlightThermals[] = [
      { key: "a", thermals: [thermal(0, 0, 1, 100, 3), thermal(400, 0, 2, 50, 3)] },
      { key: "b", thermals: [thermal(100, 0, 2, 100, 1), thermal(300, 0, 1.5, 80, 1)] },
      { key: "c", thermals: [thermal(200, 10, 4, 60, 2)] },
    ];
    expect(dotsNear([...flights].reverse(), ORIGIN)).toEqual(dotsNear(flights, ORIGIN));
  });

  it("shows only the dots within NEAR_M, the nearest first, at most MAX_DOTS", () => {
    const flights: FlightThermals[] = [
      {
        key: "a",
        thermals: [
          thermal(5_000, 0, 1, 100, 1),
          thermal(1_000, 0, 1, 100, 1),
          thermal(NEAR_M + 1_000, 0, 1, 100, 1),
        ],
      },
    ];
    const dots = dotsNear(flights, ORIGIN);
    expect(dots).toHaveLength(2);
    expect(distanceM(dots[0].centre, ORIGIN, "faiSphere")).toBeCloseTo(1_000, -1);

    const many: FlightThermals[] = [
      {
        key: "m",
        thermals: Array.from({ length: MAX_DOTS + 20 }, (_, i) =>
          thermal((i % 20) * 400, Math.floor(i / 20) * 400, 1, 60, 1),
        ),
      },
    ];
    expect(dotsNear(many, ORIGIN)).toHaveLength(MAX_DOTS);
    expect(dotsNear(many, ORIGIN, 5)).toHaveLength(5);
  });

  it("has no dots far from every thermal", () => {
    const far: LatLon = destination(ORIGIN, 0, NEAR_M * 3);
    expect(dotsNear([{ key: "a", thermals: [thermal(0, 0, 1, 100, 1)] }], far)).toEqual(
      [],
    );
  });
});
