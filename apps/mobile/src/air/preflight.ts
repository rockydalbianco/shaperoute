import { useSyncExternalStore } from "react";

import { t, tLater } from "../i18n";
import { type KeptList, keptList } from "../storage/keptList";

/**
 * The pilot's pre-flight check (TASK-628, ADR-0388 precisazione TASK-628):
 * a list to tick on «Ready to fly» before the takeoff. It is the pilot's
 * own list: MuW checks no gear, never says «you can take off» and never
 * stops a start. Kept on the phone only.
 *
 * The ticks are of one day and one flight: they are cleared at the end of
 * every flight's countdown (`useStartLiveAtStart`) and read as none on a
 * new day. The items stay. Until the pilot changes the list (part B) its
 * items are the six defaults, in the phone's language.
 */

export const PREFLIGHT_FILE = "preflight-check.json";

export const PREFLIGHT_TITLE = tLater("Pre-flight check");
export const PREFLIGHT_NOTE = tLater("Your own list. MuW does not check your gear.");

/** One line of the list. A default's `text` is English, shown with `t`;
 * one the pilot wrote (`own`, part B) is shown as written. */
export type PreflightItem = { id: string; text: string; own: boolean };

/** What the file keeps: `items` only once the pilot changed the list. */
export type PreflightState = {
  items?: PreflightItem[];
  ticked: string[];
  /** The phone's day of the ticks, «2026-12-21». */
  day: string;
};

/** The user's six, in their order (TASK-628, answer 1 of 2026-12-21). */
export const DEFAULT_ITEMS: readonly PreflightItem[] = [
  { id: "straps", text: tLater("Leg and chest straps closed"), own: false },
  { id: "carabiners", text: tLater("Carabiners locked"), own: false },
  { id: "reserve", text: tLater("Reserve handle and pin in place"), own: false },
  { id: "helmet", text: tLater("Helmet strapped"), own: false },
  { id: "lines", text: tLater("Lines clear, risers untwisted"), own: false },
  { id: "radio", text: tLater("Radio on"), own: false },
];

/** The most items a list holds (TASK-628, answer 2). */
export const PREFLIGHT_MAX = 12;

const NO_TICKS: PreflightState = { ticked: [], day: "" };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function isItem(value: unknown): value is PreflightItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return (
    typeof one.id === "string" &&
    one.id !== "" &&
    typeof one.text === "string" &&
    one.text.trim() !== "" &&
    typeof one.own === "boolean"
  );
}

export function isPreflightState(value: unknown): value is PreflightState {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  const items = one.items;
  return (
    Array.isArray(one.ticked) &&
    one.ticked.every((id) => typeof id === "string") &&
    typeof one.day === "string" &&
    (one.day === "" || DAY.test(one.day)) &&
    (items === undefined ||
      (Array.isArray(items) &&
        items.length <= PREFLIGHT_MAX &&
        items.every(isItem) &&
        new Set(items.map((item) => (item as PreflightItem).id)).size === items.length))
  );
}

