import type { SurfaceWinds } from "../api/surfaceWinds";
import type { KeptList } from "../storage/keptList";
import {
  FRESH_MS,
  hoursFrom,
  type KeptSurfaceWinds,
  PLACES_KEPT,
  refreshSurfaceWinds,
  resetSurfaceWinds,
  stillGood,
  surfaceWindsAt,
  windKnots,
} from "./surfaceWind";

function memory(): KeptList<KeptSurfaceWinds> & { items: KeptSurfaceWinds[] } {
  const list = {
    items: [] as KeptSurfaceWinds[],
    load: () => list.items,
    save: (items: KeptSurfaceWinds[]) => {
      list.items = items;
      return true;
    },
  };
  return list as unknown as KeptList<KeptSurfaceWinds> & { items: KeptSurfaceWinds[] };
}

const hour = (h: number) => new Date(Date.UTC(2026, 11, 5, h)).toISOString();
// Made-up winds from 05:00 to 16:00.
const WINDS: SurfaceWinds = {
  source: "icon-d2",
  run: hour(6),
  attribution: "DWD ICON-D2, CC BY 4.0",
  lat: 45.87,
  lon: 10.87,
  hours: Array.from({ length: 12 }, (_, i) => ({
    time: hour(5 + i),
    speed_ms: 4 + i,
    from_deg: 200,
    gust_ms: i === 0 ? null : 7 + i,
  })),
};
const TORBOLE: [number, number] = [45.87, 10.87];
const CAGLIARI: [number, number] = [39.2, 9.17];
const NOW = Date.UTC(2026, 11, 5, 7, 10);
const ok = (value: SurfaceWinds = WINDS) =>
  jest.fn(() => Promise.resolve({ kind: "ok" as const, value }));

beforeEach(() => resetSurfaceWinds());

it("asks once for a place, keeps it, and asks again elsewhere or when old", async () => {
  const list = memory();
  const ask = ok();
  expect(await refreshSurfaceWinds(TORBOLE, NOW, ask, list)).toBe("fetched");
  expect(surfaceWindsAt(TORBOLE, list)?.winds.source).toBe("icon-d2");
  expect(await refreshSurfaceWinds([45.89, 10.88], NOW + 60_000, ask, list)).toBe(
    "kept",
  );
  expect(ask).toHaveBeenCalledTimes(1);
  expect(stillGood(surfaceWindsAt(TORBOLE, list), TORBOLE, NOW + FRESH_MS)).toBe(false);
  expect(surfaceWindsAt([46.5, 11], list)).toBeNull();
  expect(surfaceWindsAt(null, list)).toBeNull();
});

it("keeps a few places at once, the last asked first", async () => {
  const list = memory();
  await refreshSurfaceWinds(TORBOLE, NOW, ok(), list);
  await refreshSurfaceWinds(CAGLIARI, NOW, ok({ ...WINDS, source: "ecmwf" }), list);
  expect(surfaceWindsAt(TORBOLE, list)?.winds.source).toBe("icon-d2");
  expect(surfaceWindsAt(CAGLIARI, list)?.winds.source).toBe("ecmwf");
  expect(list.items.map((one) => one.place)).toEqual([CAGLIARI, TORBOLE]);
  for (let i = 0; i < PLACES_KEPT; i += 1) {
    await refreshSurfaceWinds([50 + i, 0], NOW, ok(), list);
  }
  expect(list.items).toHaveLength(PLACES_KEPT);
  expect(surfaceWindsAt(TORBOLE, list)).toBeNull();
});

it("keeps what it had without an answer, and never throws", async () => {
  const list = memory();
  await refreshSurfaceWinds(TORBOLE, NOW, ok(), list);
  const later = NOW + FRESH_MS;
  expect(
    await refreshSurfaceWinds(
      TORBOLE,
      later,
      () => Promise.resolve({ kind: "unreachable", url: "http://api" }),
      list,
    ),
  ).toBe("failed");
  expect(
    await refreshSurfaceWinds(
      TORBOLE,
      later,
      () => Promise.reject(new Error("offline")),
      list,
    ),
  ).toBe("failed");
  expect(await refreshSurfaceWinds(TORBOLE, later, () => null, list)).toBe("failed");
  expect(surfaceWindsAt(TORBOLE, list)?.fetchedAtMs).toBe(NOW);
});

it("shows the hours from the one now on", () => {
  const hours = hoursFrom(WINDS, NOW, 3);
  expect(hours.map((one) => one.time)).toEqual([hour(7), hour(8), hour(9)]);
  expect(hoursFrom(WINDS, Date.UTC(2026, 11, 6), 3)).toEqual([]);
});

it("in whole knots", () => {
  expect(windKnots(5)).toBe("10");
  expect(windKnots(0)).toBe("0");
  expect(windKnots(-1)).toBe("0");
});
