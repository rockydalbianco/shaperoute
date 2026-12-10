import liveMap from "@shaperoute/shared-types/fixtures/live-map.json";
import { LIVE_MAP_VIEWS_PER_MINUTE_MAX } from "@shaperoute/shared-types";
import { act, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import type { LiveMapApi, LiveMapBox } from "./liveMapApi";
import {
  FAILED_MOST,
  MOVE_GAP_MS,
  REST_MOST_MS,
  useLiveMap,
  VIEW_EVERY_MS,
} from "./useLiveMap";

// The Live map asks who is in the box on screen (TASK-592 part D): when the
// map shows, when it stops elsewhere, every VIEW_EVERY_MS on screen; never
// behind another app, never more often than the API allows, and nothing at
// all while the Live map is off. The clock is the test's.

const TRENTO: LiveMapBox = { south: 46.03, west: 11.08, north: 46.1, east: 11.16 };
const LEVICO: LiveMapBox = { south: 45.98, west: 11.27, north: 46.03, east: 11.34 };
const CALDONAZZO: LiveMapBox = { south: 45.97, west: 11.22, north: 46.02, east: 11.29 };

let listeners: ((next: AppStateStatus) => void)[] = [];
function goTo(next: AppStateStatus) {
  return act(async () => listeners.forEach((listener) => listener(next)));
}
function wait(ms: number) {
  return act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

type Answer = { status: number; body: unknown; headers?: Record<string, string> };
const OK: Answer = { status: 200, body: liveMap };
const DOWN: Answer = { status: 503, body: null };
function tooMany(seconds: string): Answer {
  return {
    status: 429,
    body: {
      error: {
        code: "too_many_requests",
        message: "…",
        suggested_distance_m: null,
        reason: null,
      },
    },
    headers: { "Retry-After": seconds },
  };
}

function api(answer: () => Answer = () => OK) {
  const fetchFn = jest.fn(async (_input: string, _init?: RequestInit) => {
    const { status, body, headers } = answer();
    return Response.json(body, { status, headers });
  });
  const options: LiveMapApi = {
    baseUrl: "http://api",
    token: "t",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
  return { fetchFn, options };
}

function urls(fetchFn: jest.Mock): string[] {
  return fetchFn.mock.calls.map(([url]) => String(url));
}

beforeEach(() => {
  jest.useFakeTimers();
  listeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    listeners.push(listener as (next: AppStateStatus) => void);
    return {
      remove: () => {
        listeners = listeners.filter((other) => other !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("with the Live map off nothing is asked, whatever the map does", async () => {
  const { fetchFn, options } = api();
  // As the app has it: the switch is off.
  const map = await renderHook(
    ({ box }: { box: LiveMapBox | null }) => useLiveMap(options, box),
    { initialProps: { box: TRENTO } },
  );
  await wait(VIEW_EVERY_MS * 3);
  await map.rerender({ box: LEVICO });
  await wait(VIEW_EVERY_MS * 3);
  await goTo("background");
  await goTo("active");
  expect(fetchFn).not.toHaveBeenCalled();
  expect(listeners).toHaveLength(0);
  expect(map.result.current).toEqual({
    dots: [],
    more: false,
    stale: false,
    answered: false,
  });
});

test("on, the map asks for its box when it shows and every VIEW_EVERY_MS", async () => {
  const { fetchFn, options } = api();
  const { result } = await renderHook(() => useLiveMap(options, TRENTO, true));
  await wait(0);
  expect(urls(fetchFn)).toEqual([
    "http://api/live-map?south=46.03&west=11.08&north=46.1&east=11.16",
  ]);
  expect(result.current.dots.map((dot) => dot.person.username)).toEqual([
    "Ada_runs",
    "grace_h",
  ]);
  expect(result.current).toMatchObject({ more: false, stale: false });
  await wait(VIEW_EVERY_MS);
  await wait(VIEW_EVERY_MS);
  expect(fetchFn).toHaveBeenCalledTimes(3);
});

test("before the map told a box nothing is asked; then at once", async () => {
  const { fetchFn, options } = api();
  const map = await renderHook(
    ({ box }: { box: LiveMapBox | null }) => useLiveMap(options, box, true),
    { initialProps: { box: null as LiveMapBox | null } },
  );
  await wait(VIEW_EVERY_MS * 2);
  expect(fetchFn).not.toHaveBeenCalled();
  // Nobody shown, and nothing known yet about who is out.
  expect(map.result.current).toEqual({
    dots: [],
    more: false,
    stale: false,
    answered: false,
  });
  await map.rerender({ box: TRENTO });
  await wait(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(map.result.current.answered).toBe(true);
});

test("a map that keeps moving asks once per gap, with the last box", async () => {
  const { fetchFn, options } = api();
  const map = await renderHook(
    ({ box }: { box: LiveMapBox | null }) => useLiveMap(options, box, true),
    { initialProps: { box: TRENTO as LiveMapBox | null } },
  );
  await wait(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await map.rerender({ box: CALDONAZZO });
  await map.rerender({ box: LEVICO });
  await wait(MOVE_GAP_MS - 1);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await wait(1);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(urls(fetchFn)[1]).toContain("south=45.98&west=11.27");
  // Still: nothing more until the round.
  await wait(MOVE_GAP_MS * 2);
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("a finger that never stops stays under the API's limit", async () => {
  const { fetchFn, options } = api();
  const map = await renderHook(
    ({ box }: { box: LiveMapBox | null }) => useLiveMap(options, box, true),
    { initialProps: { box: TRENTO as LiveMapBox | null } },
  );
  // A minute of a map that stops on a new box twice a second.
  for (let step = 1; step <= 120; step += 1) {
    await map.rerender({ box: { ...TRENTO, east: TRENTO.east + step * 0.001 } });
    await wait(500);
  }
  expect(fetchFn.mock.calls.length).toBeGreaterThan(10);
  expect(fetchFn.mock.calls.length).toBeLessThanOrEqual(LIVE_MAP_VIEWS_PER_MINUTE_MAX);
});

test("behind another app nothing is asked; back, at once and on time again", async () => {
  const { fetchFn, options } = api();
  await renderHook(() => useLiveMap(options, TRENTO, true));
  await wait(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);

  await goTo("background");
  await wait(VIEW_EVERY_MS * 5);
  expect(fetchFn).toHaveBeenCalledTimes(1);

  await goTo("active");
  expect(fetchFn).toHaveBeenCalledTimes(2);
  await wait(VIEW_EVERY_MS);
  expect(fetchFn).toHaveBeenCalledTimes(3);
});

test("a closed map asks nothing, listens no more and holds nobody", async () => {
  const { fetchFn, options } = api();
  const map = await renderHook(
    ({ open }: { open: boolean }) => useLiveMap(open ? options : null, TRENTO, true),
    { initialProps: { open: true } },
  );
  await wait(0);
  expect(map.result.current.dots).toHaveLength(2);
  expect(listeners).toHaveLength(1);

  await map.rerender({ open: false });
  expect(map.result.current).toEqual({
    dots: [],
    more: false,
    stale: false,
    answered: false,
  });
  expect(listeners).toHaveLength(0);
  await wait(VIEW_EVERY_MS * 2);
  expect(fetchFn).toHaveBeenCalledTimes(1);

  await map.unmount();
  await wait(VIEW_EVERY_MS * 2);
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("a request gone wrong keeps the dots once, then takes them away", async () => {
  let answer = OK;
  const { options } = api(() => answer);
  const { result } = await renderHook(() => useLiveMap(options, TRENTO, true));
  await wait(0);
  expect(result.current).toMatchObject({ stale: false });
  expect(result.current.dots).toHaveLength(2);

  answer = DOWN;
  await wait(VIEW_EVERY_MS);
  expect(result.current.stale).toBe(true);
  expect(result.current.dots).toHaveLength(2);
  for (let round = 1; round < FAILED_MOST; round += 1) {
    await wait(VIEW_EVERY_MS);
  }
  expect(result.current).toEqual({
    dots: [],
    more: false,
    stale: true,
    answered: true,
  });

  answer = OK;
  await wait(VIEW_EVERY_MS);
  expect(result.current.stale).toBe(false);
  expect(result.current.dots).toHaveLength(2);
});

test("told to wait, the map asks nothing until then, whatever it does", async () => {
  let answer = OK;
  const { fetchFn, options } = api(() => answer);
  const { result, rerender } = await renderHook(
    ({ box }: { box: LiveMapBox }) => useLiveMap(options, box, true),
    { initialProps: { box: TRENTO } },
  );
  await wait(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);

  // Too many requests: 20 s, less than a round. The dots stay, a little old.
  answer = tooMany("20");
  await rerender({ box: LEVICO });
  await wait(MOVE_GAP_MS);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(result.current.stale).toBe(true);
  expect(result.current.dots).toHaveLength(2);
  // The map moves, the app goes and comes back: nothing is asked.
  answer = OK;
  await rerender({ box: CALDONAZZO });
  await wait(MOVE_GAP_MS);
  await goTo("background");
  await goTo("active");
  // Twenty seconds from the answer that said so.
  await wait(20_000 - MOVE_GAP_MS - 1);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  // The wait is over: at once, for the box the map shows now.
  await wait(1);
  expect(fetchFn).toHaveBeenCalledTimes(3);
  expect(urls(fetchFn)[2]).toContain(`south=${CALDONAZZO.south}`);
  expect(result.current.stale).toBe(false);
  expect(result.current.dots).toHaveLength(2);
});

test("a wait longer than a round takes the dots away, and ends", async () => {
  let answer = OK;
  const { fetchFn, options } = api(() => answer);
  const { result } = await renderHook(() => useLiveMap(options, TRENTO, true));
  await wait(0);
  expect(result.current.dots).toHaveLength(2);

  const seconds = (VIEW_EVERY_MS * 2) / 1000;
  answer = tooMany(String(seconds));
  await wait(VIEW_EVERY_MS);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(result.current).toEqual({
    dots: [],
    more: false,
    stale: true,
    answered: true,
  });
  answer = OK;
  await wait(VIEW_EVERY_MS * 2 - 1);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  await wait(1);
  expect(fetchFn).toHaveBeenCalledTimes(3);
  expect(result.current.dots).toHaveLength(2);
});

test("a wait out of all measure is cut, and none is left behind a closed map", async () => {
  let answer = tooMany("86400");
  const { fetchFn, options } = api(() => answer);
  const map = await renderHook(() => useLiveMap(options, TRENTO, true));
  await wait(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  answer = OK;
  await wait(REST_MOST_MS - 1);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await wait(1);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(map.result.current.dots).toHaveLength(2);

  // Closed while waiting: the wait goes with the map.
  answer = tooMany("20");
  await wait(VIEW_EVERY_MS);
  const asked = fetchFn.mock.calls.length;
  await map.unmount();
  answer = OK;
  await wait(REST_MOST_MS);
  expect(fetchFn).toHaveBeenCalledTimes(asked);
});

test("somebody doing a sport the app does not know is left out, alone", async () => {
  const [first, second] = liveMap.dots;
  const { options } = api(() => ({
    status: 200,
    body: { dots: [first, { ...second, activity: "teleporting" }], more: false },
  }));
  const { result } = await renderHook(() => useLiveMap(options, TRENTO, true));
  await wait(0);
  expect(result.current).toEqual({
    dots: [first],
    more: false,
    stale: false,
    answered: true,
  });
});

test("an answer that is not the API's draws nobody", async () => {
  const { options } = api(() => ({
    status: 200,
    body: { dots: [{ ...liveMap.dots[0], lat: "46.07" }], more: false },
  }));
  const { result } = await renderHook(() => useLiveMap(options, TRENTO, true));
  await wait(0);
  expect(result.current.dots).toEqual([]);
  expect(result.current.stale).toBe(true);
});
