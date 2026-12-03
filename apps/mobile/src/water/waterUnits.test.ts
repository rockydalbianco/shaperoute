/**
 * Knots and nautical miles (TASK-533): the numbers a sailor reads, and
 * which of the four water sports writes what.
 */
import { RECORD_ACTIVITIES, RUN_ACTIVITIES } from "@shaperoute/shared-types";

import {
  countsWaves,
  inKnots,
  inNauticalMiles,
  isWaterSport,
  WATER_SPORTS,
} from "./waterSport";
import {
  knots,
  knotsLabel,
  knotsNumber,
  knotsOfPace,
  METRES_PER_NM,
  nauticalMiles,
  nauticalMilesLabel,
  nauticalMilesNumber,
} from "./waterUnits";

test("a knot is a nautical mile an hour, 1852 metres", () => {
  expect(METRES_PER_NM).toBe(1852);
  expect(knots(1852 / 3600)).toBeCloseTo(1, 10);
  expect(knots(10)).toBeCloseTo(19.438, 3);
  expect(nauticalMiles(1852)).toBe(1);
  expect(nauticalMiles(13_520)).toBeCloseTo(7.3, 3);
});

test("a speed is written with one decimal and «kn», never below zero", () => {
  expect(knotsNumber(3.5)).toBe("6.8");
  expect(knotsLabel(3.5)).toBe("6.8 kn");
  expect(knotsNumber(0)).toBe("0.0");
  expect(knotsNumber(-2)).toBe("0.0");
});

test("a pace in seconds a kilometre gives its knots", () => {
  // 5 m/s: 200 seconds for a kilometre.
  expect(knotsOfPace(200)).toBeCloseTo(knots(5), 10);
  expect(knotsOfPace(0)).toBe(0);
});

test("a distance is written with two decimals and «NM»", () => {
  expect(nauticalMilesNumber(13_520)).toBe("7.30");
  expect(nauticalMilesLabel(13_520)).toBe("7.30 NM");
  expect(nauticalMilesNumber(0)).toBe("0.00");
  expect(nauticalMilesNumber(-5)).toBe("0.00");
});

test("the four water sports are the contract's, recorded without a shape", () => {
  expect([...WATER_SPORTS]).toEqual([
    "sailing",
    "windsurfing",
    "kitesurfing",
    "surfing",
  ]);
  for (const sport of WATER_SPORTS) {
    expect(RECORD_ACTIVITIES).toContain(sport);
    expect(isWaterSport(sport)).toBe(true);
  }
  const others = RUN_ACTIVITIES.filter((activity) => !isWaterSport(activity));
  expect(others).toContain("paddling");
  expect(others).toContain("swimming");
  expect(isWaterSport(undefined)).toBe(false);
});

test("knots for the three moved by the wind, nautical miles for the boat only", () => {
  expect(WATER_SPORTS.filter(inKnots)).toEqual([
    "sailing",
    "windsurfing",
    "kitesurfing",
  ]);
  expect(WATER_SPORTS.filter(inNauticalMiles)).toEqual(["sailing"]);
  expect(WATER_SPORTS.filter(countsWaves)).toEqual(["surfing"]);
  // The paddle and the swim keep their own numbers.
  for (const other of ["paddling", "swimming", "running", undefined]) {
    expect(inKnots(other)).toBe(false);
    expect(inNauticalMiles(other)).toBe(false);
    expect(countsWaves(other)).toBe(false);
  }
});
