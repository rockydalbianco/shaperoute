import { useSyncExternalStore } from "react";

import type { HeadingUpMap } from "../map/useHeadingUpMap";
import type { FreeRunState } from "./useFreeRun";
import type { NavigationState } from "./useNavigation";

/**
 * What a run being recorded changes many times a second (TASK-504): its
 * state with or without a route, a new one with each GPS fix, and the
 * map's turn, which on the run's «Compass» page follows the phone's
 * compass. Kept here, outside the app's root, so a fix or a reading draws
 * again only what shows it (the map, the run's card and banner, the north
 * arrow), each reading what it needs with `useLiveRun`. Written only by
 * the drivers of `LiveRunDrivers`, which call the run's hooks.
 */
export type LiveRun = {
  /** The run without a route (`useFreeRun`). */
  free: FreeRunState;
  /** The run along a route (`useNavigation`). */
  navigation: NavigationState;
  /** The map's turn, as its drawing and on «Compass» as the compass
   * (`useTurnedMap`, `useHeadingUpMap`): on the map and its arrow. */
  mapTurn: HeadingUpMap;
};

/** No run, and the map north up, before any driver says otherwise: never
 * on the screen, as the drivers say it before the first frame. */
export const NO_LIVE_RUN: LiveRun = {
  free: { status: "starting" },
  navigation: { status: "starting" },
  mapTurn: {
    bearing: 0,
    turn: null,
    onTurned: () => {},
    shown: 0,
    arrow: false,
    onArrow: () => {},
    compass: false,
    northUp: false,
    facing: null,
  },
};

let current: LiveRun = NO_LIVE_RUN;
const listeners = new Set<() => void>();

/** The run as it is now: for whoever needs it once, not to be drawn. */
export function liveRun(): LiveRun {
  return current;
}

/** Tells the readers of `part` that it changed; nobody when every value
 * in it is the one there already. */
export function publishLiveRun(part: Partial<LiveRun>): void {
  const keys = Object.keys(part) as (keyof LiveRun)[];
  if (keys.every((key) => Object.is(part[key], current[key]))) {
    return;
  }
  current = { ...current, ...part };
  for (const listener of [...listeners]) {
    listener();
  }
}

/** Calls `listener` after each change, until the returned function. */
export function subscribeLiveRun(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * What `select` takes of the run, drawn again only when that changes
 * (compared with `Object.is`). `select` must hand back a value of the run
 * as it is, or a plain number, string or boolean: a new object or list made
 * at each call would draw for ever. Work out the rest from it with
 * `useMemo`.
 */
export function useLiveRun<T>(select: (run: LiveRun) => T): T {
  return useSyncExternalStore(subscribeLiveRun, () => select(current));
}
