import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";

/**
 * Whether the launch animation has played and the app's first page shows
 * (TASK-306): what the app does ahead of the user waits for it, so that the
 * heart is drawn smoothly. Once in a run of the app: «Try again» after an
 * error does not play the animation again.
 */
let shown = false;
// Whether the launch animation started (TASK-536): without it, as in the
// tests of the app, nothing waits for it.
let introOn = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The animation is over: the first page shows. */
export function markFirstPage(): void {
  if (!shown) {
    shown = true;
    listeners.forEach((listener) => listener());
  }
}

/** The launch animation starts (Root): the map behind another page waits
 * for its end (TASK-536). */
export function introStarts(): void {
  introOn = true;
}

export function firstPageShown(): boolean {
  return shown;
}

export function useFirstPageShown(): boolean {
  return useSyncExternalStore(subscribe, firstPageShown);
}

/**
 * Whether the map behind another page still waits for the end of the
 * launch animation (TASK-536): under the animation, building it held the
 * app for most of a second.
 */
export function useMapWaits(): boolean {
  const first = useFirstPageShown();
  return introOn && !first;
}

/** For tests: as when the app has just opened, before the animation. */
export function forgetFirstPage(): void {
  shown = false;
  introOn = false;
  listeners.forEach((listener) => listener());
}

/**
 * Whether the app may work ahead of the user now: the first page shows,
 * the app is in front (or only behind a panel of the system, as
 * aheadExamples.ts has it), and it is not `busy` (a run, the navigation).
 */
export function useMayWorkAhead(busy: boolean): boolean {
  const first = useFirstPageShown();
  const [front, setFront] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      setFront(next !== "background");
    });
    return () => subscription.remove();
  }, []);
  return first && front && !busy;
}
