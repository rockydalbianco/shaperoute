import { useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { ownedKept } from "../storage/ownedKept";

/**
 * «My takeoffs» (TASK-639 part A, ADR-0400 precisazione C, the user's
 * choices of 2026-12-22): the takeoffs a pilot keeps with the star on their
 * card. Kept only on this phone, in a file of the account signed in
 * (`ownedKept`, like the flight logbook): another account on the same phone
 * sees none of them, they go with the account's data (`phoneOwners.ts`),
 * nothing goes to the server and a new phone starts without (choice 1). At
 * most MY_TAKEOFFS_MAX (choice 2), in the order they were added (choice 3).
 *
 * Each keeps the site's id, its name and its point: the id stays the same
 * when OpenStreetMap is read again, but a site taken off OpenStreetMap
 * answers 404, and the row still shows it with its name (choice 6).
 */

export const MY_TAKEOFFS_FILE = "my-takeoffs.json";

/** The most takeoffs kept (choice 2: «Sì, 10»). */
export const MY_TAKEOFFS_MAX = 10;

/** What the server says for a site it no longer has (`flying_sites.py`,
 * NO_SITE): a takeoff taken off OpenStreetMap. */
export const NO_FLYING_SITE = "No flying site with this id.";

export type MyTakeoff = {
  id: number;
  /** Null for a takeoff without a name on OpenStreetMap. */
  name: string | null;
  lat: number;
  lon: number;
};

/** What the star changed: «full» when the list already has MY_TAKEOFFS_MAX. */
export type StarOutcome = "added" | "removed" | "full";

function isMyTakeoff(value: unknown): value is MyTakeoff {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return (
    typeof one.id === "number" &&
    Number.isInteger(one.id) &&
    (one.name === null || typeof one.name === "string") &&
    typeof one.lat === "number" &&
    Number.isFinite(one.lat) &&
    Math.abs(one.lat) <= 90 &&
    typeof one.lon === "number" &&
    Number.isFinite(one.lon) &&
    Math.abs(one.lon) <= 180
  );
}

/** What a kept file holds: the takeoffs that read, each once, at most
 * MY_TAKEOFFS_MAX, in their order. */
export function myTakeoffsFrom(data: unknown): MyTakeoff[] {
  if (!Array.isArray(data)) {
    return [];
  }
  const seen = new Set<number>();
  const list: MyTakeoff[] = [];
  for (const value of data) {
    if (!isMyTakeoff(value) || seen.has(value.id)) {
      continue;
    }
    seen.add(value.id);
    list.push({ id: value.id, name: value.name, lat: value.lat, lon: value.lon });
    if (list.length === MY_TAKEOFFS_MAX) {
      break;
    }
  }
  return list;
}

/** Only the four fields kept, whatever else the site carries. */
function entryOf(site: MyTakeoff): MyTakeoff {
  return { id: site.id, name: site.name, lat: site.lat, lon: site.lon };
}

/** The star pressed on `site`: out when kept, else in at the end, unless
 * the list is full. */
export function starred(
  list: readonly MyTakeoff[],
  site: MyTakeoff,
): { list: MyTakeoff[]; outcome: StarOutcome } {
  if (list.some((one) => one.id === site.id)) {
    return { list: list.filter((one) => one.id !== site.id), outcome: "removed" };
  }
  if (list.length >= MY_TAKEOFFS_MAX) {
    return { list: [...list], outcome: "full" };
  }
  return { list: [...list, entryOf(site)], outcome: "added" };
}

/** `list` with the name and point of `site` as OpenStreetMap gives them
 * now, in the same place; unchanged (the same array) when it is not kept or
 * nothing changed. */
export function refreshed(
  list: readonly MyTakeoff[],
  site: MyTakeoff,
): readonly MyTakeoff[] {
  const at = list.findIndex((one) => one.id === site.id);
  if (at < 0) {
    return list;
  }
  const old = list[at];
  if (old.name === site.name && old.lat === site.lat && old.lon === site.lon) {
    return list;
  }
  return list.map((one, i) => (i === at ? entryOf(site) : one));
}

/** The file of the account signed in, written through a copy beside it. */
const takeoffsFile = ownedKept(MY_TAKEOFFS_FILE);

let current: readonly MyTakeoff[] | null = null;
const listeners = new Set<() => void>();

function kept(): readonly MyTakeoff[] {
  if (current === null) {
    current = myTakeoffsFrom(takeoffsFile.load());
  }
  return current;
}

function tell(): void {
  for (const listener of listeners) {
    listener();
  }
}

function keep(list: readonly MyTakeoff[]): boolean {
  current = list;
  tell();
  return takeoffsFile.save(list.length === 0 ? null : list);
}

// Another account signed in, or none: its own takeoffs.
onOwnerChange(() => {
  current = null;
  tell();
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The takeoffs of the account signed in, in their order. */
export function myTakeoffs(): readonly MyTakeoff[] {
  return kept();
}

/** The star on `site`: adds or removes it, or says the list is full. A
 * phone that refuses to write still has the change until the app closes. */
export function pressStar(site: MyTakeoff): StarOutcome {
  const { list, outcome } = starred(kept(), site);
  if (outcome !== "full") {
    keep(list);
  }
  return outcome;
}

/** The name and point of a kept takeoff as its card has just read them. */
export function refreshMyTakeoff(site: MyTakeoff): void {
  const list = kept();
  const next = refreshed(list, site);
  if (next !== list) {
    keep(next);
  }
}

const NONE: readonly MyTakeoff[] = [];
const none = (): readonly MyTakeoff[] => NONE;

/** The takeoffs, following each change and each account; with `on` false
 * (the switch off) none, and the phone's file is not read. */
export function useMyTakeoffs(on = true): readonly MyTakeoff[] {
  const read = on ? kept : none;
  return useSyncExternalStore(subscribe, read, read);
}

/** The kept takeoff with this id, or null; null with `on` false. */
export function useMyTakeoff(id: number, on = true): MyTakeoff | null {
  return useMyTakeoffs(on).find((one) => one.id === id) ?? null;
}

/** Forgets what was read from the phone: for the tests. */
export function forgetMyTakeoffs(): void {
  current = null;
  tell();
}
