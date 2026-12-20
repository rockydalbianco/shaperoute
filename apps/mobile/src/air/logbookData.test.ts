import type { FlyingSite, LatLon } from "@shaperoute/shared-types";

import type { Activity } from "../api/activities";
import { takeoffsOf } from "./logbook";
import {
  BOXES_AT_ONCE,
  type LogbookShelf,
  type LogbookStore,
  MAX_BOXES_ASKED,
  boxKeyOf,
  boxOf,
  forgetLogbook,
  isLogbookStore,
  keptTakeoffName,
  readLogbook,
  readTakeoffSites,
} from "./logbookData";

const API = "https://api.test";
const AVENA: LatLon = [46.0222, 11.7975];
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1, 10);

function activity(i: number, sport: Activity["activity"] = "paragliding"): Activity {
  return {
    id: `k${String(i).padStart(15, "0")}`,
    started_at: new Date(T0 + i * DAY).toISOString(),
    place: "Feltre",
    shape: null,
    word: null,
    style: null,
    title: null,
    distance_m: 1000,
    duration_s: 600,
    score: null,
    fidelity: null,
    activity: sport,
    route_preview: null,
    track_preview: [AVENA],
  };
}

function answer(body: unknown, status = 200): Response {
  return {
    ok: status < 400,
    status,
    json: async () => body,
    headers: new Headers(),
  } as unknown as Response;
}

/** The API's list, the latest first, a page of `limit`; `cursor` is the
 * index of the page's first activity. Counts the pages asked. */
function fakeApi(runs: Activity[]) {
  const state = { runs, pages: 0, down: false, siteAsks: [] as string[] };
  const fetchFn = jest.fn(async (url: string) => {
    if (state.down) {
      throw new Error("offline");
    }
    const asked = new URL(url);
    if (asked.pathname === "/flying-sites") {
      state.siteAsks.push(asked.search);
      return answer({ sites: [], more: false, attribution: "OSM" });
    }
    state.pages += 1;
    const latest = [...state.runs].sort(
      (a, b) => Date.parse(b.started_at) - Date.parse(a.started_at),
    );
    const from = Number(asked.searchParams.get("cursor") ?? "0");
    const limit = Number(asked.searchParams.get("limit") ?? "20");
    const to = from + limit;
    return answer({
      activities: latest.slice(from, to),
      next: to < latest.length ? String(to) : null,
      total: latest.length,
    });
  });
  return { state, fetchFn: fetchFn as unknown as typeof fetch };
}

function memoryShelf(): LogbookShelf {
  let kept: LogbookStore | null = null;
  return {
    load: () => kept,
    save: (next) => {
      kept = next;
      return true;
    },
  };
}

function many(count: number, sportOf: (i: number) => Activity["activity"]): Activity[] {
  return Array.from({ length: count }, (_, i) => activity(i, sportOf(i)));
}

beforeEach(() => {
  forgetLogbook();
});

const ask = (fetchFn: typeof fetch, knownTotal: number | null = null) => ({
  baseUrl: API,
  token: "t",
  owner: "pilot",
  knownTotal,
  fetchFn,
});

describe("readLogbook", () => {
  it("reads every page and keeps the paragliding flights", async () => {
    const api = fakeApi(many(120, (i) => (i % 3 === 0 ? "running" : "paragliding")));
    const shelf = memoryShelf();
    const outcome = await readLogbook(ask(api.fetchFn), shelf);
    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;
    expect(api.state.pages).toBe(3);
    expect(outcome.store).toMatchObject({
      owner: "pilot",
      total: 120,
      read: 120,
      partial: false,
    });
    expect(outcome.store.flights).toHaveLength(80);
    expect(outcome.store.newestMs).toBe(T0 + 119 * DAY);
    expect(shelf.load()).toEqual(outcome.store);
  });

  it("asks nothing when the account's activities did not change", async () => {
    const api = fakeApi(many(10, () => "paragliding"));
    const shelf = memoryShelf();
    await readLogbook(ask(api.fetchFn, 10), shelf);
    const pages = api.state.pages;
    const again = await readLogbook(ask(api.fetchFn, 10), shelf);
    expect(api.state.pages).toBe(pages);
    expect(again.kind === "ok" && again.store.flights).toHaveLength(10);
    forgetLogbook();
    await readLogbook(ask(api.fetchFn, 10), shelf);
    expect(api.state.pages).toBe(pages);
  });

  it("reads only the new pages after a new flight", async () => {
    const runs = many(120, () => "paragliding");
    const api = fakeApi(runs);
    const shelf = memoryShelf();
    await readLogbook(ask(api.fetchFn), shelf);
    api.state.runs = [...runs, activity(200)];
    api.state.pages = 0;
    const outcome = await readLogbook(ask(api.fetchFn, 121), shelf);
    expect(api.state.pages).toBe(1);
    expect(outcome.kind === "ok" && outcome.store).toMatchObject({
      total: 121,
      read: 121,
    });
    expect(outcome.kind === "ok" && outcome.store.flights.at(-1)?.key).toBe(
      activity(200).id,
    );
  });

  it("reads all again when a flight was deleted or one came with an old date", async () => {
    const runs = many(60, () => "paragliding");
    const api = fakeApi(runs);
    const shelf = memoryShelf();
    await readLogbook(ask(api.fetchFn), shelf);
    api.state.runs = runs.slice(1);
    api.state.pages = 0;
    const outcome = await readLogbook(ask(api.fetchFn, 59), shelf);
    expect(api.state.pages).toBe(2);
    expect(outcome.kind === "ok" && outcome.store.flights).toHaveLength(59);
  });

  it("says partial past the most pages", async () => {
    const api = fakeApi(many(130, () => "paragliding"));
    const shelf = memoryShelf();
    const outcome = await readLogbook({ ...ask(api.fetchFn), maxPages: 2 }, shelf);
    expect(outcome.kind === "ok" && outcome.store).toMatchObject({
      total: 130,
      read: 100,
      partial: true,
    });
  });

  it("gives what was kept when the API cannot be read, else fails", async () => {
    const api = fakeApi(many(5, () => "paragliding"));
    const shelf = memoryShelf();
    api.state.down = true;
    expect((await readLogbook(ask(api.fetchFn), shelf)).kind).toBe("failed");
    api.state.down = false;
    await readLogbook(ask(api.fetchFn), shelf);
    api.state.down = true;
    const outcome = await readLogbook(ask(api.fetchFn, 6), shelf);
    expect(outcome.kind === "ok" && outcome.store.flights).toHaveLength(5);
  });

  it("never shows another account's flights", async () => {
    const api = fakeApi(many(5, () => "paragliding"));
    const shelf = memoryShelf();
    await readLogbook(ask(api.fetchFn, 5), shelf);
    api.state.runs = many(2, () => "paragliding");
    const other = await readLogbook(
      { ...ask(api.fetchFn, 5), owner: "someone else" },
      shelf,
    );
    expect(other.kind === "ok" && other.store).toMatchObject({
      owner: "someone else",
      total: 2,
    });
  });
});

