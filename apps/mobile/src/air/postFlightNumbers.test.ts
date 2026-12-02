import {
  isPostFlightNumbers,
  POST_VARIO_MAX,
  POST_VARIO_MAX_MPS,
} from "@shaperoute/shared-types";

import type { FlightFix } from "./flightArchive";
import {
  flightRows,
  postFlightNumbersOf,
  varioAlong,
  xcNote,
} from "./postFlightNumbers";

const T0 = 1_790_000_000_000;

/** A straight flight east, one fix a second, its height from `altOf`. */
function flight(seconds: number, altOf: (s: number) => number | null): FlightFix[] {
  return Array.from({ length: seconds + 1 }, (_, s) => ({
    timeMs: T0 + s * 1000,
    point: [46, 11 + s * 0.0002] as [number, number],
    altM: altOf(s),
  }));
}

test("a steady climb is the same value all along, to a decimal", () => {
  const values = varioAlong(flight(300, (s) => 1000 + 1.5 * s));
  expect(values).not.toBeNull();
  expect(values).toHaveLength(POST_VARIO_MAX);
  expect(new Set(values)).toEqual(new Set([1.5]));
});

test("climb then sink: the first half climbs, the second sinks", () => {
  const values = varioAlong(
    flight(400, (s) => (s <= 200 ? 1000 + 2 * s : 1400 - (s - 200))),
  );
  expect(values).not.toBeNull();
  const v = values as number[];
  expect(v[10]).toBe(2);
  expect(v[v.length - 10]).toBe(-1);
});

test("never past the limit the server keeps, never more values than fixes", () => {
  const steep = varioAlong(flight(60, (s) => 1000 + 40 * s)) as number[];
  expect(steep).toHaveLength(61);
  expect(Math.max(...steep)).toBe(POST_VARIO_MAX_MPS);
});

test("no heights, no vario; too few fixes, no numbers", () => {
  expect(varioAlong(flight(100, () => null))).toBeNull();
  expect(postFlightNumbersOf(flight(0, () => 1000))).toBeNull();
});

test("the post's numbers are ones the API keeps and a viewer reads", () => {
  const numbers = postFlightNumbersOf(
    flight(600, (s) => 1000 + Math.sin(s / 60) * 200),
  );
  expect(numbers).not.toBeNull();
  expect(isPostFlightNumbers(numbers)).toBe(true);
  expect(numbers?.max_alt_m).toBe(1200);
  expect(numbers?.xc?.kind).toBe("free");
  expect(numbers?.xc?.closed).toBe(false);
});

test("the boxes under the card and the XC note, in the viewer's units", () => {
  const numbers = {
    xc: { points: 84.3, kind: "flat" as const, closed: true },
    max_alt_m: 2741,
    best_climb_mps: 3.4,
    vario: null,
  };
  const metric = { altitude: "m", vario: "mps", speed: "kmh" } as const;
  expect(flightRows(numbers, metric)).toEqual([
    { label: "XC score", value: "84.30 pt" },
    { label: "Max altitude", value: "2741 m" },
    { label: "Best climb", value: "+3.4 m/s" },
  ]);
  expect(xcNote(numbers.xc)).toBe(
    "Flat triangle · closed · Calculated on your phone · not an official score",
  );
  expect(
    flightRows({ ...numbers, xc: null, max_alt_m: null, best_climb_mps: null }, metric),
  ).toEqual([]);
});
