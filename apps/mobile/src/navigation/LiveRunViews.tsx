import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import type { Activity, LatLon } from "@shaperoute/shared-types";
import { type ComponentProps, useMemo } from "react";

import { t } from "../i18n";
import { MapView } from "../map/MapView";
import { NorthArrow } from "../map/NorthArrow";
import type { HeadingUpMap } from "../map/useHeadingUpMap";
import { FreeRunBanner, FreeRunCard } from "../screens/FreeRunScreen";
import { NavigationBanner, NavigationCard } from "../screens/NavigateScreen";
import { useLiveRun } from "./liveRun";
import { headingDeg } from "./runStats";
import { trackOf } from "./useFreeRun";
import { trackOfNavigation } from "./useNavigation";

/*
 * What shows a run being recorded, reading it from `liveRun` (TASK-504):
 * the same components with the same props the app's root gave them, drawn
 * again with each fix by themselves, the root not.
 */

/** The map's props that follow the run and the compass. */
type LiveMapProps =
  "track" | "following" | "heading" | "facing" | "progress" | "turn" | "onTurned";

type RunMapProps = Omit<ComponentProps<typeof MapView>, LiveMapProps> & {
  /** The run without a route is on the screen: its line is the track. */
  running: boolean;
  /** The run along a route is on the screen. */
  navigating: boolean;
  /** The line to draw when no run without a route is on: the one of a run
   * that ended, or none. */
  track: LatLon[] | null;
};

/**
 * The app's map, with what follows the run and the compass read here: the
 * line run so far, the runner, where they head and face, the route run
 * and left, and the map's turn. The rest comes from the root as before.
 */
export function LiveRunMap({ running, navigating, track, ...props }: RunMapProps) {
  const free = useLiveRun((run) => run.free);
  const navigation = useLiveRun((run) => run.navigation);
  const mapTurn = useMapTurnOfMap();
  const freeTrack = trackOf(free);
  // The points once per fix, and only while they are drawn.
  const freeLine = useMemo(
    () => (running ? freeTrack.fixes.map((fix) => fix.point) : null),
    [running, freeTrack],
  );
  const runTrack = navigating ? trackOfNavigation(navigation) : freeTrack;
  const heading = useMemo(() => headingDeg(runTrack), [runTrack]);
  return (
    <MapView
      {...props}
      track={running ? freeLine : track}
      following={
        navigating && navigation.status === "following"
          ? navigation.position
          : running && free.status === "running"
            ? free.position
            : null
      }
      heading={heading}
      // On «Compass», the arrow faces where the map turned (TASK-431).
      facing={mapTurn.facing}
      // Running the route: the part run solid, the part left dashed and
      // blinking (TASK-224).
      progress={
        navigating && navigation.status === "following" ? navigation.navigation : null
      }
      turn={mapTurn.turn}
      onTurned={mapTurn.onTurned}
    />
  );
}

/**
 * What of the map's turn the map takes, field by field: not how far the
 * page says it is turned (`shown`), which changes with each turn the page
 * makes (some 35 a second on «Compass») and only the arrow shows.
 */
export function useMapTurnOfMap(): Pick<HeadingUpMap, "facing" | "turn" | "onTurned"> {
  const facing = useLiveRun((run) => run.mapTurn.facing);
  const turn = useLiveRun((run) => run.mapTurn.turn);
  const onTurned = useLiveRun((run) => run.mapTurn.onTurned);
  return { facing, turn, onTurned };
}

/** The north arrow over the map, while the map has one. */
export function LiveNorthArrow() {
  const mapTurn = useLiveRun((run) => run.mapTurn);
  if (!mapTurn.arrow) {
    return null;
  }
  return (
    <NorthArrow
      shown={mapTurn.shown}
      onPress={mapTurn.onArrow}
      northUp={mapTurn.compass ? mapTurn.northUp : undefined}
      upHint={mapTurn.compass ? t("Turns the map where you face") : undefined}
      facing={
        mapTurn.compass && !mapTurn.northUp ? (mapTurn.facing ?? undefined) : undefined
      }
    />
  );
}

/** The banner of the run without a route. */
export function LiveFreeRunBanner() {
  return <FreeRunBanner state={useLiveRun((run) => run.free)} />;
}

/** The banner of the run along a route. */
export function LiveNavigationBanner() {
  return <NavigationBanner state={useLiveRun((run) => run.navigation)} />;
}

/** The card of the run without a route: its numbers and «Stop». */
export function LiveFreeRunCard({ onStop }: { onStop: () => void }) {
  const free = useLiveRun((run) => run.free);
  return (
    <FreeRunCard
      running={free.status === "running"}
      track={trackOf(free)}
      onStop={onStop}
    />
  );
}

/** The card of the run along a route. */
export function LiveNavigationCard({
  onStop,
  activity,
}: {
  onStop: () => void;
  activity?: Activity;
}) {
  const navigation = useLiveRun((run) => run.navigation);
  return (
    <NavigationCard
      navigation={navigation.status === "following" ? navigation.navigation : null}
      track={trackOfNavigation(navigation)}
      onStop={onStop}
      activity={activity}
      // In MuW for routes only a route is followed with its own sport, a run's
      // when it says none.
      sport={ROUTES_ONLY ? (activity ?? "running") : undefined}
    />
  );
}
