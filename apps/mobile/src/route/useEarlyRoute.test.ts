import type { RouteRequest } from "@shaperoute/shared-types";
import request from "@shaperoute/shared-types/fixtures/route-request.json";
import { act, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import {
  EARLY_ROUTE_DELAY_MS,
  EARLY_ROUTES_PER_VISIT,
  useEarlyRoute,
} from "./useEarlyRoute";
import type { AnyRouteRequest } from "./useRouteRequest";

// The route of «Create» asked before «Draw» (TASK-446, ADR-0367).

const REQUEST = request as RouteRequest;
const km = (n: number): RouteRequest => ({ ...REQUEST, distance_m: n * 1000 });

let appStateListener: ((state: AppStateStatus) => void) | null = null;

beforeEach(() => {
  jest.useFakeTimers();
  appStateListener = null;
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appStateListener = listener as (state: AppStateStatus) => void;
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

type Props = { request: AnyRouteRequest | null; active: boolean };

async function early(
  first: Props,
  prepare = jest.fn((_asked: AnyRouteRequest) => true),
) {
  const preparer = {
    prepare,
    stopPreparing: jest.fn(),
    forgetPrepared: jest.fn(),
  };
  const hook = await renderHook(
    (props: Props) => useEarlyRoute(props.request, props.active, preparer),
    {
      initialProps: first,
    },
  );
  return { ...hook, ...preparer };
}

async function wait(ms: number) {
  await act(() => jest.advanceTimersByTimeAsync(ms));
}

/** «Create» opened on 4 km, then changed by the user to `request`. */
async function changed(request: AnyRouteRequest, prepare?: jest.Mock) {
  const hook = await early({ request: km(4), active: true }, prepare);
  await hook.rerender({ request, active: true });
  return hook;
}

test("the request «Create» opens with is not asked ahead", async () => {
  const { prepare } = await early({ request: km(5), active: true });
  await wait(EARLY_ROUTE_DELAY_MS * 3);
  expect(prepare).not.toHaveBeenCalled();
});

test("a request that only becomes whole is no change of the user's", async () => {
  const { prepare, rerender } = await early({ request: null, active: true });
  // The position found: the request is whole, nobody changed it.
  await rerender({ request: km(5), active: true });
  await wait(EARLY_ROUTE_DELAY_MS * 3);
  expect(prepare).not.toHaveBeenCalled();
});

test("once changed, asked when the choices stay still for the delay, not before", async () => {
  const { prepare } = await changed(km(5));
  await wait(EARLY_ROUTE_DELAY_MS - 1);
  expect(prepare).not.toHaveBeenCalled();
  await wait(1);
  expect(prepare).toHaveBeenCalledTimes(1);
  expect(prepare).toHaveBeenCalledWith(km(5));
});

test("a change drops the one on its way and waits again", async () => {
  const { prepare, stopPreparing, rerender } = await changed(km(5));
  await wait(EARLY_ROUTE_DELAY_MS);
  const stopsBefore = stopPreparing.mock.calls.length;
  await rerender({ request: km(6), active: true });
  expect(stopPreparing.mock.calls.length).toBe(stopsBefore + 1);
  await wait(EARLY_ROUTE_DELAY_MS - 1);
  await rerender({ request: km(7), active: true });
  await wait(EARLY_ROUTE_DELAY_MS);
  // 6 km never stayed still long enough.
  expect(prepare.mock.calls.map(([asked]) => asked.distance_m)).toEqual([5000, 7000]);
});

test("the same values in a new object are no change", async () => {
  const { prepare, stopPreparing, rerender } = await changed(km(5));
  await wait(EARLY_ROUTE_DELAY_MS);
  const stops = stopPreparing.mock.calls.length;
  await rerender({ request: km(5), active: true });
  await wait(EARLY_ROUTE_DELAY_MS);
  expect(prepare).toHaveBeenCalledTimes(1);
  expect(stopPreparing.mock.calls.length).toBe(stops);
});

test("nothing to ask until shape, distance and start are chosen", async () => {
  const { prepare, rerender } = await changed(km(5));
  await rerender({ request: null, active: true });
  await wait(EARLY_ROUTE_DELAY_MS * 2);
  expect(prepare).not.toHaveBeenCalled();
});

test("out of «Create» nothing is asked, and what was prepared is let go", async () => {
  const { prepare, forgetPrepared, rerender } = await early({
    request: km(5),
    active: false,
  });
  await rerender({ request: km(6), active: false });
  await wait(EARLY_ROUTE_DELAY_MS * 2);
  expect(prepare).not.toHaveBeenCalled();
  // A change out of «Create» is not one made in it.
  await rerender({ request: km(6), active: true });
  await wait(EARLY_ROUTE_DELAY_MS);
  expect(prepare).not.toHaveBeenCalled();
  await rerender({ request: km(7), active: true });
  await wait(EARLY_ROUTE_DELAY_MS);
  expect(prepare).toHaveBeenCalledTimes(1);
  const forgets = forgetPrepared.mock.calls.length;
  await rerender({ request: km(7), active: false });
  expect(forgetPrepared.mock.calls.length).toBe(forgets + 1);
});

test("a new visit asks nothing until a new change", async () => {
  const { prepare, rerender } = await changed(km(5));
  await wait(EARLY_ROUTE_DELAY_MS);
  expect(prepare).toHaveBeenCalledTimes(1);
  await rerender({ request: km(5), active: false });
  await rerender({ request: km(5), active: true });
  await wait(EARLY_ROUTE_DELAY_MS * 2);
  expect(prepare).toHaveBeenCalledTimes(1);
});

test("at most five in one visit; a new visit counts again", async () => {
  const { prepare, rerender } = await early({ request: km(1), active: true });
  for (let n = 2; n <= EARLY_ROUTES_PER_VISIT + 3; n += 1) {
    await rerender({ request: km(n), active: true });
    await wait(EARLY_ROUTE_DELAY_MS);
  }
  expect(prepare).toHaveBeenCalledTimes(EARLY_ROUTES_PER_VISIT);
  await rerender({ request: km(20), active: false });
  await rerender({ request: km(20), active: true });
  await rerender({ request: km(21), active: true });
  await wait(EARLY_ROUTE_DELAY_MS);
  expect(prepare).toHaveBeenCalledTimes(EARLY_ROUTES_PER_VISIT + 1);
});

test("a route already kept is not counted", async () => {
  const prepare = jest.fn((_asked: AnyRouteRequest) => false);
  const { rerender } = await early({ request: km(1), active: true }, prepare);
  for (let n = 2; n <= EARLY_ROUTES_PER_VISIT + 3; n += 1) {
    await rerender({ request: km(n), active: true });
    await wait(EARLY_ROUTE_DELAY_MS);
  }
  expect(prepare).toHaveBeenCalledTimes(EARLY_ROUTES_PER_VISIT + 2);
});

test("with the app behind, the one on its way stops; back in front, it is asked again", async () => {
  const { prepare, stopPreparing } = await changed(km(5));
  await wait(EARLY_ROUTE_DELAY_MS);
  const stops = stopPreparing.mock.calls.length;
  await act(async () => appStateListener?.("background"));
  expect(stopPreparing.mock.calls.length).toBe(stops + 1);
  await wait(EARLY_ROUTE_DELAY_MS);
  expect(prepare).toHaveBeenCalledTimes(1);
  await act(async () => appStateListener?.("active"));
  await wait(EARLY_ROUTE_DELAY_MS);
  expect(prepare).toHaveBeenCalledTimes(2);
});
