import type { FlyingSite, LatLon } from "@shaperoute/shared-types";

import type { AccountOutcome } from "../api/accounts";
import {
  type ActivitiesPage,
  type Activity,
  MAX_ACTIVITIES_PAGE,
  fetchActivities,
} from "../api/activities";
import { type Box, flyingSitesIn } from "../api/flyingSites";
import { ownedKept } from "../storage/ownedKept";
import {
  type LogbookFlight,
  type TakeoffGroup,
  flightsOf,
  takeoffName,
} from "./logbook";

/**
 * Where the logbook's flights come from (TASK-617, ADR-0388 precisazione
 * TASK-617, the Coordinatore's conditions of 2026-12-17): every page of
 * GET /me/activities, the paragliding flights kept. Read once and kept, in
 * memory and in the account's own `logbook.json` (`ownedKept`, ADR-0446:
 * numbers and the first point only, never sent anywhere; let go with the
 * account's data, account/phoneOwners.ts), and read again only when the
 * account's activities
 * changed: a flight saved, imported or deleted. Then, when it can, only the
 * new pages. Past MAX_PAGES the logbook says it is partial.
 *
 * The names of the takeoffs come from GET /flying-sites (TASK-493), the
 * same read the takeoffs' map makes, in a box rounded to 2 decimals: kept
 * by box, asked once. Nothing new goes to the server.
 */

/** The most pages read: 5000 activities. Past them the sums are partial. */
export const MAX_PAGES = 100;
/** The file of the copy, in the documents. */
export const LOGBOOK_FILE = "logbook.json";

/** An OpenStreetMap takeoff with a name, as kept. */
export type NamedSite = { lat: number; lon: number; name: string };

/** What is kept: the flights and what is needed to read again only what is
 * new. One of them in the file. */
export type LogbookStore = {
  /** Whose activities: another account reads them all again. */
  owner: string;
  /** How many activities of every sport the account had. */
  total: number;
  /** The latest start among them; null without any. */
  newestMs: number | null;
  /** The activities read; fewer than `total` when partial. */
  read: number;
  partial: boolean;
  flights: LogbookFlight[];
  /** The named takeoffs of a box, by the box's key. */
  sites: Record<string, NamedSite[]>;
};

export type LogbookAsk = {
  baseUrl: string;
  token: string;
  owner: string;
  /** The account's activities as the app counts them now (the activities'
   * door): equal to the kept `total`, nothing is asked. Null: unknown. */
  knownTotal: number | null;
  fetchFn?: typeof fetch;
  maxPages?: number;
};

export type LogbookOutcome =
  | { kind: "ok"; store: LogbookStore }
  /** The API could not be read and nothing was kept for this account. */
  | { kind: "failed"; outcome: Exclude<AccountOutcome<unknown>, { kind: "ok" }> };

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isLatLon(value: unknown): value is LatLon {
  return Array.isArray(value) && value.length === 2 && value.every(isNumber);
}

function isFlight(value: unknown): value is LogbookFlight {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return (
    typeof one.key === "string" &&
    isNumber(one.startMs) &&
    isNumber(one.durationS) &&
    isNumber(one.distanceM) &&
    (one.start === null || isLatLon(one.start)) &&
    (one.place === null || typeof one.place === "string")
  );
}

function isSite(value: unknown): value is NamedSite {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return isNumber(one.lat) && isNumber(one.lon) && typeof one.name === "string";
}

export function isLogbookStore(value: unknown): value is LogbookStore {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  const sites = one.sites;
  return (
    typeof one.owner === "string" &&
    isNumber(one.total) &&
    (one.newestMs === null || isNumber(one.newestMs)) &&
    isNumber(one.read) &&
    typeof one.partial === "boolean" &&
    Array.isArray(one.flights) &&
    one.flights.every(isFlight) &&
    typeof sites === "object" &&
    sites !== null &&
    !Array.isArray(sites) &&
    Object.values(sites).every((list) => Array.isArray(list) && list.every(isSite))
  );
}

/** The phone's file, or a test's. */
export type LogbookShelf = {
  /** What is kept; null with nothing, or nothing that reads as a logbook. */
  load(): LogbookStore | null;
  save(store: LogbookStore): boolean;
};

const owned = ownedKept(LOGBOOK_FILE);

