import type { LatLon } from "@shaperoute/shared-types";
import { useMemo, useRef } from "react";
import { View } from "react-native";

import type { Activity } from "../api/activities";
import { useFeedMap } from "../feed/FeedMaps";
import { bearingOf } from "../map/turnedMap";
import { useSeen } from "../social/scrollSight";
import { DRAWING_MAPS_ON } from "./drawingMapsOn";
import { RUN_DRAWING_PAD, RunDrawing } from "./RunDrawing";

/** What the drawing of an activity is made of. */
type Drawn = Pick<Activity, "id" | "route_preview" | "track_preview" | "rotation_deg">;

const NO_LINE: LatLon[] = [];

/**
 * Whose picture of the map this is among the others (`useFeedMap`): an
 * activity of a list, kept apart from the drawing of its post, which has
 * its own line and its own turn.
 */
export function activityMapId(id: string): string {
  return `activity:${id}`;
}

/**
 * The line the map of an activity is fitted to: its route and what was run,
 * one after the other, as `fitLines` fits the two together in `RunDrawing`.
 * A workout at the gym, a swim in a pool and a match indoors have none.
 */
export function mapLineOf(
  activity: Pick<Activity, "route_preview" | "track_preview">,
): LatLon[] {
  const { route_preview: route, track_preview: run } = activity;
  return route === null ? run : [...route, ...run];
}

/**
 * Whether `activity` is drawn on a map: a line needs two points. Never where
 * the maps are off (`DRAWING_MAPS_ON`): no map there, so no makers to name.
 */
export function isDrawnOnMap(
  activity: Pick<Activity, "route_preview" | "track_preview">,
): boolean {
  return DRAWING_MAPS_ON && mapLineOf(activity).length >= 2;
}

type Props = {
  activity: Drawn;
  /** The side of the square. */
  size: number;
};

/**
 * The drawing of an activity in a list, on a picture of the map of where it
 * was (TASK-670), as a drawing of the profile's grid has it (TASK-332,
 * ADR-0131): the route yellow and the run over it, and under them the map,
 * turned as they are. The picture is asked for once the drawing has come on
 * screen, so a long list does not ask for all of its maps at once; until it
 * comes, and where it cannot come, the lines on the dark as before. Whoever
 * shows these drawings names the map's makers once (`CardMapsCredit`).
 * Where the maps are off (`DRAWING_MAPS_ON`) it is the drawing of before,
 * the lines on the dark and nothing asked.
 */
export function ActivityDrawing({ activity, size }: Props) {
  if (!DRAWING_MAPS_ON) {
    return (
      <RunDrawing
        route={activity.route_preview}
        track={activity.track_preview}
        width={size}
        height={size}
        rotationDeg={activity.rotation_deg}
      />
    );
  }
  return <DrawingOnMap activity={activity} size={size} />;
}

function DrawingOnMap({ activity, size }: Props) {
  const place = useRef<View>(null);
  const { seen, look } = useSeen(place);
  const { route_preview: route, track_preview: run } = activity;
  // The same list while the activity is the same: the picture is asked once.
  const line = useMemo(
    () => mapLineOf({ route_preview: route, track_preview: run }),
    [route, run],
  );
  const map = useFeedMap(
    activityMapId(activity.id),
    seen ? line : NO_LINE,
    size,
    size,
    RUN_DRAWING_PAD,
    bearingOf(activity.rotation_deg),
  );
  return (
    <View ref={place} onLayout={look} collapsable={false} testID="activity-drawing">
      <RunDrawing
        route={route}
        track={run}
        width={size}
        height={size}
        rotationDeg={activity.rotation_deg}
        map={map}
      />
    </View>
  );
}
