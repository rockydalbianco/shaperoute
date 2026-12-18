import type { LatLon } from "@shaperoute/shared-types";

import {
  CIVIL_DUSK_ZENITH_DEG,
  eveningAt,
  eveningOf,
  SUNSET_ZENITH_DEG,
  timeLeftText,
} from "./sun";

/**
 * TASK-622 part A: the sun's times against timeanddate.com's tables for
 * 2026 (refraction included, to the minute), read on 2026-12-18. Instants
 * are compared in UTC, so the test does not depend on the machine's zone.
 */

const TRENTO: LatLon = [46.0679, 11.1211];
const LEVICO: LatLon = [46.0128, 11.3016];
const SYDNEY: LatLon = [-33.8688, 151.2093];
const LOS_ANGELES: LatLon = [34.0522, -118.2437];
const TROMSO: LatLon = [69.6492, 18.9553];

/** A UTC instant from a local time and its offset from UTC, in hours. */
function local(
  y: number,
  m: number,
  d: number,
  hh: number,
  mm: number,
  offsetH: number,
): number {
  return Date.UTC(y, m - 1, d, hh - offsetH, mm);
}

/** Within a minute and a half: the tables round to the minute, and the
 * city's point may be a few hundred metres from theirs. */
function expectNear(actual: number | null, expected: number): void {
  expect(actual).not.toBeNull();
  expect(Math.abs((actual as number) - expected)).toBeLessThanOrEqual(90_000);
}

describe("eveningAt", () => {
  const cases: [string, LatLon, number, number, number, number, number, number][] = [
    // name, point, y, m, d, sunset (local), civil dusk (local), offset
    // Levico Terme: timeanddate gives 16:31 or 16:32 for two points of it.
    [
      "Levico Terme in December",
      LEVICO,
      2026,
      12,
      21,
      local(2026, 12, 21, 16, 31, 1),
      local(2026, 12, 21, 17, 6, 1),
      1,
    ],
    [
      "Levico Terme in June",
      LEVICO,
      2026,
      6,
      21,
      local(2026, 6, 21, 21, 9, 2),
      local(2026, 6, 21, 21, 47, 2),
      2,
    ],
    [
      "Trento in December",
      TRENTO,
      2026,
      12,
      21,
      local(2026, 12, 21, 16, 32, 1),
      local(2026, 12, 21, 17, 7, 1),
      1,
    ],
    [
      "Trento in June",
      TRENTO,
      2026,
      6,
      21,
      local(2026, 6, 21, 21, 10, 2),
      local(2026, 6, 21, 21, 48, 2),
      2,
    ],
    [
      "Trento in March",
      TRENTO,
      2026,
      3,
      20,
      local(2026, 3, 20, 18, 27, 1),
      local(2026, 3, 20, 18, 57, 1),
      1,
    ],
    [
      "Sydney in summer",
      SYDNEY,
      2026,
      12,
      21,
      local(2026, 12, 21, 20, 5, 11),
      local(2026, 12, 21, 20, 34, 11),
      11,
    ],
    [
      "Los Angeles, past UTC midnight",
      LOS_ANGELES,
      2026,
      12,
      21,
      local(2026, 12, 21, 16, 47, -8),
      local(2026, 12, 21, 17, 15, -8),
      -8,
    ],
  ];

  it.each(cases)("%s", (_name, point, y, m, d, sunset, dusk) => {
    expectNear(eveningAt(point, y, m, d, SUNSET_ZENITH_DEG), sunset);
    expectNear(eveningAt(point, y, m, d, CIVIL_DUSK_ZENITH_DEG), dusk);
  });

  it("finds no sunset in the midnight sun", () => {
    expect(eveningAt(TROMSO, 2026, 6, 21, SUNSET_ZENITH_DEG)).toBeNull();
    expect(eveningAt(TROMSO, 2026, 6, 21, CIVIL_DUSK_ZENITH_DEG)).toBeNull();
  });

  it("finds no sunset in the polar night", () => {
    expect(eveningAt(TROMSO, 2026, 12, 21, SUNSET_ZENITH_DEG)).toBeNull();
  });

  it("keeps the dusk after the sunset", () => {
    const sunset = eveningAt(TRENTO, 2026, 12, 21, SUNSET_ZENITH_DEG) as number;
    const dusk = eveningAt(TRENTO, 2026, 12, 21, CIVIL_DUSK_ZENITH_DEG) as number;
    expect(dusk - sunset).toBeGreaterThan(30 * 60_000);
    expect(dusk - sunset).toBeLessThan(40 * 60_000);
  });
});

describe("eveningOf", () => {
  it("takes the day of the sun's time at the point, not the phone's zone", () => {
    // 16:00 in Levico; a phone set to Sydney is already on the 22nd.
    const levico = eveningOf(LEVICO, local(2026, 12, 21, 16, 0, 1));
    expectNear(levico.sunsetMs, local(2026, 12, 21, 16, 31, 1));
    // 16:30 in Los Angeles is 00:30 UTC on the 22nd: still the 21st there.
    const la = eveningOf(LOS_ANGELES, local(2026, 12, 21, 16, 30, -8));
    expectNear(la.sunsetMs, local(2026, 12, 21, 16, 47, -8));
    expectNear(la.civilDuskMs, local(2026, 12, 21, 17, 15, -8));
  });

  it("takes the day of noon at the point", () => {
    const now = Date.UTC(2026, 11, 21, 12, 0);
    const evening = eveningOf(TRENTO, now);
    expectNear(evening.sunsetMs, local(2026, 12, 21, 16, 32, 1));
    expectNear(evening.civilDuskMs, local(2026, 12, 21, 17, 7, 1));
  });

  it("gives nulls where the sun does not set", () => {
    expect(eveningOf(TROMSO, Date.UTC(2026, 5, 21, 12, 0))).toEqual({
      sunsetMs: null,
      civilDuskMs: null,
    });
  });
});

describe("timeLeftText", () => {
  const sunset = Date.UTC(2026, 11, 21, 15, 32);
  const before = (minutes: number, seconds = 0): number =>
    sunset - minutes * 60_000 - seconds * 1000;

  it("writes hours and minutes, rounded down", () => {
    expect(timeLeftText(before(35), sunset)).toBe("0:35");
    expect(timeLeftText(before(65), sunset)).toBe("1:05");
    expect(timeLeftText(before(0, 59), sunset)).toBe("0:00");
    expect(timeLeftText(before(35, 30), sunset)).toBe("0:35");
    expect(timeLeftText(before(600), sunset)).toBe("10:00");
  });

  it("writes a dash once the sun has set, or without a sunset", () => {
    expect(timeLeftText(sunset, sunset)).toBe("–");
    expect(timeLeftText(sunset + 60_000, sunset)).toBe("–");
    expect(timeLeftText(sunset, null)).toBe("–");
  });
});
