import type { LatLon, RunActivity } from "@shaperoute/shared-types";
import { useMemo, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";

import { DRAWING_MAPS_ON } from "../activities/drawingMapsOn";
import { RUN_DRAWING_PAD, RunDrawing } from "../activities/RunDrawing";
import { isTrackless } from "../activities/snow";
import { useFeedMap } from "../feed/FeedMaps";
import { GymTile } from "../gym/GymTile";
import { bearingOf } from "../map/turnedMap";
import { isPoolLine, PoolTile } from "../pool/PoolTile";
import { useSeen } from "../social/scrollSight";
import { Tap } from "../ui/Tap";
import { color, font, radius, space } from "../theme/tokens";
import { distanceLabel } from "../units/format";

/** How tall the drawing is for its width. */
export const PREVIEW_RATIO = 0.8;

type Props = {
  title: string;
  /** Who drew it: a member's name, or an example's runner. */
  author: string;
  distanceM: number;
  /** The line of the drawing, as the feed lists it. */
  line: readonly LatLon[];
  /** How far its shape is turned (TASK-232): drawn turned back. */
  rotationDeg?: number | null;
  /** What the run was: a workout at the gym shows its tile and no
   * distance (TASK-385 B0); none, a run. */
  activity?: RunActivity;
  /** Whose picture of the map lies under the line (TASK-670): the drawing's
   * id, as «Feed» asks for it; none, the line on the dark. Whoever gives it
   * names the map's makers once (`CardMapsCredit`). */
  mapId?: string;
  width: number;
  onPress: () => void;
  testID?: string;
};

const NO_LINE: LatLon[] = [];

/** Whether a drawing found has a line to lay on a map: not a workout at
 * the gym, not a swim in a pool. */
export function hasMapLine(
  line: readonly LatLon[],
  activity?: RunActivity | null,
): boolean {
  return line.length >= 2 && !isTrackless(activity);
}

type LineProps = {
  line: readonly LatLon[];
  rotationDeg?: number | null;
  mapId: string;
  width: number;
  height: number;
};

/**
 * The line of a drawing found, on a picture of the map of where it was run
 * (TASK-670), as a drawing of the profile's grid (TASK-332): asked for once
 * the card is on screen, and until it comes the line on the dark as before.
 */
function LineOnMap({ line, rotationDeg, mapId, width, height }: LineProps) {
  const place = useRef<View>(null);
  const { seen, look } = useSeen(place);
  // The same list while the line is the same: the picture is asked once.
  const route = useMemo(() => [...line], [line]);
  const map = useFeedMap(
    mapId,
    seen ? route : NO_LINE,
    width,
    height,
    RUN_DRAWING_PAD,
    bearingOf(rotationDeg),
  );
  return (
    <View ref={place} onLayout={look} collapsable={false}>
      <RunDrawing
        route={route}
        track={NO_LINE}
        width={width}
        height={height}
        rotationDeg={rotationDeg}
        map={map}
      />
    </View>
  );
}

/**
 * A drawing found (TASK-344): the line in the route's yellow, on the map of
 * where it was run when asked (`mapId`, TASK-670), else on the dark; its
 * title, who drew it and how long it is. VoiceOver reads the three.
 */
export function DrawingResultCard({
  title,
  author,
  distanceM,
  line,
  rotationDeg,
  activity,
  mapId,
  width,
  onPress,
  testID,
}: Props) {
  const gym = isTrackless(activity);
  // Who drew it and how far; a workout at the gym, who only.
  const said = gym ? [author] : [author, distanceLabel(distanceM)];
  return (
    <Tap
      style={[styles.card, { width }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, ...said].join(", ")}
      testID={testID}
    >
      <View style={styles.preview}>
        {gym ? (
          <GymTile width={width} height={width * PREVIEW_RATIO} />
        ) : isPoolLine(activity, line) ? (
          // A swim in a pool has no line: its tile (TASK-400 part C).
          <PoolTile width={width} height={width * PREVIEW_RATIO} />
        ) : mapId !== undefined && DRAWING_MAPS_ON ? (
          <LineOnMap
            line={line}
            rotationDeg={rotationDeg}
            mapId={mapId}
            width={width}
            height={width * PREVIEW_RATIO}
          />
        ) : (
          // No map asked, or the maps off: the line on the dark, as before.
          <RunDrawing
            route={[...line]}
            track={[]}
            width={width}
            height={width * PREVIEW_RATIO}
            rotationDeg={rotationDeg}
          />
        )}
      </View>
      <View style={styles.words}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {said.join(" · ")}
        </Text>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  preview: {
    backgroundColor: color.map.background,
  },
  words: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    gap: 2,
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  detail: {
    ...font.detail,
    color: color.textMuted,
  },
});
