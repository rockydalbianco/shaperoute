/**
 * TASK-628 part A: the pilot's pre-flight check. The six defaults until the
 * pilot changes the list; a tick of today only; cleared at the end of a
 * flight's countdown with the items kept; a broken file is the defaults.
 */
import type { KeptList } from "../storage/keptList";
import {
  DEFAULT_ITEMS,
  clearPreflightTicks,
  dayOf,
  isPreflightState,
  itemText,
  type PreflightState,
  preflightRowText,
  preflightState,
  preflightView,
  resetPreflight,
  togglePreflight,
} from "./preflight";

jest.mock("../i18n", () => ({
  t: (text: string) => `[${text}]`,
  tLater: (text: string) => text,
}));

jest.mock("expo-file-system", () => ({
  File: class {},
  Paths: { document: { uri: "file:///documents/" } },
}));

function memory(items: PreflightState[] = []): KeptList<PreflightState> & {
  items: PreflightState[];
  saves: number;
} {
  const list = {
    items,
    saves: 0,
    load: () => list.items,
    save: (next: PreflightState[]) => {
      list.items = next;
      list.saves += 1;
      return true;
    },
  };
  return list;
}

// Local noon on 21 and 22 December 2026, whatever the machine's zone.
const TODAY = new Date(2026, 11, 21, 12, 0).getTime();
const TOMORROW = new Date(2026, 11, 22, 7, 30).getTime();

beforeEach(() => resetPreflight());

it("starts from the user's six, nothing ticked", () => {
  const view = preflightView(preflightState(memory()), TODAY);
  expect(view.items.map((item) => item.id)).toEqual([
    "straps",
    "carabiners",
    "reserve",
    "helmet",
    "lines",
    "radio",
  ]);
  expect(view.items.map((item) => item.text)).toEqual([
    "Leg and chest straps closed",
    "Carabiners locked",
    "Reserve handle and pin in place",
    "Helmet strapped",
    "Lines clear, risers untwisted",
    "Radio on",
  ]);
  expect(view.done).toBe(0);
  expect(view.total).toBe(6);
});

it("ticks and unticks a line, and keeps it on the phone", () => {
  const list = memory();
  togglePreflight("helmet", TODAY, list);
  togglePreflight("radio", TODAY, list);
  expect(list.items).toEqual([{ ticked: ["helmet", "radio"], day: "2026-12-21" }]);
  expect(preflightRowText(preflightView(preflightState(list), TODAY))).toBe(
    "[Pre-flight check] · 2/6",
  );
  togglePreflight("helmet", TODAY, list);
  expect(list.items[0].ticked).toEqual(["radio"]);
  // At the next start of the app, the phone remembers.
  resetPreflight();
  expect(preflightView(preflightState(list), TODAY).done).toBe(1);
});

it("reads yesterday's ticks as none; a tick today starts from none", () => {
  const list = memory();
  togglePreflight("straps", TODAY, list);
  togglePreflight("carabiners", TODAY, list);
  expect(preflightView(preflightState(list), TOMORROW).done).toBe(0);
  togglePreflight("helmet", TOMORROW, list);
  expect(list.items[0]).toEqual({ ticked: ["helmet"], day: "2026-12-22" });
});

it("clears the ticks at the end of a countdown, the items kept", () => {
  const own = { id: "a1", text: "Speed bar hooked", own: true };
  const list = memory([{ items: [own], ticked: ["a1"], day: "2026-12-21" }]);
  clearPreflightTicks(list);
  expect(list.items).toEqual([{ items: [own], ticked: [], day: "2026-12-21" }]);
  // Nothing ticked: nothing written.
  clearPreflightTicks(list);
  expect(list.saves).toBe(1);
});

it("writes no file when there is nothing to clear", () => {
  const list = memory();
  clearPreflightTicks(list);
  expect(list.saves).toBe(0);
  expect(list.items).toEqual([]);
});

it("a tick of a line not in the list counts for nothing", () => {
  const list = memory([{ ticked: ["gone", "radio"], day: "2026-12-21" }]);
  expect(preflightView(preflightState(list), TODAY).done).toBe(1);
  togglePreflight("gone", TODAY, list);
  expect(list.saves).toBe(0);
});

it("shows a default in the phone's language, the pilot's own as written", () => {
  expect(itemText(DEFAULT_ITEMS[3])).toBe("[Helmet strapped]");
  expect(itemText({ id: "a1", text: "Speed bar hooked", own: true })).toBe(
    "Speed bar hooked",
  );
});

it("a broken file is the defaults, nothing ticked", () => {
  expect(isPreflightState({ ticked: [], day: "" })).toBe(true);
  expect(isPreflightState({ ticked: ["x"], day: "2026-12-21" })).toBe(true);
  expect(isPreflightState({ ticked: "x", day: "" })).toBe(false);
  expect(isPreflightState({ ticked: [], day: "yesterday" })).toBe(false);
  expect(isPreflightState({ ticked: [], day: "", items: [{ id: "a" }] })).toBe(false);
  const twice = { id: "a", text: "One", own: true };
  expect(isPreflightState({ ticked: [], day: "", items: [twice, twice] })).toBe(false);
  const thirteen = Array.from({ length: 13 }, (_, n) => ({
    id: `i${n}`,
    text: `Item ${n}`,
    own: true,
  }));
  expect(isPreflightState({ ticked: [], day: "", items: thirteen })).toBe(false);
  // What `keptList` gives for a file it could not read: no item.
  expect(preflightView(preflightState(memory([])), TODAY).total).toBe(6);
});

it("writes the phone's own day", () => {
  expect(dayOf(new Date(2026, 0, 5, 23, 59).getTime())).toBe("2026-01-05");
  expect(dayOf(new Date(2026, 11, 31, 0, 1).getTime())).toBe("2026-12-31");
});