describe("the kept file", () => {
  it("reads back what it wrote and refuses what is broken", () => {
    const store: LogbookStore = {
      owner: "pilot",
      total: 1,
      newestMs: T0,
      read: 1,
      partial: false,
      flights: [
        {
          key: "a",
          startMs: T0,
          durationS: 1,
          distanceM: 1,
          start: AVENA,
          place: null,
        },
      ],
      sites: { "4602,1180": [{ lat: 46.02, lon: 11.8, name: "Monte Avena" }] },
    };
    expect(isLogbookStore(JSON.parse(JSON.stringify(store)))).toBe(true);
    expect(isLogbookStore({ ...store, flights: [{ key: 1 }] })).toBe(false);
    expect(isLogbookStore({ ...store, sites: [] })).toBe(false);
    expect(isLogbookStore(null)).toBe(false);
  });
});

describe("the takeoffs' names", () => {
  function site(over: Partial<FlyingSite>): FlyingSite {
    return {
      id: 1,
      kind: "takeoff",
      lat: AVENA[0],
      lon: AVENA[1],
      name: "Monte Avena",
      ele_m: null,
      orientation: [],
      official: null,
      osm_url: "https://www.openstreetmap.org/node/1",
      away_m: null,
      ...over,
    };
  }

  const store = (): LogbookStore => ({
    owner: "pilot",
    total: 0,
    newestMs: null,
    read: 0,
    partial: false,
    flights: [],
    sites: {},
  });

  it("rounds the box to 2 decimals around the takeoff", () => {
    expect(boxKeyOf(AVENA)).toBe("4602,1180");
    expect(boxOf(AVENA)).toEqual({ south: 46, west: 11.78, north: 46.04, east: 11.82 });
  });

  it("asks each box once, keeps the named takeoffs, and names from them", async () => {
    const sites = [
      site({}),
      site({ id: 2, kind: "landing", name: "Landing" }),
      site({ id: 3, name: null }),
    ];
    const fetchFn = jest.fn(async () =>
      answer({ sites, more: false, attribution: "OSM" }),
    ) as unknown as typeof fetch;
    const shelf = memoryShelf();
    const groups = [{ at: AVENA }, { at: [AVENA[0] + 0.001, AVENA[1]] as LatLon }];
    const named = await readTakeoffSites(store(), groups, API, { fetchFn, shelf });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(String((fetchFn as unknown as jest.Mock).mock.calls[0][0])).toContain(
      "south=46.0000&west=11.7800&north=46.0400&east=11.8200&kind=takeoff",
    );
    expect(named.sites["4602,1180"]).toEqual([
      { lat: AVENA[0], lon: AVENA[1], name: "Monte Avena" },
    ]);
    expect(shelf.load()).toEqual(named);
    expect(keptTakeoffName(named, { at: AVENA, place: "Feltre" })).toBe("Monte Avena");
    expect(keptTakeoffName(named, { at: [45, 11], place: "Feltre" })).toBe("Feltre");
    await readTakeoffSites(named, groups, API, { fetchFn, shelf });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("asks at most MAX_BOXES_ASKED boxes, BOXES_AT_ONCE at a time, and again those that failed", async () => {
    let open = 0;
    let most = 0;
    const fetchFn = jest.fn(async (url: string) => {
      open += 1;
      most = Math.max(most, open);
      await Promise.resolve();
      open -= 1;
      return url.includes("south=10.")
        ? answer({ error: { message: "no" } }, 503)
        : answer({ sites: [], more: false, attribution: "OSM" });
    }) as unknown as typeof fetch;
    const groups = Array.from({ length: 40 }, (_, i) => ({
      at: [10 + i * 0.1, 11] as LatLon,
    }));
    const after = await readTakeoffSites(store(), groups, API, {
      fetchFn,
      shelf: memoryShelf(),
    });
    expect(fetchFn).toHaveBeenCalledTimes(MAX_BOXES_ASKED);
    expect(most).toBeLessThanOrEqual(BOXES_AT_ONCE);
    expect(Object.keys(after.sites)).toHaveLength(MAX_BOXES_ASKED - 10);
  });

  it("works on the logbook's own takeoffs", () => {
    const flights = [
      {
        key: "a",
        startMs: T0,
        durationS: 60,
        distanceM: 1,
        start: AVENA,
        place: "Feltre",
      },
    ];
    expect(takeoffsOf(flights).map((group) => boxKeyOf(group.at))).toEqual([
      "4602,1180",
    ]);
  });
});
