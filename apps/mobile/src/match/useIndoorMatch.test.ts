import { act, renderHook } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { loadIndoorMatch } from "./indoorMatchStore";
import { tap, whistle } from "./matchState";
import {
  changeIndoorMatch,
  endIndoorMatch,
  forgetHeldIndoorMatch,
  resumeIndoorMatch,
  startIndoorMatch,
  stopIndoorMatch,
  useIndoorMatch,
} from "./useIndoorMatch";

// The match indoors under way, one for the app (TASK-552 part B6b).

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
    move(to: { uri: string }): void {
      files.set(to.uri, files.get(this.uri) ?? "");
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;
const SETUP = {
  format: "seven" as const,
  team: "Bar Sport",
  opponent: null,
  position: null,
};

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  forgetHeldIndoorMatch();
  jest.useFakeTimers({ now: T0 + MIN });
});

afterEach(() => {
  jest.useRealTimers();
});

test("«Done» with «Indoors» starts one, set as the sheet said, once", () => {
  expect(startIndoorMatch("football", SETUP, T0, T0 + MIN)).toBe(true);
  expect(startIndoorMatch("futsal", SETUP, T0, T0 + MIN)).toBe(false);
  const indoor = loadIndoorMatch();
  expect(indoor?.match).toMatchObject({
    sport: "football",
    startedMs: T0,
    set: true,
    setup: { format: "seven", team: "Bar Sport" },
    endedMs: null,
  });
  expect(indoor?.key).toMatch(/^[0-9a-z]+$/);
});

test("its whistles and taps are kept at each change", () => {
  startIndoorMatch("futsal", SETUP, T0, T0);
  changeIndoorMatch((match, nowMs) => whistle(match, nowMs));
  jest.setSystemTime(T0 + 10 * MIN);
  changeIndoorMatch((match, nowMs) => tap(match, "goal", nowMs));
  forgetHeldIndoorMatch();
  const kept = loadIndoorMatch()?.match;
  expect(kept?.halves).toEqual([{ fromMs: T0 + MIN, toMs: null }]);
  expect(kept?.events).toEqual([{ kind: "goal", atMs: T0 + 10 * MIN }]);
  // Football's format is dropped for five-a-side.
  expect(kept?.setup.format).toBeNull();
});

test("«Stop» closes the half, «Keep going» opens it again", () => {
  startIndoorMatch("futsal", SETUP, T0, T0);
  changeIndoorMatch((match, nowMs) => whistle(match, nowMs));
  stopIndoorMatch(T0 + 20 * MIN);
  expect(loadIndoorMatch()?.match.halves).toEqual([
    { fromMs: T0 + MIN, toMs: T0 + 20 * MIN },
  ]);
  expect(loadIndoorMatch()?.match.endedMs).toBe(T0 + 20 * MIN);
  resumeIndoorMatch();
  expect(loadIndoorMatch()?.match.halves).toEqual([{ fromMs: T0 + MIN, toMs: null }]);
  expect(loadIndoorMatch()?.match.endedMs).toBeNull();
});

test("nothing to change without a match", () => {
  expect(changeIndoorMatch((match) => match)).toBe(false);
  expect(stopIndoorMatch()).toBe(false);
});

test("the screen follows it and its clock ticks while it lasts", async () => {
  const { result } = await renderHook(() => useIndoorMatch());
  expect(result.current.indoor).toBeNull();
  await act(async () => {
    startIndoorMatch("futsal", SETUP, T0);
  });
  expect(result.current.indoor?.match.sport).toBe("futsal");
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  expect(result.current.nowMs).toBe(T0 + MIN + 3000);
  await act(async () => {
    endIndoorMatch();
  });
  expect(result.current.indoor).toBeNull();
  expect(loadIndoorMatch()).toBeNull();
});

test("another account signing in has its own", async () => {
  startIndoorMatch("futsal", SETUP, T0);
  const { result } = await renderHook(() => useIndoorMatch());
  await act(async () => {
    setCurrentOwner(8);
  });
  expect(result.current.indoor).toBeNull();
  await act(async () => {
    setCurrentOwner(7);
  });
  expect(result.current.indoor?.match.sport).toBe("futsal");
});
