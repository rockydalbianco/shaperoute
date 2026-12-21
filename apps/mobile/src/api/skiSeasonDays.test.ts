import skiSeasonDays from "@shaperoute/shared-types/fixtures/ski-season-days.json";
import skiSeason from "@shaperoute/shared-types/fixtures/ski-season.json";
import type { SkiSeason, SkiSeasonDay } from "@shaperoute/shared-types";

import { answers } from "../account/testing";
import {
  daysByResort,
  fetchSkiSeasonDays,
  isPublished,
  isSkiSeasonDay,
  localDay,
  seasonResortsOf,
  skiSeasonDaysOf,
} from "./skiSeasonDays";

// Every day of skiing of the season (TASK-549 part D, ADR-0433): the same
// JSON as the API's test_ski_season_days.py.

const API = "http://api";
const replies = (...list: Parameters<typeof answers>): jest.Mock => answers(...list);
const DAYS = skiSeasonDays.days as SkiSeasonDay[];
const [paganella, kronplatz, noResort] = DAYS as [
  SkiSeasonDay,
  SkiSeasonDay,
  SkiSeasonDay,
];

test("the example is the body, every day of it", () => {
  for (const day of DAYS) {
    expect(isSkiSeasonDay(day)).toBe(true);
  }
  expect(skiSeasonDaysOf(skiSeasonDays)).toEqual(skiSeasonDays);
});

test("a day the phone cannot read is left out, not the list", () => {
  const odd = { ...paganella, key: 7 };
  const noPhoto = {
    ...paganella,
    post: { ...paganella.post, photos: [{ n: 1 }] },
  };
  expect(
    skiSeasonDaysOf({ ...skiSeasonDays, days: [odd, kronplatz, noPhoto] }),
  ).toEqual({ from: "2026-11-01", to: "2027-04-30", days: [kronplatz] });
  expect(skiSeasonDaysOf({ from: "2026-11-01", days: [] })).toBeNull();
  expect(skiSeasonDaysOf(null)).toBeNull();
});

test("the days are asked between two days, with the token", async () => {
  const fetchFn = replies({ status: 200, body: skiSeasonDays });
  const outcome = await fetchSkiSeasonDays(API, "tok", "2026-07-01", "2027-06-30", {
    fetchFn,
  });
  expect(outcome).toEqual({ kind: "ok", value: skiSeasonDays });
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(`${API}/me/ski-days?from=2026-07-01&to=2027-06-30`);
  expect(init.method).toBe("GET");
  expect(new Headers(init.headers).get("Authorization")).toBe("Bearer tok");
});

test("a body that is not the days is not an answer", async () => {
  const fetchFn = replies({ status: 200, body: { days: "none" } });
  const outcome = await fetchSkiSeasonDays(API, "tok", "2026-07-01", "2027-06-30", {
    fetchFn,
  });
  expect(outcome.kind).not.toBe("ok");
});

test("the resorts of the season: those the phone reads, none from an older API", () => {
  expect(seasonResortsOf(skiSeason)).toEqual(skiSeason.resorts);
  const { resorts: _gone, ...older } = skiSeason;
  expect(seasonResortsOf(older as SkiSeason)).toEqual([]);
  expect(seasonResortsOf(null)).toEqual([]);
  const odd = { ...skiSeason, resorts: [{ id: "x" }, skiSeason.resorts[0]] };
  expect(seasonResortsOf(odd as unknown as SkiSeason)).toEqual([skiSeason.resorts[0]]);
});

test("published: a post others see", () => {
  expect(isPublished(paganella)).toBe(true);
  expect(isPublished(kronplatz)).toBe(false);
  expect(isPublished(noResort)).toBe(false);
});

test("the day on the phone's clock", () => {
  const at = new Date(2026, 10, 28, 9, 30).toISOString();
  expect(localDay(at)).toBe("2026-11-28");
});

test("by resort: the most days first, the days without a resort last", () => {
  const second = { ...kronplatz, key: "k2" };
  const groups = daysByResort([paganella, noResort, kronplatz, second]);
  expect(groups.map((group) => group.id)).toEqual(["9c41e2d7", "6a0f3b1c", null]);
  expect(groups[0]).toMatchObject({
    name: "Kronplatz - Plan de Corones",
    verticalM: 8200,
  });
  expect(groups[0]?.days).toEqual([kronplatz, second]);
  expect(groups[2]).toMatchObject({ name: null, days: [noResort] });
});

test("by resort: as many days, the most metres down first, then the name", () => {
  const a = { ...paganella, resort: { id: "a", name: "Zeta" }, vertical_m: 100 };
  const b = { ...paganella, resort: { id: "b", name: "Alfa" }, vertical_m: 100 };
  const c = { ...paganella, resort: { id: "c", name: "Mezzo" }, vertical_m: 900 };
  expect(daysByResort([a, b, c]).map((group) => group.id)).toEqual(["c", "b", "a"]);
});
