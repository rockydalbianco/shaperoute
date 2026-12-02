import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { type AnyRouteRequest, sameRequest } from "./useRouteRequest";

/** How long the choices of «Create» stay still before the route is asked
 * ahead (TASK-446, the user's choice of 2026-12-02). */
export const EARLY_ROUTE_DELAY_MS = 1_500;
/** At most this many routes asked ahead in one visit to «Create»: then
 * «Draw» asks, as before. */
export const EARLY_ROUTES_PER_VISIT = 5;

type Preparer = {
  prepare: (request: AnyRouteRequest) => boolean;
  stopPreparing: () => void;
  forgetPrepared: () => void;
};

/**
 * The route of «Create» asked before «Draw» (TASK-446, ADR-0367): once
 * shape, distance and start are chosen (`request`) and stay still for
 * `EARLY_ROUTE_DELAY_MS`, while «Create» is on screen (`active`) and the app
 * in front. Nothing shows: «Draw» finds it ready, or on its way. A change
 * drops the one on its way and waits again; the routes that came stay, to
 * go back to. Out of «Create», they are let go; with the app behind, the
 * one on its way stops. At most `EARLY_ROUTES_PER_VISIT` in one visit.
 *
 * Only once the user has changed shape, distance or start in this visit
 * (the user's choice of 2026-12-02): «Create» opens with all three already
 * chosen, and the route of every opening of the app is not asked for
 * nothing. A request that only becomes whole (the position found) is no
 * change of the user's.
 */
export function useEarlyRoute(
  request: AnyRouteRequest | null,
  active: boolean,
  { prepare, stopPreparing, forgetPrepared }: Preparer,
): void {
  // The request as it was: a new object with the same values is no change.
  const [still, setStill] = useState(request);
  const changed =
    request === null || still === null
      ? request !== still
      : !sameRequest(still, request);
  // Whether the user changed the request in this visit to «Create».
  const [touched, setTouched] = useState(false);
  const [visiting, setVisiting] = useState(active);
  if (active !== visiting) {
    setVisiting(active);
    if (!active) {
      setTouched(false);
    }
  }
  if (changed) {
    setStill(request);
    if (active && request !== null && still !== null) {
      setTouched(true);
    }
  }
  // How many asked in this visit to «Create».
  const asked = useRef(0);
  const inFront = useInFront();

  useEffect(() => {
    if (!active) {
      asked.current = 0;
      forgetPrepared();
    }
  }, [active, forgetPrepared]);

  useEffect(() => {
    if (!active || !inFront) {
      stopPreparing();
      return;
    }
    // Changed, or nothing to ask yet: the one on its way is not wanted.
    stopPreparing();
    if (!touched || still === null || asked.current >= EARLY_ROUTES_PER_VISIT) {
      return;
    }
    const timer = setTimeout(() => {
      if (prepare(still)) {
        asked.current += 1;
      }
    }, EARLY_ROUTE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [active, inFront, touched, still, prepare, stopPreparing]);
}

/** Whether the app is in front. */
function useInFront(): boolean {
  const [inFront, setInFront] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      setInFront(next === "active");
    });
    return () => subscription.remove();
  }, []);
  return inFront;
}
