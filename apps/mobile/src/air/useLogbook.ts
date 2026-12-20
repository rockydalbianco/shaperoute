import type { Gear } from "@shaperoute/shared-types";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { readMyGear } from "../gear/gearStore";
import { appLanguage } from "../i18n/language";
import type { Units } from "../units/units";
import { useFollowsDoor } from "../social/followsDoor";
import {
  type Sums,
  type WingRow,
  type YearSums,
  type YearOf,
  byYear,
  phoneYear,
  sumsOf,
  takeoffsOf,
  wingsOf,
  yearSums,
} from "./logbook";
import {
  type LogbookShelf,
  type LogbookStore,
  keptTakeoffName,
  phoneLogbookShelf,
  readLogbook,
  readTakeoffSites,
} from "./logbookData";
import { type ExportOutcome, type ShareCsv, exportLogbook } from "./logbookExport";

/** A takeoff as the page shows it. */
export type TakeoffRow = { key: string; name: string | null; sums: Sums };

/** What the card and the page show (TASK-617, the user's answers of
 * 2026-12-17). */
export type LogbookView = {
  thisYear: Sums;
  total: Sums;
  years: YearSums[];
  takeoffs: TakeoffRow[];
  /** Null until the gear comes, or when it could not be read. */
  wings: { wings: WingRow[]; noWing: Sums | null } | null;
  /** The activities read, when not all of them were. */
  partialOf: number | null;
};

/** The numbers of a store, with the gear when it came. */
export function viewOf(
  store: LogbookStore,
  gear: readonly Gear[] | null,
  nowMs: number,
  yearOf: YearOf = phoneYear,
): LogbookView {
  const years = byYear(store.flights, yearOf);
  const total = sumsOf(store.flights);
  return {
    thisYear: yearSums(years, yearOf(nowMs)),
    total,
    years,
    takeoffs: takeoffsOf(store.flights).map((group) => ({
      key: `${group.at[0]},${group.at[1]}`,
      name: keptTakeoffName(store, group),
      sums: group.sums,
    })),
    wings: gear === null ? null : wingsOf(gear, total),
    partialOf: store.partial ? store.read : null,
  };
}

export type LogbookState =
  | { kind: "signedOut" }
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ok"; view: LogbookView };

export type Logbook = {
  state: LogbookState;
  /** Asks the API again after a failure. */
  retry: () => void;
  /** Asks the names of the takeoffs not named yet: when the page opens. */
  nameTakeoffs: () => void;
  /** «Export CSV» in `units`, through the share sheet. */
  exportCsv: (units: Units) => Promise<ExportOutcome>;
};

/**
 * The logbook of the account signed in: kept numbers while the account's
 * activities stay the same, read again when they change (readLogbook);
 * the wings from the gear read once for the app (readMyGear).
 */
export function useLogbook(
  fetchFn?: typeof fetch,
  shelf: LogbookShelf = phoneLogbookShelf,
  share?: ShareCsv,
): Logbook {
  const { apiUrl, account } = useFollowsDoor();
  const { total } = useActivitiesDoor();
  const session = account.state.status === "signedIn" ? account.state.session : null;
  const token = session?.token ?? null;
  const owner = session === null ? null : String(session.user.id);
  const [store, setStore] = useState<LogbookStore | null>(null);
  const [gear, setGear] = useState<Gear[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(0);
  // «This year» of when the page came: a render reads no clock.
  const [nowMs] = useState(() => Date.now());

  useEffect(() => {
    if (apiUrl === null || token === null || owner === null) {
      return;
    }
    let live = true;
    void readLogbook(
      { baseUrl: apiUrl, token, owner, knownTotal: total, fetchFn },
      shelf,
    ).then((outcome) => {
      if (!live) {
        return;
      }
      setFailed(outcome.kind === "failed");
      setStore(outcome.kind === "ok" ? outcome.store : null);
    });
    void readMyGear(apiUrl, token, { fetchFn }).then((outcome) => {
      if (live) {
        setGear(outcome.kind === "ok" ? (outcome.value ?? []) : null);
      }
    });
    return () => {
      live = false;
    };
  }, [apiUrl, token, owner, total, fetchFn, shelf, asked]);

  const nameTakeoffs = useCallback(() => {
    if (apiUrl === null || store === null) {
      return;
    }
    void readTakeoffSites(store, takeoffsOf(store.flights), apiUrl, {
      fetchFn,
      shelf,
    }).then((named) => {
      if (named !== store) {
        setStore(named);
      }
    });
  }, [apiUrl, store, fetchFn, shelf]);

  const retry = useCallback(() => setAsked((n) => n + 1), []);

  const exportCsv = useCallback(
    async (units: Units): Promise<ExportOutcome> => {
      if (apiUrl === null || token === null || store === null) {
        return "failed";
      }
      return exportLogbook({
        store,
        baseUrl: apiUrl,
        token,
        units,
        language: appLanguage(),
        nowMs: Date.now(),
        fetchFn,
        share,
      });
    },
    [apiUrl, token, store, fetchFn, share],
  );

  const state = useMemo((): LogbookState => {
    if (token === null || apiUrl === null) {
      return { kind: "signedOut" };
    }
    if (store !== null && store.owner === owner) {
      return { kind: "ok", view: viewOf(store, gear, nowMs) };
    }
    return failed ? { kind: "failed" } : { kind: "loading" };
  }, [token, apiUrl, store, owner, gear, failed, nowMs]);

  return { state, retry, nameTakeoffs, exportCsv };
}
