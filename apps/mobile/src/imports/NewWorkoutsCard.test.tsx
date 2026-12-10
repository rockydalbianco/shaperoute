import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { AppState } from "react-native";

import {
  ActivitiesContext,
  type ActivitiesDoor,
  useActivitiesDoor,
} from "../activities/activitiesDoor";
import { saveOutbox, type Waiting } from "../activities/outbox";
import { loadNotNow, saveNotNow } from "../health/newWorkouts";
import type { HealthRoutes, RouteWorkout } from "../health/workoutRoutes";
import { NewWorkoutsCard } from "./NewWorkoutsCard";

// «New from your watch» (TASK-598 part B): the card at the top of the Feed
// that proposes the workouts of other apps not yet in MuW. A fixed clock:
// no test reads the real one.

// The phone's documents folder, in memory, as introSeen.test.ts has it.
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
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

beforeEach(() => {
  disk.files.clear();
});

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 9, 18, 0);
const now = () => NOW;

function workout(id: string, startMs: number): RouteWorkout {
  return {
    id,
    startMs,
    endMs: startMs + HOUR,
    metres: 250,
    sourceName: "COROS",
    sport: "running",
    hasRoute: true,
  };
}

function reader(
  workouts: RouteWorkout[],
): HealthRoutes & { workouts: jest.Mock; track: jest.Mock } {
  return {
    ask: jest.fn(async () => {}),
    workouts: jest.fn(async () => workouts),
    track: jest.fn(async (id: string) => {
      const start = workouts.find((w) => w.id === id)?.startMs ?? NOW;
      return {
        points: Array.from({ length: 4 }, (_, i) => ({
          point: [46.01 + i * 0.0005, 11.3] as [number, number],
          timeMs: start + i * 10_000,
        })),
        sport: "running" as const,
      };
    }),
  };
}

async function show(
  routes: HealthRoutes | null,
  door: Partial<ActivitiesDoor> = {},
  active = true,
  onAdded?: () => void,
) {
  function WithDoor({ on }: { on: boolean }) {
    const nothing = useActivitiesDoor();
    return (
      <ActivitiesContext.Provider
        value={{
          ...nothing,
          signedIn: true,
          recordImported: () => true,
          owner: 7,
          list: [],
          status: "ready",
          more: false,
          ...door,
        }}
      >
        <NewWorkoutsCard active={on} routes={routes} now={now} onAdded={onAdded} />
      </ActivitiesContext.Provider>
    );
  }
  const view = await render(<WithDoor on={active} />);
  return { rerender: (on: boolean) => view.rerender(<WithDoor on={on} />) };
}

test("one new workout: the card in the singular, with «Add» and «Not now»", async () => {
  await show(reader([workout("coros", NOW - HOUR)]));
  expect(await screen.findByTestId("new-workouts-card")).toBeTruthy();
  expect(screen.getByText("New from your watch")).toBeTruthy();
  expect(
    screen.getByText("1 workout with a route in Apple Health. Add it to MuW?"),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Add" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Not now" })).toBeTruthy();
});

test("two: the plural", async () => {
  await show(reader([workout("a", NOW - HOUR), workout("b", NOW - 2 * HOUR)]));
  expect(
    await screen.findByText(
      "2 workouts with a route in Apple Health. Add them to MuW?",
    ),
  ).toBeTruthy();
});

test("without a reader (the switch off, Android) there is no card and nothing is read", async () => {
  await show(null);
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
  expect(screen.toJSON()).toBeNull();
});

test("nothing is read while the Feed is not on the screen", async () => {
  const routes = reader([workout("coros", NOW - HOUR)]);
  const { rerender } = await show(routes, {}, false);
  expect(routes.workouts).not.toHaveBeenCalled();
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
  await rerender(true);
  expect(await screen.findByTestId("new-workouts-card")).toBeTruthy();
  // Only the workouts of the last days are asked for.
  expect(routes.workouts).toHaveBeenCalledWith(NOW, NOW - 7 * 24 * HOUR);
});

test("nothing is asked: the card never opens Apple Health's sheet", async () => {
  const routes = reader([workout("coros", NOW - HOUR)]);
  await show(routes);
  await screen.findByTestId("new-workouts-card");
  expect(routes.ask).not.toHaveBeenCalled();
});

test("a workout already in MuW, the same outing in «My activities», is no card", async () => {
  const run = {
    id: "muw-run",
    started_at: new Date(NOW - HOUR + 60_000).toISOString(),
    duration_s: 58 * 60,
  } as ActivitiesDoor["list"][number];
  const routes = reader([workout("coros", NOW - HOUR)]);
  await show(routes, { list: [run] });
  await waitFor(() => expect(routes.workouts).toHaveBeenCalled());
  await act(async () => {});
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
  // Told by its time alone: its track is not even asked for.
  expect(routes.track).not.toHaveBeenCalled();
});