/** The file of the account signed in. */
export const phoneLogbookShelf: LogbookShelf = {
  load: () => {
    const value = owned.load();
    return isLogbookStore(value) ? value : null;
  },
  save: (store) => owned.save(store),
};

let memory: LogbookStore | null = null;

/** Signed out, or in the tests: nothing kept in memory. The file stays for
 * the same account; another account never reads it. */
export function forgetLogbook(): void {
  memory = null;
}

function keptFor(owner: string, shelf: LogbookShelf): LogbookStore | null {
  const kept = memory ?? shelf.load();
  return kept !== null && kept.owner === owner ? kept : null;
}

function keep(store: LogbookStore, shelf: LogbookShelf): LogbookStore {
  memory = store;
  shelf.save(store);
  return store;
}

function startOf(run: Activity): number {
  const ms = Date.parse(run.started_at);
  return Number.isFinite(ms) ? ms : Number.NEGATIVE_INFINITY;
}

function newestOf(runs: readonly Activity[], before: number | null): number | null {
  const starts = runs.map(startOf).filter(Number.isFinite);
  const all = before === null ? starts : [...starts, before];
  return all.length === 0 ? null : Math.max(...all);
}

type Page = (cursor: string | null) => Promise<AccountOutcome<ActivitiesPage>>;

/** Every page, at most `maxPages`. */
async function readAll(
  page: Page,
  first: ActivitiesPage,
  maxPages: number,
): Promise<AccountOutcome<{ runs: Activity[]; partial: boolean }>> {
  const runs = [...first.activities];
  let next = first.next;
  let pages = 1;
  while (next !== null && pages < maxPages) {
    const outcome = await page(next);
    if (outcome.kind !== "ok") {
      return outcome;
    }
    runs.push(...outcome.value.activities);
    next = outcome.value.next;
    pages += 1;
  }
  return { kind: "ok", value: { runs, partial: next !== null } };
}

/**
 * Only the pages with activities newer than the kept ones. Null when that
 * does not add up to the account's total (one deleted, one imported with
 * an old date): then all are read again.
 */
async function readNew(
  page: Page,
  first: ActivitiesPage,
  kept: LogbookStore,
  maxPages: number,
): Promise<AccountOutcome<Activity[] | null>> {
  const newest = kept.newestMs ?? Number.NEGATIVE_INFINITY;
  const fresh: Activity[] = [];
  let current = first;
  let pages = 1;
  for (;;) {
    const newer = current.activities.filter((run) => startOf(run) > newest);
    fresh.push(...newer);
    const reachedKept = newer.length < current.activities.length;
    if (reachedKept || current.next === null) {
      break;
    }
    if (pages >= maxPages) {
      return { kind: "ok", value: null };
    }
    const outcome = await page(current.next);
    if (outcome.kind !== "ok") {
      return outcome;
    }
    current = outcome.value;
    pages += 1;
  }
  return {
    kind: "ok",
    value: kept.total + fresh.length === first.total ? fresh : null,
  };
}

/**
 * The logbook's flights: kept ones when nothing changed, else what the API
 * says now. When the API cannot be read, what was kept for this account,
 * however old; «failed» only with nothing kept.
 */
export async function readLogbook(
  ask: LogbookAsk,
  shelf: LogbookShelf = phoneLogbookShelf,
): Promise<LogbookOutcome> {
  const { baseUrl, token, owner, knownTotal, fetchFn, maxPages = MAX_PAGES } = ask;
  const kept = keptFor(owner, shelf);
  if (kept !== null && knownTotal !== null && knownTotal === kept.total) {
    memory = kept;
    return { kind: "ok", store: kept };
  }
  const page: Page = (cursor) =>
    fetchActivities(baseUrl, token, cursor, { fetchFn, limit: MAX_ACTIVITIES_PAGE });
  const firstOutcome = await page(null);
  if (firstOutcome.kind !== "ok") {
    return kept !== null
      ? { kind: "ok", store: kept }
      : { kind: "failed", outcome: firstOutcome };
  }
  const first = firstOutcome.value;
  const sites = kept?.sites ?? {};
  if (kept !== null && !kept.partial) {
    const added = await readNew(page, first, kept, maxPages);
    if (added.kind !== "ok") {
      return { kind: "ok", store: kept };
    }
    if (added.value !== null) {
      const flights = [...kept.flights, ...flightsOf(added.value)].sort(
        (a, b) => a.startMs - b.startMs || a.key.localeCompare(b.key),
      );
      return {
        kind: "ok",
        store: keep(
          {
            ...kept,
            total: first.total,
            newestMs: newestOf(added.value, kept.newestMs),
            read: kept.read + added.value.length,
            flights,
          },
          shelf,
        ),
      };
    }
  }
  const all = await readAll(page, first, maxPages);
  if (all.kind !== "ok") {
    return kept !== null
      ? { kind: "ok", store: kept }
      : { kind: "failed", outcome: all };
  }
  return {
    kind: "ok",
    store: keep(
      {
        owner,
        total: first.total,
        newestMs: newestOf(all.value.runs, null),
        read: all.value.runs.length,
        partial: all.value.partial,
        flights: flightsOf(all.value.runs),
        sites,
      },
      shelf,
    ),
  };
}

