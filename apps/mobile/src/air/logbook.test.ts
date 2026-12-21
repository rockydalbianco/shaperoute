import type { FlyingSite, Gear, LatLon } from "@shaperoute/shared-types";

import type { Activity } from "../api/activities";
import {
  NO_SUMS,
  byYear,
  flightsOf,
  sumsOf,
  takeoffName,
  takeoffsOf,
  wingsOf,
  yearSums,
} from "./logbook";
import { LOGBOOK_ON } from "./logbookSwitch";

const AVENA: LatLon = [46.0222, 11.7975];
const PANAROTTA: LatLon = [46.0436, 11.3647];

/** About `m` metres north of `from`. */
function north(from: LatLon, m: number): LatLon {
  return [from[0] + m / 111_195, from[1]];
}

let n = 0;
function run(over: Partial<Activity> = {}): Activity {
  n += 1;
  return {
    id: `k${String(n).padStart(15, "0")}`,
    started_at: "2026-07-14T10:00:00Z",
    place: "Feltre",
    shape: null,
    word: null,
    style: null,
    title: null,
    distance_m: 12_000,
    duration_s: 3600,
    score: null,
    fidelity: null,
    activity: "paragliding",
    route_preview: null,
    track_preview: [AVENA, north(AVENA, 2000)],
    ...over,
  };
}

function site(over: Partial<FlyingSite> = {}): FlyingSite {
  return {
    id: 1,
    kind: "takeoff",
    lat: AVENA[0],
    lon: AVENA[1],
    name: "Monte Avena",
    ele_m: 1430,
    orientation: [],
    official: null,
    osm_url: "https://www.openstreetmap.org/node/1",
    away_m: null,
    ...over,
  };
}

