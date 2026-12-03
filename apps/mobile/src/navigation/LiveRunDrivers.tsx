import type { Direction, LatLon } from "@shaperoute/shared-types";
import { useLayoutEffect, useMemo, useRef } from "react";

import { useTurnedMap } from "../map/turnedMap";
import { type HeadingUpMap, useHeadingUpMap } from "../map/useHeadingUpMap";
import { liveRun, NO_LIVE_RUN, publishLiveRun, useLiveRun } from "./liveRun";
import { headingDeg } from "./runStats";
import { trackOf, useFreeRun } from "./useFreeRun";
import { trackOfNavigation, useNavigation } from "./useNavigation";

/*
 * The drivers of a run (TASK-504): each calls one of the run's hooks, as
 * the app's root did, and draws nothing. A GPS fix, or a reading of the
 * compass, draws again the driver alone, which tells `liveRun`; what shows
 * the run reads it there (`LiveRunViews`). Mounted once with the app, so
 * the hooks keep their state as they did in the root.
 */

/** The run without a route, recorded while `active` (`useFreeRun`). */
export function FreeRunDriver({ active }: { active: boolean }): null {
  const free = useFreeRun(active);
  useLayoutEffect(() => {
    publishLiveRun({ free });
  }, [free]);
  // Gone with the app: the next one starts from no run.
  useLayoutEffect(
    () => () => {
      publishLiveRun({ free: NO_LIVE_RUN.free });
    },
    [],
  );
  return null;
}

/** The run along `points`, followed while `active` (`useNavigation`, with
 * its arguments as they are). */
export function NavigationDriver({
  points,
  directions,
  active,
  similarity,
  options,
}: {
  points: LatLon[] | null;
  directions: Direction[];
  active: boolean;
  similarity?: number;
  options?: Parameters<typeof useNavigation>[4];
}): null {
  const navigation = useNavigation(points, directions, active, similarity, options);
  useLayoutEffect(() => {
    publishLiveRun({ navigation });
  }, [navigation]);
  useLayoutEffect(
    () => () => {
      publishLiveRun({ navigation: NO_LIVE_RUN.navigation });
    },
    [],
  );
  return null;
}

/**
 * The map's turn (`useTurnedMap`) as the drawing on it asks
 * (`rotationDeg`), and during a run as the phone points on «Compass»
 * (`useHeadingUpMap`): `navigating` takes the run along a route for where
 * the runner is heading, else the run without one, as the root did; `on`
 * while either is on the screen.
 */
export function MapTurnDriver({
  rotationDeg,
  on,
  navigating,
}: {
  rotationDeg: number | null | undefined;
  on: boolean;
  navigating: boolean;
}): null {
  const turned = useTurnedMap(rotationDeg);
  const track = useLiveRun((run) =>
    navigating ? trackOfNavigation(run.navigation) : trackOf(run.free),
  );
  const heading = useMemo(() => headingDeg(track), [track]);
  const mapTurn = useHeadingUpMap(turned, {
    on,
    trackDeg: heading,
    lastFixMs: track.fixes[track.fixes.length - 1]?.timeMs ?? null,
  });
  // A new object at each draw, the same turn most of the time: told only
  // when something in it changed, so the arrow is not drawn for nothing.
  const told = useRef<HeadingUpMap | null>(null);
  useLayoutEffect(() => {
    if (told.current === null || !sameTurn(told.current, mapTurn)) {
      told.current = mapTurn;
      publishLiveRun({ mapTurn });
    } else if (liveRun().mapTurn !== told.current) {
      // Told again after the app reset it.
      publishLiveRun({ mapTurn: told.current });
    }
  });
  useLayoutEffect(
    () => () => {
      publishLiveRun({ mapTurn: NO_LIVE_RUN.mapTurn });
    },
    [],
  );
  return null;
}

/** Whether `a` and `b` say the same of the map, field by field. */
function sameTurn(a: HeadingUpMap, b: HeadingUpMap): boolean {
  const keys = Object.keys(b) as (keyof HeadingUpMap)[];
  return (
    keys.length === Object.keys(a).length &&
    keys.every((key) => Object.is(a[key], b[key]))
  );
}