test("nothing leaves the phone: no request to the API, no key in the logs", async () => {
  // TASK-598 part F (the scan of 2026-12-10): the card used to ask
  // GET /activities/{key} for each workout it read.
  const fetchSpy = jest.spyOn(globalThis, "fetch");
  const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
    jest.spyOn(console, level).mockImplementation(() => {}),
  );
  const alreadyKept = jest.fn(async () => false);
  try {
    await show(reader([workout("a", NOW - HOUR), workout("b", NOW - 3 * HOUR)]), {
      alreadyKept,
    });
    expect(await screen.findByTestId("new-workouts-card")).toBeTruthy();
    await act(async () => {
      for (const [, handler] of (AppState.addEventListener as jest.Mock).mock.calls) {
        handler("active");
      }
    });
    expect(fetchSpy.mock.calls.map(([url]) => String(url))).toEqual([]);
    expect(alreadyKept).not.toHaveBeenCalled();
    for (const log of logs) {
      expect(log).not.toHaveBeenCalled();
    }
  } finally {
    fetchSpy.mockRestore();
    for (const log of logs) {
      log.mockRestore();
    }
  }
});

test("«Not now» hides the card and keeps the newest start as its mark", async () => {
  const first = workout("first", NOW - 2 * HOUR);
  await show(reader([workout("older", NOW - 3 * HOUR), first]));
  await fireEvent.press(await screen.findByRole("button", { name: "Not now" }));
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
  expect(loadNotNow()).toBe(first.startMs);
});

test("after «Not now», the same workouts make no card at the next opening", async () => {
  const first = workout("first", NOW - 2 * HOUR);
  saveNotNow(first.startMs);
  const routes = reader([first]);
  await show(routes);
  await waitFor(() => expect(routes.workouts).toHaveBeenCalled());
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
});

test("after «Not now», a later workout brings the card back, for it alone", async () => {
  const first = workout("first", NOW - 2 * HOUR);
  saveNotNow(first.startMs);
  await show(reader([workout("later", NOW - HOUR), first]));
  expect(
    await screen.findByText("1 workout with a route in Apple Health. Add it to MuW?"),
  ).toBeTruthy();
});

test("back to the front, it looks again", async () => {
  const routes = reader([]);
  // React Native's own mock of AppState: the handlers given to it.
  const listen = AppState.addEventListener as unknown as jest.Mock;
  const before = listen.mock.calls.length;
  await show(routes);
  await waitFor(() => expect(routes.workouts).toHaveBeenCalledTimes(1));
  const handlers = listen.mock.calls
    .slice(before)
    .filter(([event]) => event === "change")
    .map(([, handler]) => handler as (state: string) => void);
  expect(handlers.length).toBeGreaterThan(0);
  await act(async () => {
    for (const handler of handlers) {
      handler("active");
    }
  });
  expect(routes.workouts).toHaveBeenCalledTimes(2);
});

test("«Add» opens the list of «From Apple Health»; «Save» keeps it and the Feed asks again", async () => {
  const recordImported = jest.fn(() => true);
  const onAdded = jest.fn();
  await show(reader([workout("coros", NOW - HOUR)]), { recordImported }, true, onAdded);
  await fireEvent.press(await screen.findByRole("button", { name: "Add" }));
  await fireEvent.press(await screen.findByTestId("health-workout-coros"));
  expect(await screen.findByTestId("imported-form")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  expect(recordImported).toHaveBeenCalledTimes(1);
  expect(onAdded).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByTestId("imported-form")).toBeNull());
});

// The review of #2270: the card waits for the account's list (S1), reads
// the outbox of the account only (S2), and remembers the runs it saw
// waiting, for the account only (N5). Never a request.

/** A run of `owner` waiting to be sent, over the time of `startMs`. */
function waitingRun(owner: number, startMs: number): Waiting {
  return {
    id: `muw-${owner}`,
    owner,
    request: {
      track: [
        { point: [46.0102, 11.3001], time_ms: startMs + 60_000, accuracy_m: 5 },
        { point: [46.012, 11.302], time_ms: startMs + HOUR - 60_000, accuracy_m: 5 },
      ],
      pauses: [],
      points: null,
      similarity: null,
      shape: null,
      word: null,
      style: null,
      title: null,
    },
  };
}