/** The phone's own day of a moment, «2026-12-21». */
export function dayOf(ms: number): string {
  const date = new Date(ms);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function itemsOf(state: PreflightState): readonly PreflightItem[] {
  return state.items ?? DEFAULT_ITEMS;
}

/** The ticks that still count at `now`: of today, of items still there. */
export function tickedAt(state: PreflightState, now: number): string[] {
  if (state.day !== dayOf(now)) {
    return [];
  }
  const ids = new Set(itemsOf(state).map((item) => item.id));
  return state.ticked.filter((id) => ids.has(id));
}

export type PreflightView = {
  items: readonly PreflightItem[];
  ticked: ReadonlySet<string>;
  done: number;
  total: number;
};

export function preflightView(state: PreflightState, now: number): PreflightView {
  const items = itemsOf(state);
  const ticked = new Set(tickedAt(state, now));
  return { items, ticked, done: ticked.size, total: items.length };
}

/** What a line says: a default in the phone's language, the pilot's own as
 * written. */
export function itemText(item: PreflightItem): string {
  return item.own ? item.text : t(item.text);
}

/** «Pre-flight check · 2/6». */
export function preflightRowText(view: Pick<PreflightView, "done" | "total">): string {
  return `${t(PREFLIGHT_TITLE)} · ${view.done}/${view.total}`;
}

const kept: KeptList<PreflightState> = keptList(PREFLIGHT_FILE, isPreflightState);
/** Read from the file the first time; then as it was last set. */
let current: PreflightState | null = null;
const listeners = new Set<() => void>();

export function preflightState(list: KeptList<PreflightState> = kept): PreflightState {
  current ??= list.load()[0] ?? NO_TICKS;
  return current;
}

function set(state: PreflightState, list: KeptList<PreflightState>): void {
  current = state;
  // In this app run even when the phone refuses the file.
  list.save([state]);
  for (const listener of listeners) {
    listener();
  }
}

/** Ticks a line, or takes its tick away. A tick of another day is gone. */
export function togglePreflight(
  id: string,
  now: number = Date.now(),
  list: KeptList<PreflightState> = kept,
): void {
  const state = preflightState(list);
  if (!itemsOf(state).some((item) => item.id === id)) {
    return;
  }
  const ticked = tickedAt(state, now);
  const next = ticked.includes(id)
    ? ticked.filter((one) => one !== id)
    : [...ticked, id];
  set({ ...state, ticked: next, day: dayOf(now) }, list);
}

/**
 * At the end of a flight's countdown: the list starts again from none
 * ticked for the next flight. The items stay. Nothing is written when
 * nothing was ticked.
 */
export function clearPreflightTicks(list: KeptList<PreflightState> = kept): void {
  const state = preflightState(list);
  if (state.ticked.length === 0) {
    return;
  }
  set({ ...state, ticked: [] }, list);
}

/** The most letters of a line the pilot writes. */
export const PREFLIGHT_TEXT_MAX = 60;

function cleaned(text: string): string {
  return text.trim().replace(/\s+/g, " ").slice(0, PREFLIGHT_TEXT_MAX);
}

function setItems(
  state: PreflightState,
  items: PreflightItem[],
  list: KeptList<PreflightState>,
): void {
  set({ ...state, items }, list);
}

/**
 * Adds a line the pilot wrote at the end of the list (part B, the user's
 * answer 2). False with nothing written, or with the list full.
 */
export function addPreflightItem(
  text: string,
  list: KeptList<PreflightState> = kept,
): boolean {
  const state = preflightState(list);
  const items = itemsOf(state);
  const words = cleaned(text);
  if (words === "" || items.length >= PREFLIGHT_MAX) {
    return false;
  }
  const taken = new Set(items.map((item) => item.id));
  let n = 1;
  while (taken.has(`own-${n}`)) {
    n += 1;
  }
  setItems(state, [...items, { id: `own-${n}`, text: words, own: true }], list);
  return true;
}

/** Takes a line away, and its tick with it. */
export function removePreflightItem(
  id: string,
  list: KeptList<PreflightState> = kept,
): void {
  const state = preflightState(list);
  const items = itemsOf(state);
  if (!items.some((item) => item.id === id)) {
    return;
  }
  set(
    {
      ...state,
      items: items.filter((item) => item.id !== id),
      ticked: state.ticked.filter((one) => one !== id),
    },
    list,
  );
}

/** One place up (-1) or down (+1); nothing past either end. */
export function movePreflightItem(
  id: string,
  by: -1 | 1,
  list: KeptList<PreflightState> = kept,
): void {
  const state = preflightState(list);
  const items = [...itemsOf(state)];
  const from = items.findIndex((item) => item.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= items.length) {
    return;
  }
  [items[from], items[to]] = [items[to], items[from]];
  setItems(state, items, list);
}

/**
 * The pilot's own words for a line. A default rewritten is the pilot's
 * from then on, shown as written in every language; the words it already
 * had, or none, change nothing.
 */
export function renamePreflightItem(
  id: string,
  text: string,
  list: KeptList<PreflightState> = kept,
): void {
  const state = preflightState(list);
  const items = itemsOf(state);
  const at = items.findIndex((item) => item.id === id);
  const words = cleaned(text);
  if (at < 0 || words === "" || words === itemText(items[at])) {
    return;
  }
  setItems(
    state,
    items.map((item, n) => (n === at ? { ...item, text: words, own: true } : item)),
    list,
  );
}

/** Back to the six, in the phone's language; ticks of lines gone count no
 * more. */
export function restorePreflightDefaults(list: KeptList<PreflightState> = kept): void {
  const state = preflightState(list);
  if (state.items === undefined) {
    return;
  }
  set({ ticked: state.ticked, day: state.day }, list);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The list for a screen, drawn again when it changes. */
export function usePreflight(now: () => number = Date.now): PreflightView {
  const state = useSyncExternalStore(subscribe, () => preflightState());
  return preflightView(state, now());
}

/** For tests: as when the app starts. */
export function resetPreflight(): void {
  current = null;
}
