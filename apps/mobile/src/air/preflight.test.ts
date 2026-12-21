/**
 * TASK-628 part A: the pilot's pre-flight check. The six defaults until the
 * pilot changes the list; a tick of today only; cleared at the end of a
 * flight's countdown with the items kept; a broken file is the defaults.
 */
import type { KeptList } from "../storage/keptList";
import {
  addPreflightItem,
  DEFAULT_ITEMS,
  clearPreflightTicks,
  dayOf,
  isPreflightState,
  itemText,
  movePreflightItem,
  PREFLIGHT_MAX,
  type PreflightState,
  preflightRowText,
  preflightState,
  preflightView,
  removePreflightItem,
  renamePreflightItem,
  resetPreflight,
  restorePreflightDefaults,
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

// Part B: the pilot changes the list (the user's answer 2 of 2026-12-21).

const ids = (list: KeptList<PreflightState>) =>
  preflightView(preflightState(list), TODAY).items.map((item) => item.id);

it("adds the pilot's own line at the end, up to twelve", () => {
  const list = memory();
  expect(addPreflightItem("  Speed   bar hooked ", list)).toBe(true);
  expect(list.items[0].items?.[6]).toEqual({
    id: "own-1",
    text: "Speed bar hooked",
    own: true,
  });
  expect(addPreflightItem("   ", list)).toBe(false);
  for (let n = 2; n <= 6; n += 1) {
    expect(addPreflightItem(`Line ${n}`, list)).toBe(true);
  }
  expect(ids(list)).toHaveLength(PREFLIGHT_MAX);
  expect(addPreflightItem("Thirteenth", list)).toBe(false);
  expect(ids(list)).toHaveLength(PREFLIGHT_MAX);
});

it("gives a new line an id no other line has", () => {
  const list = memory();
  addPreflightItem("One", list);
  addPreflightItem("Two", list);
  removePreflightItem("own-1", list);
  addPreflightItem("Three", list);
  expect(ids(list).slice(-2)).toEqual(["own-2", "own-1"]);
});

it("removes a line and its tick", () => {
  const list = memory();
  togglePreflight("radio", TODAY, list);
  togglePreflight("helmet", TODAY, list);
  removePreflightItem("radio", list);
  expect(ids(list)).not.toContain("radio");
  expect(list.items[0].ticked).toEqual(["helmet"]);
  expect(preflightView(preflightState(list), TODAY)).toMatchObject({
    done: 1,
    total: 5,
  });
});

it("moves a line one place, never past either end", () => {
  const list = memory();
  movePreflightItem("carabiners", -1, list);
  expect(ids(list).slice(0, 2)).toEqual(["carabiners", "straps"]);
  movePreflightItem("carabiners", -1, list);
  movePreflightItem("radio", 1, list);
  expect(list.saves).toBe(1);
  movePreflightItem("radio", -1, list);
  expect(ids(list).slice(-2)).toEqual(["radio", "lines"]);
});

it("a default rewritten is the pilot's own; the same words change nothing", () => {
  const list = memory();
  renamePreflightItem("helmet", "[Helmet strapped]", list);
  renamePreflightItem("helmet", "   ", list);
  expect(list.saves).toBe(0);
  renamePreflightItem("helmet", "Helmet on, chin strap closed", list);
  const helmet = preflightView(preflightState(list), TODAY).items[3];
  expect(helmet).toEqual({
    id: "helmet",
    text: "Helmet on, chin strap closed",
    own: true,
  });
  expect(itemText(helmet)).toBe("Helmet on, chin strap closed");
});

it("«Restore defaults» brings back the six; ticks of lines gone count no more", () => {
  const list = memory();
  addPreflightItem("Speed bar hooked", list);
  togglePreflight("own-1", TODAY, list);
  togglePreflight("helmet", TODAY, list);
  removePreflightItem("radio", list);
  restorePreflightDefaults(list);
  expect(list.items[0].items).toBeUndefined();
  const view = preflightView(preflightState(list), TODAY);
  expect(view.items).toEqual(DEFAULT_ITEMS);
  expect(view.done).toBe(1);
  // Already the defaults: nothing written.
  const saves = list.saves;
  restorePreflightDefaults(list);
  expect(list.saves).toBe(saves);
});