/** The card under a door the test moves: status, owner, list, more. */
async function underDoor(routes: HealthRoutes, door: Partial<ActivitiesDoor>) {
  const alreadyKept = jest.fn(async () => false);
  function WithDoor({ value }: { value: Partial<ActivitiesDoor> }) {
    const nothing = useActivitiesDoor();
    return (
      <ActivitiesContext.Provider
        value={{
          ...nothing,
          signedIn: true,
          recordImported: () => true,
          alreadyKept,
          owner: 7,
          list: [],
          status: "ready",
          more: false,
          ...value,
        }}
      >
        <NewWorkoutsCard active routes={routes} now={now} />
      </ActivitiesContext.Provider>
    );
  }
  const view = await render(<WithDoor value={door} />);
  return {
    alreadyKept,
    move: (value: Partial<ActivitiesDoor>) => view.rerender(<WithDoor value={value} />),
  };
}

let fetchSpy: jest.SpiedFunction<typeof fetch>;
beforeEach(() => {
  fetchSpy = jest.spyOn(globalThis, "fetch");
});
afterEach(() => {
  fetchSpy.mockRestore();
});

/** Nothing reached the network, nor the door's check by the API. */
function noRequest(alreadyKept: jest.Mock) {
  expect(fetchSpy.mock.calls.map(([url]) => String(url))).toEqual([]);
  expect(alreadyKept).not.toHaveBeenCalled();
}

test("the outbox of the account counts, another account's does not", async () => {
  const coros = workout("coros", NOW - 3 * HOUR);
  saveOutbox([waitingRun(7, coros.startMs)]);
  const mine = reader([coros]);
  const first = await underDoor(mine, { owner: 7 });
  await waitFor(() => expect(mine.workouts).toHaveBeenCalled());
  await act(async () => {});
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
  noRequest(first.alreadyKept);
});

test("a run of another account waiting on the phone hides nothing", async () => {
  const coros = workout("coros", NOW - 3 * HOUR);
  saveOutbox([waitingRun(7, coros.startMs)]);
  const { alreadyKept } = await underDoor(reader([coros]), { owner: 8 });
  expect(await screen.findByTestId("new-workouts-card")).toBeTruthy();
  noRequest(alreadyKept);
});

test("nothing is read until the list has come; then it looks", async () => {
  const routes = reader([workout("coros", NOW - HOUR)]);
  const { move, alreadyKept } = await underDoor(routes, { status: "loading" });
  await act(async () => {});
  expect(routes.workouts).not.toHaveBeenCalled();
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
  await move({ status: "ready" });
  expect(await screen.findByTestId("new-workouts-card")).toBeTruthy();
  noRequest(alreadyKept);
});

test("another account: the card goes, looks again, and forgets the runs seen waiting", async () => {
  const coros = workout("coros", NOW - 3 * HOUR);
  saveOutbox([waitingRun(7, coros.startMs)]);
  const routes = reader([coros]);
  const { move, alreadyKept } = await underDoor(routes, { owner: 7 });
  await waitFor(() => expect(routes.workouts).toHaveBeenCalledTimes(1));
  await act(async () => {});
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
  // The run of 7 is sent (it leaves the outbox); 8 signs in.
  saveOutbox([]);
  await move({ owner: 8, status: "loading" });
  await move({ owner: 8, status: "ready" });
  expect(await screen.findByTestId("new-workouts-card")).toBeTruthy();
  expect(routes.workouts).toHaveBeenCalledTimes(2);
  noRequest(alreadyKept);
});

test("a run seen waiting, sent since and not yet listed, is still no proposal", async () => {
  const coros = workout("coros", NOW - 3 * HOUR);
  saveOutbox([waitingRun(7, coros.startMs)]);
  const routes = reader([coros]);
  const { alreadyKept } = await underDoor(routes, { owner: 7 });
  await waitFor(() => expect(routes.workouts).toHaveBeenCalledTimes(1));
  // Sent: out of the outbox, the list not come again. Back to the front.
  saveOutbox([]);
  await act(async () => {
    for (const [, handler] of (AppState.addEventListener as jest.Mock).mock.calls) {
      handler("active");
    }
  });
  await waitFor(() => expect(routes.workouts.mock.calls.length).toBeGreaterThan(1));
  await act(async () => {});
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
  noRequest(alreadyKept);
});

test("with more runs than listed, a workout older than the oldest listed is no card", async () => {
  const routes = reader([workout("coros", NOW - 6 * HOUR)]);
  const recent = {
    id: "yoga",
    started_at: new Date(NOW - 2 * HOUR).toISOString(),
    duration_s: 1800,
  } as ActivitiesDoor["list"][number];
  const { alreadyKept } = await underDoor(routes, { list: [recent], more: true });
  await waitFor(() => expect(routes.workouts).toHaveBeenCalled());
  await act(async () => {});
  expect(screen.queryByTestId("new-workouts-card")).toBeNull();
  noRequest(alreadyKept);
});