/** The box asked for a takeoff's names: its centre rounded to 2 decimals
 * (about a kilometre, ADR-0388 precisazione TASK-617), BOX_HALF around it,
 * enough to hold every point within 1 km of the takeoff in the Alps. */
export const BOX_HALF = 0.02;

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** The key of a takeoff's box: its centre in hundredths of a degree. */
export function boxKeyOf(at: LatLon): string {
  return `${Math.round(at[0] * 100)},${Math.round(at[1] * 100)}`;
}

export function boxOf(at: LatLon): Box {
  const lat = round2(at[0]);
  const lon = round2(at[1]);
  return {
    south: round2(lat - BOX_HALF),
    west: round2(lon - BOX_HALF),
    north: round2(lat + BOX_HALF),
    east: round2(lon + BOX_HALF),
  };
}

/** The most boxes asked in one go; the next opening asks the rest. */
export const MAX_BOXES_ASKED = 30;
/** Boxes asked at the same time. */
export const BOXES_AT_ONCE = 4;

function named(sites: readonly FlyingSite[]): NamedSite[] {
  return sites
    .filter(
      (site) =>
        site.kind === "takeoff" && site.name !== null && site.name.trim() !== "",
    )
    .map((site) => ({ lat: site.lat, lon: site.lon, name: site.name ?? "" }));
}

/**
 * Asks the boxes of `groups` not kept yet (at most MAX_BOXES_ASKED) and
 * keeps their named takeoffs in the store. A box the API did not give is
 * asked again next time. Returns the store, changed or not.
 */
export async function readTakeoffSites(
  store: LogbookStore,
  groups: readonly Pick<TakeoffGroup, "at">[],
  baseUrl: string,
  options: { fetchFn?: typeof fetch; shelf?: LogbookShelf } = {},
): Promise<LogbookStore> {
  const { fetchFn, shelf = phoneLogbookShelf } = options;
  const keys = [...new Set(groups.map((group) => boxKeyOf(group.at)))];
  const missing = keys
    .filter((key) => store.sites[key] === undefined)
    .slice(0, MAX_BOXES_ASKED);
  if (missing.length === 0) {
    return store;
  }
  const atOf = new Map(groups.map((group) => [boxKeyOf(group.at), group.at]));
  const found: Record<string, NamedSite[]> = {};
  for (let i = 0; i < missing.length; i += BOXES_AT_ONCE) {
    const batch = missing.slice(i, i + BOXES_AT_ONCE);
    const answers = await Promise.all(
      batch.map((key) =>
        flyingSitesIn(baseUrl, boxOf(atOf.get(key) as LatLon), {
          kind: "takeoff",
          fetchFn,
        }),
      ),
    );
    answers.forEach((answer, j) => {
      if (answer.kind === "ok") {
        found[batch[j] as string] = named(answer.value.sites);
      }
    });
  }
  if (Object.keys(found).length === 0) {
    return store;
  }
  return keep({ ...store, sites: { ...store.sites, ...found } }, shelf);
}

/** The name of a takeoff from the kept boxes, else its town. */
export function keptTakeoffName(
  store: Pick<LogbookStore, "sites">,
  group: Pick<TakeoffGroup, "at" | "place">,
): string | null {
  const sites = (store.sites[boxKeyOf(group.at)] ?? []).map((site) => ({
    ...site,
    kind: "takeoff" as const,
  }));
  return takeoffName(group, sites);
}