function wing(over: Partial<Gear> = {}): Gear {
  return {
    id: "w1",
    kind: "paraglider",
    brand: "Ozone",
    model: "Rush 6",
    retired: false,
    totals: { distance_m: 30_000, duration_s: 7200, activities: 2 },
    created_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

describe("the logbook's switch", () => {
  it("is on since the user's yes (part B)", () => {
    expect(LOGBOOK_ON).toBe(true);
  });
});

describe("flightsOf", () => {
  it("keeps only the paragliding flights, imported too, the oldest first", () => {
    const late = run({ started_at: "2026-08-01T10:00:00Z" });
    const early = run({ started_at: "2025-05-01T10:00:00Z", source: "file" });
    const runs = [
      late,
      run({ activity: "running" }),
      run({ activity: undefined }),
      early,
    ];
    expect(flightsOf(runs).map((one) => one.key)).toEqual([early.id, late.id]);
  });

  it("takes the API's numbers, the first point and the town", () => {
    const one = run({ duration_s: 5400, distance_m: 21_500, place: null });
    expect(flightsOf([one])).toEqual([
      {
        key: one.id,
        startMs: Date.parse(one.started_at),
        durationS: 5400,
        distanceM: 21_500,
        start: AVENA,
        place: null,
      },
    ]);
  });

  it("leaves out a time that is not one and counts nothing broken", () => {
    const flights = flightsOf([
      run({ started_at: "never" }),
      run({ duration_s: Number.NaN, distance_m: -5, track_preview: [] }),
    ]);
    expect(flights).toHaveLength(1);
    expect(flights[0]).toMatchObject({ durationS: 0, distanceM: 0, start: null });
  });
});

describe("the sums", () => {
  const flights = flightsOf([
    run({ started_at: "2025-06-01T10:00:00Z", duration_s: 1800, distance_m: 5000 }),
    run({ started_at: "2026-06-01T10:00:00Z", duration_s: 3600, distance_m: 10_000 }),
    run({ started_at: "2026-07-01T10:00:00Z", duration_s: 600, distance_m: 1000 }),
  ]);

  it("adds up all time", () => {
    expect(sumsOf(flights)).toEqual({ flights: 3, durationS: 6000, distanceM: 16_000 });
    expect(sumsOf([])).toEqual(NO_SUMS);
  });

  it("goes year by year, the latest first, on the given clock", () => {
    const years = byYear(flights, (ms) => new Date(ms).getUTCFullYear());
    expect(years).toEqual([
      { year: 2026, sums: { flights: 2, durationS: 4200, distanceM: 11_000 } },
      { year: 2025, sums: { flights: 1, durationS: 1800, distanceM: 5000 } },
    ]);
    expect(yearSums(years, 2026).flights).toBe(2);
    expect(yearSums(years, 2024)).toEqual(NO_SUMS);
  });

  it("reads the year on the phone's clock by default", () => {
    expect(byYear(flights).map((one) => one.year)).toEqual([2026, 2025]);
  });
});

describe("takeoffsOf", () => {
  it("joins the flights within 500 m of a takeoff's first flight", () => {
    const flights = flightsOf([
      run({ track_preview: [AVENA], started_at: "2026-06-01T10:00:00Z" }),
      run({ track_preview: [north(AVENA, 450)], started_at: "2026-06-02T10:00:00Z" }),
      run({ track_preview: [north(AVENA, 600)], started_at: "2026-06-03T10:00:00Z" }),
    ]);
    const groups = takeoffsOf(flights);
    expect(groups.map((one) => one.sums.flights)).toEqual([2, 1]);
    expect(groups[0]?.at).toEqual(AVENA);
    expect(groups.map((one) => one.keys)).toEqual([
      [flights[0]?.key, flights[1]?.key],
      [flights[2]?.key],
    ]);
  });

  it("puts the most hours first, then the most flights, then the first flown", () => {
    const flights = flightsOf([
      run({ track_preview: [PANAROTTA], duration_s: 600, place: "Levico Terme" }),
      run({ track_preview: [AVENA], duration_s: 3000, place: null }),
      run({ track_preview: [north(AVENA, 100)], duration_s: 600, place: "Feltre" }),
    ]);
    const groups = takeoffsOf(flights);
    expect(groups.map((one) => one.place)).toEqual(["Feltre", "Levico Terme"]);
    expect(groups[0]?.sums.durationS).toBe(3600);
  });

  it("leaves out a flight without a line", () => {
    expect(takeoffsOf(flightsOf([run({ track_preview: [] })]))).toEqual([]);
  });
});

describe("takeoffName", () => {
  const group = { at: AVENA, place: "Feltre" };

  it("names a takeoff after the nearest OpenStreetMap takeoff within 1 km", () => {
    const far = site({ id: 2, name: "Far", lat: north(AVENA, 900)[0] });
    const near = site({ id: 3, name: " Monte Avena ", lat: north(AVENA, 50)[0] });
    expect(takeoffName(group, [far, near])).toBe("Monte Avena");
  });

  it("falls back on the town past 1 km, for a landing or a site without a name", () => {
    const sites = [
      site({ lat: north(AVENA, 1100)[0] }),
      site({ kind: "landing" }),
      site({ name: null }),
      site({ name: "  " }),
    ];
    expect(takeoffName(group, sites)).toBe("Feltre");
    expect(takeoffName({ at: AVENA, place: null }, [])).toBeNull();
  });
});

describe("wingsOf", () => {
  const total = { flights: 5, durationS: 12_000, distanceM: 60_000 };

  it("lists the paragliders with the server's totals, in use first", () => {
    const { wings } = wingsOf(
      [
        wing({ id: "old", name: "Old one", retired: true }),
        wing({ id: "shoes", kind: "shoes" }),
        wing({
          id: "small",
          totals: { distance_m: 0, duration_s: 600, activities: 1 },
        }),
        wing({ id: "big" }),
      ],
      total,
    );
    expect(wings.map((one) => [one.id, one.name, one.retired])).toEqual([
      ["big", "Ozone Rush 6", false],
      ["small", "Ozone Rush 6", false],
      ["old", "Old one", true],
    ]);
    expect(wings[0]?.sums).toEqual({ flights: 2, durationS: 7200, distanceM: 30_000 });
  });

  it("gives «No wing» the flights not linked to one, never below zero", () => {
    expect(wingsOf([wing()], total).noWing).toEqual({
      flights: 3,
      durationS: 4800,
      distanceM: 30_000,
    });
    const tandem = wing({
      totals: { distance_m: 90_000, duration_s: 20_000, activities: 4 },
    });
    expect(wingsOf([tandem], total).noWing).toEqual({
      flights: 1,
      durationS: 0,
      distanceM: 0,
    });
  });

  it("has no «No wing» when every flight has a wing", () => {
    const all = wing({
      totals: { distance_m: 60_000, duration_s: 12_000, activities: 5 },
    });
    expect(wingsOf([all], total).noWing).toBeNull();
    expect(wingsOf([], NO_SUMS)).toEqual({ wings: [], noWing: null });
  });
});
