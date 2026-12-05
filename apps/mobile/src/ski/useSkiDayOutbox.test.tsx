import { act, render } from "@testing-library/react-native";
import { File, Paths } from "expo-file-system";
import { AppState, type AppStateStatus } from "react-native";

import { DrawingsContext, useDrawingsDoor } from "../social/drawingsDoor";
import type { SavedRun } from "../navigation/trackStore";
import {
  loadPending,
  PENDING_MS,
  queueSkiDay,
  saveSnow,
  SKI_DAY_FILE,
} from "./skiDayStore";
import { RETRY_MS, useSkiDayOutbox } from "./useSkiDayOutbox";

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
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

// The days of skiing whose choices wait for the API (TASK-406 part D2).

const NOW = 1_793_610_000_000;

function runAt(ms: number): SavedRun {
  return {
    track: { fixes: [{ point: [46.38, 11.52], timeMs: ms }] },
  } as unknown as SavedRun;
}

function Outbox({ now }: { now: () => number }) {
  useSkiDayOutbox(now);
  return null;
}

function App({ keep, now = () => NOW }: { keep: jest.Mock; now?: () => number }) {
  const nothing = useDrawingsDoor();
  return (
    <DrawingsContext.Provider value={{ ...nothing, keepSkiDay: keep }}>
      <Outbox now={now} />
    </DrawingsContext.Provider>
  );
}

let listeners: ((next: AppStateStatus) => void)[] = [];
function goTo(next: AppStateStatus) {
  return act(async () => listeners.forEach((listener) => listener(next)));
}

// The outbox's own minute timers alive now: other modules keep timers too.
let retries = new Set<unknown>();
function retryTimers(): number {
  return retries.size;
}

beforeEach(() => {
  jest.useFakeTimers();
  retries = new Set();
  const setEvery = global.setInterval;
  const clearEvery = global.clearInterval;
  jest.spyOn(global, "setInterval").mockImplementation(((
    handler: () => void,
    ms?: number,
  ) => {
    const id = setEvery(handler, ms);
    if (ms === RETRY_MS) {
      retries.add(id);
    }
    return id;
  }) as typeof setInterval);
  jest.spyOn(global, "clearInterval").mockImplementation(((
    id: ReturnType<typeof setInterval>,
  ) => {
    retries.delete(id);
    clearEvery(id);
  }) as typeof clearInterval);
  listeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    listeners.push(listener as (next: AppStateStatus) => void);
    return {
      remove: () => {
        listeners = listeners.filter((other) => other !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
  // The file and the copy it is written through (TASK-566).
  for (const name of [SKI_DAY_FILE, `${SKI_DAY_FILE}.copy`]) {
    const file = new File(Paths.document, name);
    if (file.exists) {
      file.delete();
    }
  }
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("a day queued is sent at once, and leaves the phone once sent", async () => {
  const keep = jest.fn(async (_key: string, _request: unknown) => "sent");
  await render(<App keep={keep} />);
  saveSnow("powder");
  await act(async () => {
    queueSkiDay(runAt(NOW - 1000), NOW);
  });
  expect(keep).toHaveBeenCalledTimes(1);
  expect(keep.mock.calls[0][1]).toEqual({
    resort_id: null,
    gear: null,
    snow: "powder",
  });
  expect(loadPending()).toEqual([]);
});

test("a day not on the API yet is tried again later, a refused one never", async () => {
  saveSnow("icy");
  queueSkiDay(runAt(NOW - 2000), NOW);
  saveSnow("heavy");
  queueSkiDay(runAt(NOW - 1000), NOW);
  const keep = jest
    .fn()
    .mockResolvedValueOnce("later")
    .mockResolvedValueOnce("refused")
    .mockResolvedValueOnce("sent");
  await render(<App keep={keep} />);
  await act(async () => {});
  expect(keep).toHaveBeenCalledTimes(2);
  expect(loadPending()).toHaveLength(1);
  // The gear written letter by letter is no reason to send again.
  await act(async () => {
    saveSnow("spring");
  });
  expect(keep).toHaveBeenCalledTimes(2);
  await act(async () => {
    jest.advanceTimersByTime(RETRY_MS);
  });
  expect(keep).toHaveBeenCalledTimes(3);
  expect(loadPending()).toEqual([]);
});

test("a day waiting too long is let go unsent", async () => {
  saveSnow("powder");
  queueSkiDay(runAt(NOW - 1000), NOW);
  const keep = jest.fn(async () => "later");
  await render(<App keep={keep} now={() => NOW + PENDING_MS + 1} />);
  await act(async () => {});
  expect(keep).not.toHaveBeenCalled();
  expect(loadPending()).toEqual([]);
});

// TASK-557 part B: no minute's try for a phone with nothing queued, nor
// behind another app; back in front, a day still queued goes at once.

test("with nothing queued no timer waits, and a day queued arms it", async () => {
  const keep = jest.fn(async () => "later");
  await render(<App keep={keep} />);
  await act(async () => {});
  expect(retryTimers()).toBe(0);
  // The gear written letter by letter arms nothing.
  await act(async () => {
    saveSnow("powder");
  });
  expect(retryTimers()).toBe(0);
  await act(async () => {
    queueSkiDay(runAt(NOW - 1000), NOW);
  });
  expect(keep).toHaveBeenCalledTimes(1);
  expect(retryTimers()).toBe(1);
  await act(async () => {
    jest.advanceTimersByTime(RETRY_MS);
  });
  expect(keep).toHaveBeenCalledTimes(2);
});

test("the timer stops once the last day leaves the phone", async () => {
  saveSnow("icy");
  queueSkiDay(runAt(NOW - 1000), NOW);
  const keep = jest.fn().mockResolvedValueOnce("later").mockResolvedValueOnce("sent");
  await render(<App keep={keep} />);
  await act(async () => {});
  expect(retryTimers()).toBe(1);
  await act(async () => {
    jest.advanceTimersByTime(RETRY_MS);
  });
  expect(keep).toHaveBeenCalledTimes(2);
  expect(loadPending()).toEqual([]);
  expect(retryTimers()).toBe(0);
});

test("behind another app nothing is tried; back in front, at once", async () => {
  saveSnow("icy");
  queueSkiDay(runAt(NOW - 1000), NOW);
  const keep = jest.fn(async () => "later");
  await render(<App keep={keep} />);
  await act(async () => {});
  expect(keep).toHaveBeenCalledTimes(1);
  await goTo("background");
  expect(retryTimers()).toBe(0);
  await act(async () => {
    jest.advanceTimersByTime(RETRY_MS * 3);
  });
  expect(keep).toHaveBeenCalledTimes(1);
  await goTo("active");
  expect(keep).toHaveBeenCalledTimes(2);
  expect(retryTimers()).toBe(1);
});
